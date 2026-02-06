#!/usr/bin/env python3
"""
Verba Backend Build Script
PROC-002: Bundle backend as executable using PyInstaller

Usage:
    python build_backend.py

Output:
    dist/verba-engine/verba-engine.exe (Windows)
    dist/verba-engine/verba-engine (Linux/macOS)
"""

import subprocess
import sys
import os
from pathlib import Path
import shutil
import glob

# Import build configuration
from build_config import HIDDEN_IMPORTS, EXCLUDES

def check_pyinstaller():
    """Check if PyInstaller is installed."""
    try:
        import PyInstaller
        print(f"✓ PyInstaller {PyInstaller.__version__} found")
        return True
    except ImportError:
        print("✗ PyInstaller not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "pyinstaller"], check=True)
        return True

def find_cuda_binaries():
    """
    Find CUDA DLLs from torch and ctranslate2.
    Returns a list of (source_path, dest_folder) tuples for PyInstaller --add-binary.
    """
    binaries = []
    
    try:
        import torch
        torch_lib = Path(torch.__file__).parent / "lib"
        if torch_lib.exists():
            print(f"✓ Found torch lib at: {torch_lib}")
            # Include ALL DLLs from torch/lib (includes CUDA, cuDNN, cuBLAS, etc.)
            for dll in torch_lib.glob("*.dll"):
                binaries.append((str(dll), "."))
            print(f"  → Found {len(binaries)} DLLs from torch")
    except ImportError:
        print("⚠ torch not found, skipping torch CUDA DLLs")
    
    try:
        import ctranslate2
        ct2_path = Path(ctranslate2.__file__).parent
        print(f"✓ Found ctranslate2 at: {ct2_path}")
        # Include DLLs from ctranslate2
        ct2_dlls = list(ct2_path.glob("*.dll"))
        for dll in ct2_dlls:
            binaries.append((str(dll), "."))
        print(f"  → Found {len(ct2_dlls)} DLLs from ctranslate2")
    except ImportError:
        print("⚠ ctranslate2 not found, skipping its DLLs")
    
    # Also check for nvidia package (sometimes CUDA runtime is here)
    try:
        import nvidia
        if nvidia.__file__ is not None:
            nvidia_path = Path(nvidia.__file__).parent
            for subdir in nvidia_path.iterdir():
                if subdir.is_dir():
                    lib_dir = subdir / "lib"
                    if lib_dir.exists():
                        for dll in lib_dir.glob("*.dll"):
                            binaries.append((str(dll), "."))
                    bin_dir = subdir / "bin"
                    if bin_dir.exists():
                        for dll in bin_dir.glob("*.dll"):
                            binaries.append((str(dll), "."))
            print(f"✓ Checked nvidia package for additional CUDA DLLs")
        else:
            print("⚠ nvidia package has no __file__, skipping")
    except ImportError:
        pass
    
    return binaries

def build():
    """Build the backend executable."""
    backend_dir = Path(__file__).parent
    os.chdir(backend_dir)
    
    print("\n" + "="*50)
    print("Verba Backend Builder (with CUDA)")
    print("="*50 + "\n")
    
    # Check PyInstaller
    check_pyinstaller()
    
    # Find CUDA binaries
    # NOTE: Standard PyInstaller hooks usually find torch/ctranslate2 DLLs automatically.
    # Manually adding them caused massive duplication (7.5GB build).
    # We will rely on the standard hooks but verify the output.
    # print("\nLocating CUDA binaries...")
    # cuda_binaries = find_cuda_binaries()
    # print(f"Total binaries to include: {len(cuda_binaries)}\n")
    
    # Build command - Use the .spec file which handles all dependencies now
    cmd = [
        sys.executable,
        "-m", "PyInstaller",
        "venscribe-engine.spec",
        "--noconfirm",
        "--clean"
    ]
    
    # OBSOLETE: Manual args moved to spec file
    # for imp in HIDDEN_IMPORTS: ...
    
    print("Building with command:")
    print(" ".join(cmd[:10]) + " ...")
    # print(f"(+ {len(cuda_binaries)} binary includes)")
    print()
    
    # Run PyInstaller
    result = subprocess.run(cmd, cwd=backend_dir)
    
    if result.returncode == 0:
        dist_path = backend_dir / "dist" / "venscribe-engine"
        print("\n" + "="*50)
        print("✓ Build completed successfully!")
        print(f"  Output: {dist_path}")
        
        # Count DLLs in output
        dll_count = len(list(dist_path.glob("*.dll")))
        print(f"  Total DLLs bundled: {dll_count}")
        print(f"  Total DLLs bundled: {dll_count}")
        print("="*50)
        
        # Copy to src-tauri/resources/backend
        target_dir = backend_dir / "src-tauri" / "resources" / "backend"
        # Ensure parent exists
        (backend_dir / "src-tauri" / "resources").mkdir(parents=True, exist_ok=True)
        
        print(f"\nCopying artifacts to {target_dir}...")
        if target_dir.exists():
            shutil.rmtree(target_dir)
        
        shutil.copytree(dist_path, target_dir)
        print("✓ Artifacts copied successfully")
        
    else:
        print("\n✗ Build failed!")
        sys.exit(1)

if __name__ == "__main__":
    build()
