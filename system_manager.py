import os
import shutil
import subprocess
import platform
import json
import logging
import pyaudio
import psutil

logger = logging.getLogger("VerbaSystem")

class SystemManager:
    def __init__(self):
        self.p = pyaudio.PyAudio()
        self.active_device_id = 0 # Default to 0

    def get_system_info(self):
        """Returns real CPU, RAM, and GPU stats."""
        # CPU & RAM via psutil
        cpu_usage = psutil.cpu_percent(interval=0.1)
        ram_usage = psutil.virtual_memory().percent
        
        gpu_info = self.get_gpu_info()
        
        return {
            "cpu_usage": cpu_usage,
            "ram_usage": ram_usage,
            "gpu": gpu_info["name"],
            "vram_used": gpu_info["vram_used"],
            "vram_total": gpu_info["vram_total"],
            "vram_total_mb": gpu_info.get("vram_total_mb", 0),
            "backend": gpu_info["backend"],
            "platform": platform.platform(),
            "active_device_id": self.active_device_id
        }

    def get_gpu_info(self):
        """Detects NVIDIA GPU info via nvidia-smi."""
        try:
            # Check for NVIDIA
            startupinfo = None
            creationflags = 0
            if platform.system() == "Windows":
                 creationflags = 0x08000000 # CREATE_NO_WINDOW
            
            smi_output = subprocess.check_output(
                ["nvidia-smi", "--query-gpu=name,memory.used,memory.total", "--format=csv,noheader,nounits"],
                encoding="utf-8",
                creationflags=creationflags
            ).strip()
            # Example output: NVIDIA GeForce RTX 3060, 450, 12288
            name, used, total = smi_output.split(", ")
            vram_total_mb = int(total)
            # Clean name for concise display (keep Ti suffix)
            clean_name = name.replace("NVIDIA GeForce ", "").replace("NVIDIA ", "").strip()
            
            # HAR-003: Hardware Status Classification
            status = "optimal"
            if vram_total_mb < 4000:
                status = "warning_vram" # Low VRAM might struggle with Large models
                
            return {
                "name": clean_name,
                "vram_used": f"{used} MB",
                "vram_total": f"{total} MB",
                "vram_total_mb": vram_total_mb,
                "backend": "CUDA",
                "status": status
            }
        except Exception:
            # Fallback to CPU/Metal detection logic or just generic
            if platform.system() == "Darwin" and (platform.processor() == "arm" or platform.machine() == "arm64"):
                return {
                    "name": "Apple Silicon (Metal)",
                    "vram_used": "N/A", # Unified memory
                    "vram_total": "Unified",
                    "vram_total_mb": 8192, # Placeholder for unified base
                    "backend": "Metal",
                    "status": "optimal"
                }
            return {
                "name": f"CPU ({platform.processor()})",
                "vram_used": "0 MB",
                "vram_total": "N/A",
                "vram_total_mb": 0,
                "backend": "CPU",
                "status": "fallback_cpu" # PRO-001: Explicitly flag CPU fallback for UI
            }

    def get_audio_devices(self):
        """Returns a list of available audio input devices."""
        devices = []
        try:
            # BUG-001 FIX: Robust error handling for audio device retrieval
            try:
                default_device_index = self.p.get_default_input_device_info().get('index')
            except Exception as e:
                logger.warning(f"Failed to get default input device: {e}")
                default_device_index = -1

            try:
                info = self.p.get_host_api_info_by_index(0)
                numdevices = info.get('deviceCount')
            except Exception as e:
                logger.error(f"Failed to get host API info: {e}")
                return []
            
            for i in range(numdevices):
                try:
                    device_info = self.p.get_device_info_by_host_api_device_index(0, i)
                    if device_info.get('maxInputChannels') > 0:
                        raw_name = device_info.get('name', 'Unknown Mic')
                        
                        # Clean name logic
                        import re
                        clean_name = re.sub(r'\(.*?\)', '', raw_name).strip()
                        if not clean_name: clean_name = raw_name
                        
                        # Prepend Default if applicable
                        display_name = f"Default: {clean_name}" if i == default_device_index else clean_name

                        devices.append({
                            "id": i,
                            "name": display_name,
                            "channels": device_info.get('maxInputChannels'),
                            "sample_rate": int(device_info.get('defaultSampleRate'))
                        })
                except Exception as e:
                    logger.warning(f"Error skipping device index {i}: {e}")
                    continue
        except Exception as e:
            logger.error(f"Critical error in get_audio_devices: {e}")
            return []

        return devices

    def set_audio_config(self, device_id):
        self.active_device_id = device_id
        logger.info(f"Audio device set to ID: {device_id}")
        return {"status": "updated", "device_id": device_id}
