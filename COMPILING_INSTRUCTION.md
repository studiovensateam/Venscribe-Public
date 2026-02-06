# Venscribe Compilation Instructions

This guide details the exact process for compiling the Venscribe Production Installer. It is critical to follow these steps to ensure the installer remains within the Windows MSI size limits (~2GB) while retaining full functionality.

## 1. Prerequisites

Ensure the following dependencies are installed:
- **Node.js**: v18+
- **Python**: v3.11 (Managed via standard installation)
- **Rust/Cargo**: Latest stable
- **WiX Toolset**: v3.14 (Required for MSI generation)
- **Visual Studio Build Tools**: C++ CMake tools

## 2. Critical Configuration: `venscribe-engine.spec`

The most important part of the build is the PyInstaller spec file: `venscribe-engine.spec`.
**CRITICAL:** You must EXCLUDE heavy development libraries (PyTorch, NVIDIA training tools) while keeping valid runtime dependencies.

### **Correct Exclusions:**
In `venscribe-engine.spec`, the `excludes` list must contain:
```python
excludes=['torch', 'torchaudio', 'torchvision', 'test_client', 'pytest', 'unittest', 'tkinter', 'PySide2', 'PyQt5', 'IPython', 'matplotlib'],
```
*Note: We previously excluded `nvidia` here too, but re-enabled it to ensure GPU runtime support. The PyTorch exclusion is what saves 5GB+ of space.*

### **Dependency Collection:**
Ensure the loop for collecting NVIDIA runtime is **enabled**:
```python
for pkg in ['nvidia']:
    try:
        tmp_ret = collect_all(pkg)
        datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]
    except:
        pass
```

## 3. Build Process (Step-by-Step)

### Step 1: Clean Previous Build Artifacts
Always verify the `src-tauri/resources/backend` directory is clean or empty before starting.
```bash
# Powershell
Remove-Item -Recurse -Force "src-tauri/resources/backend"
```
*Note: The build scripts handle this, but it's good to verify.*

### Step 2: Build the Backend (Python Engine)
This step compiles `main.py` into a standalone executable.
```bash
python build_backend.py
```
**Verification:**
- After this connects, check `src-tauri/resources/backend`.
- The size should be **approx. 1.5 GB - 2.0 GB**.
- If it is >5GB, you failed to exclude `torch` properly. Stop and fix `venscribe-engine.spec`.

### Step 3: Build the Frontend & Installer
This command builds the React frontend, bundles the Rust sidecar, and generates the MSI.
```bash
npm run tauri build
```
*Note: This might take 5-10 minutes.*

## 4. Troubleshooting

### "System.Exception: Cab size is greater than 2GB"
- **Cause:** The backend resources are too large (usually PyTorch development files).
- **Fix:** Verify `venscribe-engine.spec` has `excludes=['torch', ...]` and re-run Step 2 & 3.

### "light.exe failed" (Generic Error)
- **Cause:** Usually a timeout linking a large MSI.
- **Fix:** If the backend size is correct (<2GB) and this still fails, try running on a machine with more RAM or cleaning `%TEMP%`.

## 5. Artifact Location
Upon success, the installer is located at:
`src-tauri\target\release\bundle\msi\Venscribe_10.5.0_x64_en-US.msi`
