# CRITICAL: DLL INJECTION MUST BE THE VERY FIRST THING
# This code MUST run before ANY imports that could trigger ML library loading
# DO NOT move any imports above this block!

import os
import sys
import ctypes

# Fix NVIDIA Dependencies - MUST BE DONE BEFORE ML IMPORTS
# PROD-001: Robust DLL injection for both Dev and Frozen (PyInstaller) modes
try:
    if getattr(sys, 'frozen', False):
        print(f"DEBUG: Starting DLL injection (Frozen mode)")
        # FROZEN MODE (PyInstaller)
        base_dir = os.path.dirname(sys.executable)
        print(f"DEBUG: sys.executable: {sys.executable}")
        print(f"DEBUG: base_dir: {base_dir}")
        
        # 1. Add base dir
        os.add_dll_directory(base_dir)
        
        # 2. Try multiple _internal locations
        internal_candidates = [
            os.path.join(base_dir, "_internal"),
            os.path.join(base_dir, "binaries", "_internal"),
            os.path.join(base_dir, "..", "binaries", "_internal"),
        ]
        
        internal_dir = None
        for candidate in internal_candidates:
            if os.path.exists(candidate):
                internal_dir = candidate
                print(f"DEBUG: Found _internal at: {internal_dir}")
                break
        
        if internal_dir:
            os.add_dll_directory(internal_dir)
            
            # 3. Add ctranslate2 directory (CRITICAL - contains ctranslate2.dll)
            ct2_dir = os.path.join(internal_dir, "ctranslate2")
            if os.path.exists(ct2_dir):
                print(f"DEBUG: Adding ctranslate2 dir to DLL path: {ct2_dir}")
                os.add_dll_directory(ct2_dir)
                os.environ["PATH"] = ct2_dir + os.pathsep + os.environ["PATH"]
            
            # 4. Add nvidia specific paths
            nvidia_dir = os.path.join(internal_dir, "nvidia")
            if os.path.exists(nvidia_dir):
                print(f"DEBUG: Scanning nvidia dir: {nvidia_dir}")
                for sub in ["cudnn", "cublas", "cuda_nvrtc", "cuda_runtime", "cufft", "curand", "cusolver", "cusparse"]:
                     bin_path = os.path.join(nvidia_dir, sub, "bin")
                     if os.path.exists(bin_path):
                         print(f"DEBUG: Adding to DLL path: {bin_path}")
                         os.add_dll_directory(bin_path)
                         os.environ["PATH"] = bin_path + os.pathsep + os.environ["PATH"]
            
            # 5. Manual check for critical DLLs to identify "procedure not found" issues
            critical_dll_names = [
                "cublas64_12.dll",
                "cudnn64_9.dll",
                "ctranslate2.dll",
                "libiomp5md.dll"
            ]
            print("DEBUG: Verifying critical DLL accessibility...")
            for dll_name in critical_dll_names:
                try:
                    found = False
                    for root, dirs, files in os.walk(internal_dir):
                        if dll_name in files:
                            dll_path = os.path.join(root, dll_name)
                            print(f"DEBUG: Found {dll_name} at {dll_path}. Attempting load...")
                            ctypes.WinDLL(dll_path)
                            print(f"DEBUG: Successfully loaded {dll_name}")
                            found = True
                            break
                    if not found:
                        print(f"DEBUG: {dll_name} NOT FOUND in _internal")
                except Exception as e:
                    print(f"DEBUG: FAILED to load {dll_name}: {e}")
        else:
            print(f"WARNING: Could not find _internal folder in any of: {internal_candidates}")
    else:
        # DEV MODE
        import site
        for lib_path in site.getsitepackages():
            nvidia_path = os.path.join(lib_path, "nvidia")
            if os.path.exists(nvidia_path):
                 for sub in ["cudnn", "cublas", "zlib", "cuda_nvrtc", "cuda_runtime"]:
                     bin_path = os.path.join(nvidia_path, sub, "bin")
                     if os.path.exists(bin_path):
                         os.add_dll_directory(bin_path)
                         os.environ["PATH"] = bin_path + os.pathsep + os.environ["PATH"]
except Exception as e:
    print(f"Warning/Fatal during DLL injection: {e}")

# NOW it is safe to import the rest of the modules
import site
import logging
import asyncio
import secrets
import numpy as np
import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from faster_whisper import WhisperModel
import uvicorn

# SEC-001: Generate API authentication token at startup
HANDSHAKE_SECRET = os.environ.get("VENSCRIBE_HANDSHAKE")
if HANDSHAKE_SECRET:
    AUTH_TOKEN = secrets.token_urlsafe(32)
else:
    AUTH_TOKEN = "venscribe_dev_secret"
    print(f"DEV MODE: Using static token: {AUTH_TOKEN}")

os.environ["VENSCRIBE_API_TOKEN"] = AUTH_TOKEN

# Import Managers (after DLL setup)
from system_manager import SystemManager
from model_manager import ModelManager, MODELS_DIR
from audio_manager import AudioManager

# Ensure logs directory exists - Use LOCALAPPDATA for production (Program Files is read-only)
def get_writable_log_dir():
    """Get a writable log directory that works in both dev and production."""
    # In production (PyInstaller), we CANNOT write to Program Files
    # Use LOCALAPPDATA which is always writable
    if getattr(sys, 'frozen', False):
        # Running as PyInstaller bundle
        base = os.environ.get('LOCALAPPDATA', os.path.expanduser('~'))
        log_dir = os.path.join(base, 'Venscribe', 'logs')
    else:
        # Running in development
        log_dir = os.path.join(os.path.dirname(__file__), "logs")
    
    if not os.path.exists(log_dir):
        os.makedirs(log_dir, exist_ok=True)
    return log_dir

LOG_DIR = get_writable_log_dir()

logging.basicConfig(
    level=logging.INFO, 
    format='%(asctime)s - %(levelname)s - [%(name)s] %(message)s',
    handlers=[
        logging.FileHandler(os.path.join(LOG_DIR, "backend.log")),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("VerbaBackend")
logger.info(f"Backend logging to: {LOG_DIR}")

# Managers
sys_mgr = SystemManager()
model_mgr = ModelManager()
audio_mgr = AudioManager()

# Global State
current_model = None
current_model_id = "tiny" # Default
current_language = "en" # FEAT-001: Multi-language support (default: English)
device_config = {"device": "cuda", "compute_type": "float16"}
model_lock = asyncio.Lock()

class StreamTranscriber:
    def __init__(self, model, mode="dictation"):
        self.model = model
        self.mode = mode
        self.audio_buffer = np.array([], dtype=np.float32)
        self.sampling_rate = 16000
        self.chunk_duration = 5.0 if mode == "transcription" else 3.0
        self.previous_text = "" 
        
    def process_audio(self, audio_bytes: bytes):
        audio_int16 = np.frombuffer(audio_bytes, dtype=np.int16)
        audio_float32 = audio_int16.astype(np.float32) / 32768.0
        self.audio_buffer = np.concatenate((self.audio_buffer, audio_float32))
        
    def should_transcribe(self):
        # In Dictation mode, we NEVER transcribe automatically. We wait for the Stop command.
        if self.mode == "dictation":
            return False

        required_samples = self.sampling_rate * self.chunk_duration
        if len(self.audio_buffer) >= required_samples:
            # Simple Noise Gate to prevent processing pure silence
            rms = np.sqrt(np.mean(self.audio_buffer**2))
            if rms < 0.002: # Adjust sensitivity if needed
                # Sliding window: Keep last 1s, discard rest? 
                # For now, just reset if purely silent to save compute
                self.audio_buffer = np.array([], dtype=np.float32)
                return False
            return True
        return False

    def transcribe(self):
        # BUG-001 Fix: Use model_lock to ensure we don't use a model while it's being swapped
        # Wait? No, cannot wait in synth context easily without async.
        # But transcribe is called from async context (audio_processor).
        # Ah, transcribe is synchronous property of model... 
        # Actually in main.py it is called via await asyncio.to_thread(transcriber.transcribe)
        # So we can't easily use async lock inside this sync method.
        # BUT, self.model is a reference. 
        
        local_model = self.model
        if local_model is None or len(self.audio_buffer) == 0:
            return ""
            
        # BUG-001: Double check global current_model state too, just in case
        # because self.model might be stale if StreamTranscriber wasn't re-initialized?
        # Ideally StreamTranscriber is re-created on model switch.
        
        # Enable VAD (Voice Activity Detection) to stop hallucinations
        try:
            # FEAT-001: Pass None for auto-detection, otherwise use the selected language
            lang_param = None if current_language == "auto" else current_language
            
            # BUG-001: Wrap in try/except and check for 'freed' object if using CTranslate2
            segments, _ = local_model.transcribe(
                self.audio_buffer, 
                beam_size=5, 
                language=lang_param,
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=500),
                initial_prompt=self.previous_text
            )
            text = " ".join([segment.text for segment in segments]).strip()
            if text:
                self.previous_text = (self.previous_text + " " + text)[-200:].strip()
            self.audio_buffer = np.array([], dtype=np.float32)
            return text
        except Exception as e:
            logger.error(f"Inference error: {e}")
            self.audio_buffer = np.array([], dtype=np.float32)
            return ""

async def load_model(model_id):
    global current_model, current_model_id, device_config
    
    # VRAM requirements in GB for each model
    VRAM_REQUIREMENTS = {
        "tiny": 1.0,
        "base": 1.0,
        "small": 2.0,
        "medium": 5.0,
        "turbo": 5.0,
        "large": 10.0,
        "large-v2": 10.0,
        "large-v3": 10.0,
        "large-v3-turbo": 5.0
    }
    
    # BUG-001: Ensure exclusive access during load to prevent race conditions with transcription
    async with model_lock:
        logger.info(f"Loading model: {model_id}...")
        
        # Check VRAM before loading large models
        required_vram = VRAM_REQUIREMENTS.get(model_id, 2.0)
        if device_config["device"] == "cuda" and required_vram >= 5.0:
            try:
                import pynvml
                pynvml.nvmlInit()
                handle = pynvml.nvmlDeviceGetHandleByIndex(0)
                mem_info = pynvml.nvmlDeviceGetMemoryInfo(handle)
                available_gb = mem_info.free / (1024 ** 3)
                pynvml.nvmlShutdown()
                
                if available_gb < required_vram:
                    error_msg = f"Insufficient VRAM: {available_gb:.1f}GB available, {required_vram}GB required for {model_id}"
                    logger.error(error_msg)
                    # Don't crash, just return False with reason
                    logger.error(error_msg)
                    logger.warning("Falling back to CPU due to insufficient VRAM...")
                    device_config["device"] = "cpu"
                    device_config["compute_type"] = "int8"
                    # Reset current_model explicitly so we re-init
                    current_model = None
                else:
                    logger.info(f"VRAM check passed: {available_gb:.1f}GB available, {required_vram}GB required")
            except Exception as e:
                logger.warning(f"Could not check VRAM: {e}. Proceeding with model load...")
        
        # Check if custom path exists in model_mgr location
        model_path = os.path.join(MODELS_DIR, model_id)
        load_target = model_path if os.path.exists(model_path) else model_id
        
        try:
            # PERF-003: Explicit VRAM cleanup before loading new model
            if current_model is not None:
                # BUG-001: Set to None immediately to stop other threads from using it
                old_model = current_model
                current_model = None
                del old_model
                
                import gc
                gc.collect()
                # Force CUDA memory cleanup if available
                try:
                    import torch
                    if torch.cuda.is_available():
                        torch.cuda.empty_cache()
                        logger.info("VRAM cleared via torch.cuda.empty_cache()")
                except ImportError:
                    pass  # torch not installed, skip
            
            # Additional safety: ensure current_model IS None before starting load
            current_model = None
            
            # Load new model in thread to avoid blocking event loop
            new_model = await asyncio.to_thread(
                WhisperModel, 
                model_size_or_path=load_target, 
                device=device_config["device"], 
                compute_type=device_config["compute_type"]
            )
            
            # Atomically update the reference
            current_model = new_model
            current_model_id = model_id
            
            # PERF-003: Final cleanup after successful load
            import gc
            gc.collect()
            
            logger.info(f"Model {model_id} loaded successfully.")
            return True
        except Exception as e:
            logger.error(f"Failed to load model {model_id}: {e}")
            # Fallback to CPU if CUDA fails?
            if device_config["device"] == "cuda":
                logger.info("Retrying on CPU...")
                try:
                    new_model = await asyncio.to_thread(
                        WhisperModel, 
                        model_size_or_path=load_target, 
                        device="cpu", 
                        compute_type="int8"
                    )
                    current_model = new_model
                    current_model_id = model_id
                    device_config["device"] = "cpu"
                    logger.info(f"Model {model_id} loaded on CPU fallback.")
                    return True
                except Exception as ex:
                    logger.error(f"CPU fallback failed: {ex}")
            return False

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Retrieve system info to decide default device
    info = sys_mgr.get_system_info()
    if info["backend"] == "CUDA":
         device_config["device"] = "cuda"
         device_config["compute_type"] = "float16"
    else:
         device_config["device"] = "cpu"
         device_config["compute_type"] = "int8"
         
    await load_model(current_model_id)
    yield
    logger.info("Shutting down...")

app = FastAPI(lifespan=lifespan)

# SEC-002: Verify API token for protected endpoints
# HAR-002: Secure Handshake Configuration
HANDSHAKE_SECRET = os.environ.get("VENSCRIBE_HANDSHAKE")

from fastapi import Request
def verify_token(request: Request, x_venscribe_token: str = Header(None)):
    """Validates the API token and enforces handshake check for protected endpoints."""
    # Integrity Check: If handshake secret was passed to us, it MUST be valid
    # In production, this prevents unauthorized processes from calling our local API
    if HANDSHAKE_SECRET is None:
        # Development mode might not have it, but we log it
        logging.warning("No VENSCRIBE_HANDSHAKE found in environment.")
    
    if x_venscribe_token != AUTH_TOKEN:
        msg = f"Token Mismatch! Received: '{x_venscribe_token}' vs Expected: '{AUTH_TOKEN}'"
        print(msg) # Print to console directly
        logging.error(msg)
        logging.error(f"Request Headers: {request.headers}")
        for handler in logger.handlers:
            handler.flush()
        raise HTTPException(status_code=403, detail="Invalid or missing API token")
    return True

# HIGH-001 FIX: Temporarily allow ALL origins for debugging CORS issues
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_methods=["*"],
    allow_headers=["*", "X-Venscribe-Token", "x-venscribe-token", "x-venscribe-handshake", "Content-Type", "Authorization"],
)

@app.middleware("http")
async def log_requests(request, call_next):
    if request.method == "OPTIONS":
        logger.info(f"OPTIONS request from {request.headers.get('origin')} to {request.url.path}")
    response = await call_next(request)
    return response

# --- Pydantic Models ---
class AudioConfig(BaseModel):
    device_id: int

class ModelDownload(BaseModel):
    model_id: str

class SwitchModel(BaseModel):
    model_id: str

class LogEntry(BaseModel):
    level: str
    source: str = "frontend"
    location: str
    message: str
    details: str = None

# --- Endpoints ---

@app.get("/health")
async def health_check(x_venscribe_handshake: str = Header(None)):
    """Health check endpoint that serves the API token after handshake verification."""
    # HAR-002: Secure Handshake Enforcement
    # This ensures that only the authorized Venscribe process that spawned this engine
    # can retrieve the AUTH_TOKEN required for subsequent API calls.
    if HANDSHAKE_SECRET and x_venscribe_handshake != HANDSHAKE_SECRET:
        logging.error(f"Handshake failed! Unauthorized access attempt.")
        raise HTTPException(status_code=403, detail="Invalid or missing handshake")

    res = {
        "status": sys_mgr.get_gpu_info().get("status", "optimal"),
        "device": device_config["device"],
        "model": current_model_id,
        "token": AUTH_TOKEN  # SEC-001: Frontend uses this to authenticate subsequent requests
    }
    logging.info(f"Health check responding with: model={res['model']}, status={res['status']}")
    return res

@app.get("/system", dependencies=[Depends(verify_token)])
async def get_system_stats():
    return sys_mgr.get_system_info()

@app.post("/system/log", dependencies=[Depends(verify_token)])
async def log_message(entry: LogEntry):
    log_msg = f"[{entry.source.upper()}] [{entry.location}] {entry.message}"
    if entry.details:
        log_msg += f" | Details: {entry.details}"
    
    if entry.level == "ERROR":
        logger.error(log_msg)
    elif entry.level == "WARNING":
        logger.warning(log_msg)
    else:
        logger.info(log_msg)
    return {"status": "logged"}

@app.get("/audio/devices", dependencies=[Depends(verify_token)])
async def get_audio_devices():
    return sys_mgr.get_audio_devices()

@app.post("/audio/config", dependencies=[Depends(verify_token)])
async def set_audio_config(config: AudioConfig):
    return sys_mgr.set_audio_config(config.device_id)

# FEAT-001: Multi-language support
SUPPORTED_LANGUAGES = {
    "auto": "Auto-Detect",
    "en": "English",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "it": "Italian",
    "pt": "Portuguese",
    "nl": "Dutch",
    "pl": "Polish",
    "ru": "Russian",
    "zh": "Chinese",
    "ja": "Japanese",
    "ko": "Korean",
    "ar": "Arabic",
    "hi": "Hindi",
    "ta": "Tamil",
    "ms": "Malay"
}

# MED-005 FIX: Use Pydantic model for input validation
class LanguageRequest(BaseModel):
    language: str

@app.get("/language", dependencies=[Depends(verify_token)])
async def get_language():
    return {"language": current_language, "languages": SUPPORTED_LANGUAGES}

@app.post("/language", dependencies=[Depends(verify_token)])
async def set_language(req: LanguageRequest):
    global current_language
    lang = req.language
    if lang in SUPPORTED_LANGUAGES:
        current_language = lang
        logger.info(f"FEAT-001: Language set to {SUPPORTED_LANGUAGES[lang]} ({lang})")
        return {"status": "success", "language": lang}
    else:
        return {"status": "error", "message": f"Unsupported language: {lang}"}

@app.get("/models", dependencies=[Depends(verify_token)])
async def list_models():
    return model_mgr.list_models(active_id=current_model_id)

@app.post("/models/download", dependencies=[Depends(verify_token)])
async def download_model(req: ModelDownload):
    return model_mgr.download_model(req.model_id)

# UX-003: Cancel download endpoint
@app.post("/models/cancel/{model_id}", dependencies=[Depends(verify_token)])
async def cancel_download(model_id: str):
    return model_mgr.cancel_download(model_id)

@app.delete("/models/{model_id}", dependencies=[Depends(verify_token)])
async def delete_model(model_id: str):
    # BUG-004: Pass active model ID to prevent deletion
    return model_mgr.delete_model(model_id, active_id=current_model_id)

@app.get("/models/storage", dependencies=[Depends(verify_token)])
async def get_model_storage():
    return model_mgr.get_storage_usage()

@app.post("/models/reset", dependencies=[Depends(verify_token)])
async def reset_models():
    return model_mgr.reset_models()

@app.post("/engine/switch", dependencies=[Depends(verify_token)])
async def switch_engine(req: SwitchModel):
    success = await load_model(req.model_id)
    if success:
        return {"status": "switched", "model": req.model_id}
    else:
        raise HTTPException(status_code=500, detail="Failed to load model")

@app.websocket("/ws/transcribe")
async def websocket_endpoint(websocket: WebSocket):
    logger.info(f"Incoming WS connection request to /ws/transcribe from {websocket.client}")
    await websocket.accept()
    logger.info("WS connection accepted")
    if not current_model:
        await websocket.close(reason="Model not loaded")
        return

    mode = "dictation"
    # Wait for start command to initialize transcriber properly or init with default
    # Actually, we init it when start is called? No, the code inits it here.
    # We should probably delay init or re-init on start.
    # For now, let's just allow re-creating StreamTranscriber on 'start' command?
    # Or initialize with default and update.
    transcriber = StreamTranscriber(current_model, mode=mode)
    
    async def volume_sender():
        try:
            while True:
                await websocket.send_json({"volume": audio_mgr.get_volume()})
                await asyncio.sleep(0.05)
        except:
            # Task will be cancelled by finally block anyway
            pass

    async def audio_processor():
        try:
            while True:
                if audio_mgr.is_recording:
                    chunk = audio_mgr.get_audio_chunk(timeout=0.01)
                    if chunk:
                        transcriber.process_audio(chunk)
                        if transcriber.should_transcribe():
                            text = await asyncio.to_thread(transcriber.transcribe)
                            if text:
                                await websocket.send_json({"text": text, "is_final": True})
                await asyncio.sleep(0.01)
        except Exception as e:
            logger.error(f"Audio Processor Error: {e}")

    # Start background tasks
    vol_task = asyncio.create_task(volume_sender())
    proc_task = asyncio.create_task(audio_processor())

    # Start monitoring immediately on connect so Settings UI works
    audio_mgr.start_monitoring(device_id=sys_mgr.active_device_id)

    try:
        while True:
            # Handle commands from frontend
            message = await websocket.receive()
            if "text" in message:
                try:
                    data = json.loads(message["text"])
                    cmd = data.get("command")
                    
                    # HIGH-002 FIX: Validate commands against whitelist
                    VALID_COMMANDS = {"start", "stop", "switch_mode", "ping"}
                    VALID_MODES = {"dictation", "transcription"}
                    
                    if cmd not in VALID_COMMANDS:
                        logger.warning(f"Unknown command received: {cmd}")
                        await websocket.send_json({"error": "unknown_command", "message": f"Unknown command: {cmd}"})
                        continue
                    
                    if cmd == "start":
                        # Use the persisted ID from sys_mgr
                        device_id = sys_mgr.active_device_id
                        mode = data.get("mode", "dictation")
                        # Validate mode
                        if mode not in VALID_MODES:
                            logger.warning(f"Invalid mode received: {mode}")
                            await websocket.send_json({"error": "invalid_mode", "message": f"Invalid mode: {mode}"})
                            continue
                        # Re-initialize transcriber with new mode if needed
                        transcriber = StreamTranscriber(current_model, mode=mode)
                        audio_mgr.start_recording(device_id=device_id)
                        await websocket.send_json({"status": "recording_started", "mode": mode})
                    elif cmd == "stop":
                        audio_mgr.stop_recording()
                        # Flush last buffer
                        text = await asyncio.to_thread(transcriber.transcribe)
                        if text:
                            await websocket.send_json({"text": text, "is_final": True})
                        await websocket.send_json({"status": "recording_stopped"})
                    elif cmd == "switch_mode":
                        new_mode = data.get("mode")
                        if new_mode in VALID_MODES:
                            transcriber.mode = new_mode
                            # Adjust chunk duration based on mode
                            transcriber.chunk_duration = 5.0 if new_mode == "transcription" else 3.0
                            logger.info(f"WS Transcriber switched to mode: {new_mode}")
                            await websocket.send_json({"status": "mode_switched", "mode": new_mode})
                        else:
                            await websocket.send_json({"error": "invalid_mode", "message": f"Invalid mode: {new_mode}"})
                    elif cmd == "ping":
                        await websocket.send_json({"status": "pong"})
                except json.JSONDecodeError as e:
                    logger.warning(f"Invalid JSON received: {e}")
                    await websocket.send_json({"error": "invalid_json", "message": "Message must be valid JSON"})
                except Exception as e:
                    logger.error(f"Cmd processing error: {e}")
    except WebSocketDisconnect:
        logger.info("WS Client disconnected")
    except Exception as e:
        if "disconnect message has been received" not in str(e):
             logger.error(f"WS Error: {e}")
    finally:
        audio_mgr.stop_monitoring() # Stop monitoring AND recording
        vol_task.cancel()
        proc_task.cancel()
        try:
            await asyncio.gather(vol_task, proc_task, return_exceptions=True)
        except asyncio.CancelledError:
            pass  # Expected during shutdown

# BUG-002 FIX: Kill zombie processes on port 8009 to prevent startup freeze
# HIGH-003 FIX: Use shell=False to prevent command injection
def find_available_port(start_port=8009, max_retries=10):
    import socket
    for port in range(start_port, start_port + max_retries):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return None

def kill_process_on_port(port):
    import psutil
    import time
    for proc in psutil.process_iter(['pid', 'name']):
        try:
            for conn in proc.connections(kind='inet'):
                if conn.laddr.port == port:
                    print(f"Watchdog: Killing process {proc.info['name']} (PID: {proc.info['pid']}) holding port {port}")
                    proc.kill()
                    try:
                        proc.wait(timeout=3) # Wait up to 3s for death
                        print(f"Successfully killed PID {proc.info['pid']}")
                    except psutil.TimeoutExpired:
                        print(f"WARNING: PID {proc.info['pid']} did not die in time!")
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            pass

# BUG-002 FIX: Watchdog to ensure termination when frontend closes
def start_watchdog():
    import os
    import sys
    import time
    import psutil
    import threading
    
    parent_pid = os.getppid()
    print(f"Watchdog started for Parent PID: {parent_pid}")
    
    def watch():
        while True:
            try:
                # If parent doesn't exist, we are orphaned -> suicide
                if not psutil.pid_exists(parent_pid):
                    print("Parent dead, shutting down...")
                    os._exit(0)
            except:
                os._exit(0)
            time.sleep(1)
            
    t = threading.Thread(target=watch, daemon=True)
    t.start()

def acquire_lock():
    """Acquires a file lock to prevent multiple instances."""
    import os
    import sys
    import logging
    
    lock_file = os.path.join(LOG_DIR, "venscribe.lock")
    try:
        if sys.platform == 'win32':
            import msvcrt
            f = open(lock_file, 'w')
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            return f
        else:
            import fcntl
            f = open(lock_file, 'w')
            fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            return f
    except:
        return None

if __name__ == "__main__":
    import multiprocessing
    import os
    
    # HARDENING-001: Safe port selection & Dev Mode cleanup
    # Check Dev Mode FIRST to kill zombies before they block acquire_lock
    if not os.environ.get("VENSCRIBE_HANDSHAKE"):
         print(f"DEV MODE: Enforcing port 8009. Killing any process utilizing it.")
         kill_process_on_port(8009)
         port = 8009
    else:
         port = None # Will be set later

    # PROD-001: Start watchdog to prevent zombies
    start_watchdog()
    
    # PROD-002: Prevent multiple instances clashing
    lock = acquire_lock()
    if lock is None:
        print("CRITICAL: Another instance of Venscribe is already running.")
        sys.exit(0) # Exit silently or with msg, but don't hang

    if port is None:
         port = find_available_port()
    
    if port is None:
        print("CRITICAL: No available ports found between 8009-8019.")
        sys.exit(1)

    # CRITICAL: Output port for Rust sidecar to capture
    print(f"PORT: {port}")
    sys.stdout.flush() 
    
    try:
        uvicorn.run(app, host="127.0.0.1", port=port, ws="websockets", log_level="info")
    except Exception as e:
        print(f"CRITICAL BACKEND ERROR: {e}")
        import traceback
        traceback.print_exc()
    finally:
        print("Backend exited cleanly.")
