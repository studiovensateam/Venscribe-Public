import os
import sys
import threading
import requests
import shutil
import logging
from concurrent.futures import ThreadPoolExecutor

logger = logging.getLogger("VerbaModel")

def get_writable_models_dir():
    """Get a writable models directory that works in both dev and production."""
    # In production (PyInstaller), we CANNOT write to Program Files
    # Use LOCALAPPDATA which is always writable
    if getattr(sys, 'frozen', False):
        # Running as PyInstaller bundle
        base = os.environ.get('LOCALAPPDATA', os.path.expanduser('~'))
        models_dir = os.path.join(base, 'Venscribe', 'models')
    else:
        # Running in development - use relative path
        models_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "models")
    
    return models_dir

MODELS_DIR = get_writable_models_dir()

# HuggingFace mappings for faster-whisper (CTranslate2 converted models)
# Using Systran or similar reliable sources
MODEL_URLS = {
    "tiny": "Systran/faster-whisper-tiny",
    "base": "Systran/faster-whisper-base",
    "small": "Systran/faster-whisper-small",
    "medium": "Systran/faster-whisper-medium",
    "large-v3": "Systran/faster-whisper-large-v3",
    "turbo": "deepdml/faster-whisper-large-v3-turbo-ct2" 
}

class ModelManager:
    def __init__(self):
        if not os.path.exists(MODELS_DIR):
            os.makedirs(MODELS_DIR)
        
        # PROD-001: Self-repair - Restore default 'tiny' model if missing
        self.restore_default_model()

        self.active_downloads = {} # model_id -> progress_dict
        self.cancel_downloads = {} # UX-003: model_id -> threading.Event for cancellation

    def restore_default_model(self):
        """Copies the default 'tiny' model from bundled resources to user data if missing."""
        tiny_path = os.path.join(MODELS_DIR, "tiny")
        
        # If already exists and looks valid, skip
        if os.path.exists(tiny_path) and os.path.exists(os.path.join(tiny_path, "config.json")):
            return

        logger.info("Default model 'tiny' missing or corrupt. Attempting restore from bundle...")
        
        # Path to bundled resources
        # In OneFile mode, sys.executable is the .exe, but resources are typically extracted 
        # OR we bundled them in the sidecar itself? 
        # PLAN: We will bundle them via Tauri resources, which places them relative to the binary.
        # But wait, externalBin in Tauri is just the exe.
        # If we use Tauri resources, they end up in `_up_/resources` or similar relative to the exe.
        
        # Strategy: Look in common relative paths
        exe_dir = os.path.dirname(os.path.abspath(sys.executable)) if getattr(sys, 'frozen', False) else os.path.dirname(os.path.dirname(__file__))
        
        # Tauri resource path candidates
        candidates = [
            os.path.join(exe_dir, "resources", "models", "tiny"), # Standard Tauri
            os.path.join(exe_dir, "..", "resources", "models", "tiny"), # Up one level
            os.path.join(exe_dir, "_internal", "models", "tiny"), # PyInstaller internal (if we bundled there)
        ]
        
        source = None
        for c in candidates:
            if os.path.exists(c):
                source = c
                break
        
        if source:
            try:
                if os.path.exists(tiny_path):
                    shutil.rmtree(tiny_path)
                shutil.copytree(source, tiny_path)
                logger.info(f"Successfully restored 'tiny' model from {source}")
            except Exception as e:
                logger.error(f"Failed to restore 'tiny' model: {e}")
        else:
            logger.warning(f"Could not find bundled 'tiny' model in local candidates. It will be downloaded on first use if internet is available.")

    def list_models(self, active_id=None):
        """Scans local models directory."""
        installed = []
        if os.path.exists(MODELS_DIR):
            for d in os.listdir(MODELS_DIR):
                path = os.path.join(MODELS_DIR, d)
                if os.path.isdir(path):
                    # Robust Integrity Check: Needs config.json AND at least one large binary file (model data)
                    has_config = os.path.exists(os.path.join(path, "config.json"))
                    has_weights = any(f.endswith(".bin") or f.endswith(".pt") or f.endswith(".onnx") for f in os.listdir(path))
                    
                    if has_config and has_weights:
                        installed.append(d)
        
        # Merge with available list
        all_models = []
        for key in MODEL_URLS.keys():
            status = "available"
            if key in installed:
                status = "installed"
            
            # Downloading state takes precedence over "installed" (in case of partial/re-download)
            if key in self.active_downloads:
                status = "downloading"
            elif key == active_id:
                status = "active"
            
            download_info = self.active_downloads.get(key, {})
            # Hardcoded estimated sizes for display if not downloading
            MODEL_SIZES_STR = {
                "tiny": "75 MB", "base": "150 MB", "small": "500 MB",
                "medium": "1.5 GB", "large-v3": "3.0 GB", "turbo": "3.0 GB"
            }
            
            all_models.append({
                "id": key,
                "name": key.capitalize(),
                "status": status,
                "size": download_info.get("size_str", MODEL_SIZES_STR.get(key, "N/A")),
                "progress": download_info.get("percentage", 0) if status == "downloading" else None,
                "progress_details": download_info if status == "downloading" else None
            })
        return all_models

    def download_model(self, model_id):
        """Starts a background download for the model."""
        if model_id in self.active_downloads:
            return {"status": "already_downloading"}
        
        if model_id not in MODEL_URLS:
            return {"status": "error", "message": "Invalid model ID"}

        # UX-003: Create cancellation event
        cancel_event = threading.Event()
        self.cancel_downloads[model_id] = cancel_event
        
        # Spawn thread
        t = threading.Thread(target=self._download_worker, args=(model_id, cancel_event))
        t.daemon = True
        t.start()
        return {"status": "started", "model": model_id}
    
    # UX-003: Cancel an in-progress download
    def cancel_download(self, model_id):
        """Cancels an in-progress download."""
        if model_id not in self.active_downloads:
            return {"status": "not_downloading"}
        
        # Signal cancellation
        if model_id in self.cancel_downloads:
            self.cancel_downloads[model_id].set()
        
        # Mark as cancelled in status
        self.active_downloads[model_id] = {"percentage": -1.0, "error": "Cancelled by user"}
        
        # Cleanup partial download
        target_dir = os.path.join(MODELS_DIR, model_id)
        if os.path.exists(target_dir):
            try:
                shutil.rmtree(target_dir)
                logger.info(f"UX-003: Cleaned up partial download for {model_id}")
            except Exception as e:
                logger.warning(f"Failed to cleanup {model_id}: {e}")
        
        # Remove from active downloads after a moment
        def cleanup():
            import time
            time.sleep(2)
            if model_id in self.active_downloads:
                del self.active_downloads[model_id]
            if model_id in self.cancel_downloads:
                del self.cancel_downloads[model_id]
        threading.Thread(target=cleanup, daemon=True).start()
        
        return {"status": "cancelled", "model": model_id}

    def _download_worker(self, model_id, cancel_event: threading.Event):
        from huggingface_hub import snapshot_download
        repo_id = MODEL_URLS[model_id]
        target_dir = os.path.join(MODELS_DIR, model_id)
        
        # Approximate sizes in bytes for progress estimation
        MODEL_SIZES = {
            "tiny": 75 * 1024 * 1024,
            "base": 150 * 1024 * 1024,
            "small": 500 * 1024 * 1024,
            "medium": 1.5 * 1024 * 1024 * 1024,
            "large-v3": 3 * 1024 * 1024 * 1024,
            "turbo": 3 * 1024 * 1024 * 1024
        }
        
        expected_size = MODEL_SIZES.get(model_id, 100 * 1024 * 1024)
        def format_size(bytes):
            if bytes > 1024*1024*1024: return f"{bytes/(1024*1024*1024):.1f} GB"
            return f"{bytes/(1024*1024):.0f} MB"

        self.active_downloads[model_id] = {
            "percentage": 0.05, 
            "current": 0, 
            "total": expected_size,
            "speed": "0 MB/s",
            "size_str": format_size(expected_size)
        }
        
        # Start monitoring thread
        stop_monitor = threading.Event()
        
        def monitor_size():
            last_size = 0
            import time
            while not stop_monitor.is_set():
                start_time = time.time()
                try:
                    total_size = 0
                    if os.path.exists(target_dir):
                        for dirpath, dirnames, filenames in os.walk(target_dir):
                            for f in filenames:
                                fp = os.path.join(dirpath, f)
                                total_size += os.path.getsize(fp)
                    
                    # Calculate speed
                    bytes_per_sec = (total_size - last_size) / 1.0 # 1s interval roughly
                    speed_str = f"{bytes_per_sec / (1024*1024):.1f} MB/s"
                    last_size = total_size

                    if cancel_event.is_set():
                        break

                    # Cap at 0.99 until fully done
                    progress = min(0.99, total_size / expected_size)
                    self.active_downloads[model_id] = {
                        "percentage": progress * 100, # Frontend expects percentage
                        "current": total_size,
                        "total": expected_size,
                        "speed": speed_str,
                        "size_str": format_size(expected_size)
                    }
                except Exception as e:
                    logger.warning(f"Error monitoring download progress for {model_id}: {e}")
                time.sleep(1.0)

        monitor_thread = threading.Thread(target=monitor_size)
        monitor_thread.daemon = True
        monitor_thread.start()
        
        try:
            logger.info(f"Downloading {model_id} from {repo_id}...")
            
            # Standard download - NO custom class to avoid crashes
            snapshot_download(
                repo_id=repo_id, 
                local_dir=target_dir, 
                local_files_only=False
            )
            
            if cancel_event.is_set():
                logger.info(f"Download cancelled for {model_id}, output ignored.")
                # Cleanup if possible (might still fail if files locked, but we try)
                if os.path.exists(target_dir):
                    try:
                        shutil.rmtree(target_dir)
                    except: pass
                return

            logger.info(f"Download complete: {model_id}")
            
            # BUG-002 FIX: Safety Cleanup and Validation
            import gc
            gc.collect()
            
            # Additional check to ensure file system has caught up
            if not os.path.exists(target_dir):
                 raise Exception("Download reported success but directory is missing")

            # Success - 100%
            self.active_downloads[model_id] = {
                "percentage": 100.0, 
                "current": expected_size, 
                "total": expected_size,
                "speed": "Done",
                "size_str": format_size(expected_size)
            }
        except Exception as e:
            logger.error(f"Download failed for {model_id}: {e}")
            self.active_downloads[model_id] = {"percentage": -1.0, "error": str(e)}
        finally:
             stop_monitor.set()
             # Clean up status after a moment
             if model_id in self.active_downloads and self.active_downloads[model_id].get("percentage") == 100.0:
                 import time
                 time.sleep(2) # Let UI show 100% briefly
                 del self.active_downloads[model_id]

    def delete_model(self, model_id, active_id=None):
        # SEC-003: Validate model ID against whitelist to prevent path traversal
        if model_id not in MODEL_URLS:
            return {"status": "error", "message": "Invalid model ID"}
            
        # BUG-004 FIX: Prevent deletion of active model
        # The active_id must be passed from main.py or we need a way to check it.
        # Ideally, main.py passes current_model_id when calling this.
        if active_id and model_id == active_id:
             return {"status": "error", "message": "Cannot delete the currently active model. Please switch models first."}
        
        target_dir = os.path.join(MODELS_DIR, model_id)
        if os.path.exists(target_dir):
            try:
                shutil.rmtree(target_dir)
                return {"status": "deleted", "model": model_id}
            except Exception as e:
                logger.error(f"Failed to delete model {model_id}: {e}")
                return {"status": "error", "message": f"Failed to delete model: {e}"}
                
        return {"status": "not_found"}

    def get_storage_usage(self):
        """Calculates storage usage for all models and the application itself."""
        total_models_size = 0
        model_usages = []
        found_model_paths = set()

        # 1. Models Size (Check standard MODELS_DIR)
        if os.path.exists(MODELS_DIR):
            for d in os.listdir(MODELS_DIR):
                path = os.path.join(MODELS_DIR, d)
                if os.path.isdir(path):
                    model_size = 0
                    try:
                        for dirpath, _, filenames in os.walk(path):
                            for f in filenames:
                                fp = os.path.join(dirpath, f)
                                try:
                                    model_size += os.path.getsize(fp)
                                except: pass
                        
                        if model_size > 0:
                            total_models_size += model_size
                            found_model_paths.add(os.path.abspath(path))
                            model_usages.append({
                                "id": d,
                                "name": d.capitalize() if d in MODEL_URLS else f"Custom: {d}",
                                "size_bytes": model_size,
                                "size_str": f"{model_size / (1024*1024):.1f} MB" if model_size < 1024*1024*1024 else f"{model_size / (1024*1024*1024):.2f} GB"
                            })
                    except: pass

        # 2. Integrated Models (Search in app directory)
        # If any directory contains config.json and model.bin and isn't already counted, count it
        app_folder = os.path.dirname(os.path.abspath(__file__))
        try:
            for root, dirs, files in os.walk(app_folder):
                # Avoid large system dirs
                if any(x in root.lower() for x in ["venv", "node_modules", ".git", "__pycache__"]):
                    continue
                
                if "config.json" in files and any(f.endswith(".bin") for f in files):
                    abs_root = os.path.abspath(root)
                    if abs_root not in found_model_paths:
                        # Found an integrated model!
                        model_id = os.path.basename(root)
                        model_size = sum(os.path.getsize(os.path.join(root, f)) for f in files)
                        
                        if model_size > 5 * 1024 * 1024: # > 5MB to avoid false positives
                            total_models_size += model_size
                            found_model_paths.add(abs_root)
                            model_usages.append({
                                "id": model_id,
                                "name": model_id.capitalize() if model_id in MODEL_URLS else f"Integrated: {model_id}",
                                "size_bytes": model_size,
                                "size_str": f"{model_size / (1024*1024):.1f} MB" if model_size < 1024*1024*1024 else f"{model_size / (1024*1024*1024):.2f} GB"
                            })
        except: pass

        # 3. App Size (Excluding already counted models)
        total_app_size = 0
        try:
            exclude_dirs = {"node_modules", "venv", ".git", "__pycache__", "target", "dist", "site-packages", "models"}
            for dirpath, dirnames, filenames in os.walk(app_folder):
                # Skip already counted models directories
                if os.path.abspath(dirpath) in found_model_paths:
                    dirnames[:] = [] 
                    continue
                
                # Context-aware exclusion
                dirnames[:] = [d for d in dirnames if d not in exclude_dirs]
                
                for f in filenames:
                    fp = os.path.join(dirpath, f)
                    try:
                        total_app_size += os.path.getsize(fp)
                    except: pass
        except: pass

        model_usages.append({
            "id": "app_system",
            "name": "Application",
            "size_bytes": total_app_size,
            "size_str": f"{total_app_size / (1024*1024):.1f} MB" if total_app_size < 1024*1024*1024 else f"{total_app_size / (1024*1024*1024):.2f} GB"
        })

        all_bytes = total_models_size + total_app_size

        return {
            "total_bytes": all_bytes,
            "total_str": f"{all_bytes / (1024*1024):.1f} MB" if all_bytes < 1024*1024*1024 else f"{all_bytes / (1024*1024*1024):.2f} GB",
            "models": sorted(model_usages, key=lambda x: x['size_bytes'], reverse=True)
        }

    def reset_models(self):
        """Deletes all models except 'tiny'."""
        deleted = []
        errors = []
        if os.path.exists(MODELS_DIR):
            for d in os.listdir(MODELS_DIR):
                if d == "tiny":
                    continue # Skip preinstalled
                
                path = os.path.join(MODELS_DIR, d)
                try:
                    if os.path.isdir(path):
                        shutil.rmtree(path)
                        deleted.append(d)
                except Exception as e:
                    errors.append(f"{d}: {e}")
        return {"status": "success", "deleted": deleted, "errors": errors}
