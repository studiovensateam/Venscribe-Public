use tauri::{AppHandle, Manager, Emitter};
use std::path::PathBuf;
use std::fs;
use serde::{Deserialize, Serialize};
use futures_util::StreamExt;
use std::io::Write;

#[allow(dead_code)]
#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct EngineMetadata {
    pub version: String,
    pub install_path: String,
}

pub struct EngineManager;

impl EngineManager {
    pub fn get_engine_dir(app: &AppHandle) -> PathBuf {
        app.path().app_data_dir().unwrap().join("engine")
    }

    pub fn get_engine_exe(app: &AppHandle) -> PathBuf {
        Self::get_engine_dir(app).join("venscribe-engine.exe")
    }

    pub fn is_engine_ready(app: &AppHandle) -> bool {
        let exe_path = Self::get_engine_exe(app);
        exe_path.exists()
    }

    pub async fn download_engine(app: AppHandle, url: String) -> Result<(), String> {
        let engine_dir = Self::get_engine_dir(&app);
        if !engine_dir.exists() {
            fs::create_dir_all(&engine_dir).map_err(|e| e.to_string())?;
        }

        let zip_path = engine_dir.join("engine_download.zip");
        let client = reqwest::Client::new();
        
        let mut downloaded: u64 = 0;
        if zip_path.exists() {
            downloaded = fs::metadata(&zip_path).map(|m| m.len()).unwrap_or(0);
        }

        let mut headers = reqwest::header::HeaderMap::new();
        if downloaded > 0 {
             headers.insert(reqwest::header::RANGE, format!("bytes={}-", downloaded).parse().unwrap());
        }

        let response = client.get(url)
            .headers(headers)
            .send().await.map_err(|e| e.to_string())?;

        let is_partial = response.status() == reqwest::StatusCode::PARTIAL_CONTENT;
        if !is_partial && downloaded > 0 {
            downloaded = 0;
            let _ = fs::File::create(&zip_path).map_err(|e| e.to_string())?; 
        }

        let total_size = response.content_length().unwrap_or(0) + downloaded;
        let mut stream = response.bytes_stream();

        let file = fs::OpenOptions::new()
            .create(true)
            .write(true)
            .append(is_partial)
            .open(&zip_path)
            .map_err(|e| e.to_string())?;

        // Use BufWriter for performance with larger buffer (8MB)
        let mut writer = std::io::BufWriter::with_capacity(8 * 1024 * 1024, file); 

        let mut last_emit_time = std::time::Instant::now();
        let mut last_progress = 0;

        while let Some(item) = stream.next().await {
            let chunk = item.map_err(|e| e.to_string())?;
            writer.write_all(&chunk).map_err(|e| e.to_string())?;
            
            downloaded += chunk.len() as u64;
            let progress = if total_size > 0 {
                (downloaded as f64 / total_size as f64 * 100.0) as u32
            } else {
                0
            };
            
            // Throttle to 500ms or 1% change to reduce IPC overhead
            if last_emit_time.elapsed().as_millis() > 500 || (progress > last_progress && progress % 5 == 0) || downloaded == total_size {
                let _ = app.emit("engine-download-progress", serde_json::json!({
                    "progress": progress,
                    "downloaded": downloaded,
                    "total": total_size
                }));
                last_emit_time = std::time::Instant::now();
                last_progress = progress;
            }
        }
        
        writer.flush().map_err(|e| e.to_string())?;

        // Extraction logic
        Self::extract_engine(&app, zip_path).await?;

        Ok(())
    }

    pub async fn extract_engine(app: &AppHandle, zip_path: PathBuf) -> Result<(), String> {
        let engine_dir = Self::get_engine_dir(app);
        let file = fs::File::open(&zip_path).map_err(|e| e.to_string())?;
        let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

        let _ = app.emit("engine-status", "extracting");

        for i in 0..archive.len() {
            let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
            
            // SANITIZE PATH to prevent Zip Slip and OS errors
            let outpath = match file.enclosed_name() {
                Some(path) => engine_dir.join(path),
                None => continue,
            };

            // Ensure we are inside engine_dir
            if !outpath.starts_with(&engine_dir) {
                 continue; // skip files outside target
            }

            if (*file.name()).ends_with('/') || file.is_dir() { 
                fs::create_dir_all(&outpath).map_err(|e| e.to_string())?;
            } else {
                if let Some(p) = outpath.parent() {
                    if !p.exists() {
                        fs::create_dir_all(&p).map_err(|e| e.to_string())?;
                    }
                }
                
                // LONG PATH HANDLING for Windows: Prefix with \\?\ if absolutely necessary, 
                // but usually std::fs handles it if configured in manifest. 
                // Ensuring valid filename is key.
                
                let mut outfile = fs::File::create(&outpath).map_err(|e| e.to_string())?;
                std::io::copy(&mut file, &mut outfile).map_err(|e| e.to_string())?;
            }
        }

        // Cleanup
        let _ = fs::remove_file(zip_path);
        let _ = app.emit("engine-status", "ready");
        
        Ok(())
    }
}

#[tauri::command]
pub async fn get_engine_status(app: AppHandle) -> String {
    if EngineManager::is_engine_ready(&app) {
        "ready".to_string()
    } else {
        "missing".to_string()
    }
}

#[tauri::command]
pub async fn start_engine_setup(app: AppHandle, url: String) -> Result<(), String> {
    EngineManager::download_engine(app, url).await
}
