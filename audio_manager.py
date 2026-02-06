import pyaudio
import numpy as np
import threading
import queue
import logging

logger = logging.getLogger("VerbaAudio")

class AudioManager:
    def __init__(self):
        self.p = pyaudio.PyAudio()
        self.stream = None
        self.is_recording = False
        self.audio_queue = queue.Queue()
        self.current_volume = 0
        self.device_id = None
        self.sample_rate = 16000
        self.chunk_size = 1024
        self.last_error = None  # ERR-002: Track last error for frontend

    def _validate_device(self, device_id):
        """AUD-002: Validate device exists and is available."""
        try:
            device_count = self.p.get_device_count()
            if device_id is None:
                return True  # Use default device
            if device_id < 0 or device_id >= device_count:
                self.last_error = f"Device ID {device_id} not found (available: 0-{device_count-1})"
                logger.error(self.last_error)
                return False
            device_info = self.p.get_device_info_by_index(device_id)
            if device_info.get('maxInputChannels', 0) <= 0:
                self.last_error = f"Device {device_id} has no input channels"
                logger.error(self.last_error)
                return False
            return True
        except Exception as e:
            self.last_error = f"Error validating device {device_id}: {e}"
            logger.error(self.last_error)
            return False

    def start_recording(self, device_id=None):
        """Starts recording and monitoring if not already active."""
        self.device_id = device_id
        
        # AUD-002: Validate device before opening stream
        if not self._validate_device(device_id):
            logger.error(f"Cannot start recording: invalid device {device_id}")
            return False
        
        if not self.is_monitoring:
            self._open_stream()
        
        # AUD-001: Check if stream opened successfully
        if self.last_error:
            return False
        
        self.is_recording = True
        self.audio_queue = queue.Queue()
        logger.info(f"Recording started on device {self.device_id}")
        return True

    def start_monitoring(self, device_id=None):
        """Opens the stream just for volume monitoring."""
        self.device_id = device_id
        
        # AUD-002: Validate device before opening stream
        if not self._validate_device(device_id):
            logger.warning(f"Cannot start monitoring: invalid device {device_id}")
            return False
        
        if not self.is_monitoring:
            self._open_stream()
        
        return self.last_error is None

    @property
    def is_monitoring(self):
        return self.stream is not None and self.stream.is_active()

    def _open_stream(self):
        self.last_error = None  # Clear previous error
        try:
            self.stream = self.p.open(
                format=pyaudio.paInt16,
                channels=1,
                rate=self.sample_rate,
                input=True,
                input_device_index=self.device_id,
                frames_per_buffer=self.chunk_size,
                stream_callback=self._audio_callback
            )
            logger.info(f"Stream opened for monitoring on device {self.device_id}")
        except Exception as e:
            self.last_error = str(e)
            logger.error(f"Failed to open audio stream: {e}")
    
    def get_error(self):
        """ERR-002: Get last error for frontend notification."""
        return self.last_error

    def _audio_callback(self, in_data, frame_count, time_info, status):
        # Always calculate Volume (RMS) for monitoring
        audio_data = np.frombuffer(in_data, dtype=np.int16)
        if len(audio_data) > 0:
            rms = np.sqrt(np.mean(audio_data.astype(np.float32)**2))
            # Normalize for UI (0-100)
            self.current_volume = min(100, int((rms / 32768.0) * 500))
            
        if self.is_recording:
            self.audio_queue.put(in_data)
        
        return (None, pyaudio.paContinue)

    def stop_recording(self):
        self.is_recording = False
        logger.info("Recording stopped (monitoring continues)")

    def stop_monitoring(self):
        self.is_recording = False
        if self.stream:
            self.stream.stop_stream()
            self.stream.close()
            self.stream = None
        logger.info("Monitoring/Stream stopped")

    def get_audio_chunk(self, timeout=0.1):
        try:
            return self.audio_queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def get_volume(self):
        return self.current_volume

    def __del__(self):
        self.p.terminate()
