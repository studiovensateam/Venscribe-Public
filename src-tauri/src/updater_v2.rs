use tauri::{AppHandle, Manager, Emitter, Runtime};
use std::fs::File;
use std::io::{self, Write, Cursor};
use std::path::{Path, PathBuf};
use std::process::Command;
use futures_util::StreamExt;
use reqwest::Client;

#[derive(Clone, serde::Serialize)]
struct ProgressPayload {
    progress: u64,
    total: u64,
    status: String,
}

#[tauri::command]
pub async fn v2_download_update<R: Runtime>(
    app: AppHandle<R>,
    url: String,
    target_path: String,
) -> Result<String, String> {
    let client = Client::new();
    let res = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to connect: {}", e))?;

    let total_size = res.content_length().unwrap_or(0);
    let mut file = File::create(&target_path).map_err(|e| format!("Failed to create file: {}", e))?;
    let mut downloaded: u64 = 0;
    let mut stream = res.bytes_stream();

    while let Some(item) = stream.next().await {
        let chunk = item.map_err(|e| format!("Error while downloading: {}", e))?;
        file.write_all(&chunk).map_err(|e| format!("Error while writing to file: {}", e))?;
        downloaded += chunk.len() as u64;

        if total_size > 0 {
            let _ = app.emit("update-progress", ProgressPayload {
                progress: downloaded,
                total: total_size,
                status: "downloading".to_string(),
            });
        }
    }

    Ok("Download complete".to_string())
}

#[tauri::command]
pub async fn v2_extract_msi<R: Runtime>(
    app: AppHandle<R>,
    zip_path: String,
) -> Result<String, String> {
    let zip_file = File::open(&zip_path).map_err(|e| format!("Failed to open zip: {}", e))?;
    let mut archive = zip::ZipArchive::new(zip_file).map_err(|e| format!("Failed to read zip: {}", e))?;

    // Find MSI file in zip
    let mut msi_index = None;
    for i in 0..archive.len() {
        let file = archive.by_index(i).unwrap();
        if file.name().ends_with(".msi") {
            msi_index = Some(i);
            break;
        }
    }

    if let Some(index) = msi_index {
        let mut file = archive.by_index(index).unwrap();
        // Create a temporary file for the MSI
        let temp_dir = std::env::temp_dir();
        let msi_path = temp_dir.join(file.name());
        
        // Emit extracting status
        let _ = app.emit("update-progress", ProgressPayload {
            progress: 100,
            total: 100,
            status: "extracting".to_string(),
        });

        let mut out_file = File::create(&msi_path).map_err(|e| format!("Failed to create MSI file: {}", e))?;
        io::copy(&mut file, &mut out_file).map_err(|e| format!("Failed to extract MSI: {}", e))?;

        // Emit ready status (optional, but handled by frontend mostly)
        // We just return the path
        Ok(msi_path.to_string_lossy().to_string())
    } else {
        Err("No MSI file found in the update package".to_string())
    }
}

#[tauri::command]
pub async fn v2_apply_update(
    app: AppHandle,
    msi_path: String,
) -> Result<(), String> {
    // Emit installing status
    let _ = app.emit("update-progress", ProgressPayload {
        progress: 100,
        total: 100,
        status: "installing".to_string(),
    });

    let temp_dir = std::env::temp_dir();
    let current_exe = std::env::current_exe().map_err(|e| format!("Failed to get current exe path: {}", e))?;
    let batch_path = temp_dir.join("venscribe_update_helper.bat");
    
    // Create a temporary batch script to handle restart
    // Note: We use 'start "" "path"' to launch the new app non-blocking after msi
    let batch_content = format!(
        "@echo off\r\n\
         timeout /t 2 /nobreak > NUL\r\n\
         msiexec /i \"{}\" /passive /norestart\r\n\
         start \"\" \"{}\"\r\n\
         del \"%~f0\"",
        msi_path,
        current_exe.to_string_lossy()
    );

    let mut batch_file = File::create(&batch_path).map_err(|e| format!("Failed to create batch script: {}", e))?;
    batch_file.write_all(batch_content.as_bytes()).map_err(|e| format!("Failed to write batch script: {}", e))?;

    println!("[RUST UPDATER] Executing batch script: {:?}", batch_path);

    // Spawn cmd to run the batch script detached
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    Command::new("cmd")
        .args(["/C", &batch_path.to_string_lossy()])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Failed to launch update script: {}", e))?;

    // Terminate app immediately
    std::process::exit(0);
}
