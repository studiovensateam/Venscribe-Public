# Verba Backend Build Configuration
# PROC-002: PyInstaller configuration for bundling backend

# This file contains the PyInstaller build configuration.
# Since .spec files are gitignored, use build_backend.py instead.

HIDDEN_IMPORTS = [
    # FastAPI and dependencies
    'fastapi',
    'uvicorn',
    'uvicorn.logging',
    'uvicorn.loops',
    'uvicorn.loops.auto',
    'uvicorn.protocols',
    'uvicorn.protocols.http',
    'uvicorn.protocols.http.auto',
    'uvicorn.protocols.websockets',
    'uvicorn.protocols.websockets.auto',
    'uvicorn.lifespan',
    'uvicorn.lifespan.on',
    'starlette',
    'starlette.routing',
    'starlette.middleware',
    'starlette.middleware.cors',
    'anyio',
    'anyio._backends',
    'anyio._backends._asyncio',
    
    # Whisper and ML
    'faster_whisper',
    'ctranslate2',
    'tokenizers',
    'huggingface_hub',
    'huggingface_hub.file_download',
    
    # Audio
    'pyaudio',
    'numpy',
    
    # System utilities
    'psutil',
    'pynvml',
    'requests',
    'websockets',
]

EXCLUDES = [
    'test_client',
    'pytest',
    'unittest',
    'tkinter',
    'PySide2',
    'PyQt5',
]
