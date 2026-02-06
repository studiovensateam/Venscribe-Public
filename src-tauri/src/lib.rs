use enigo::{Enigo, Settings, Keyboard};
use std::thread;
use std::time::{Duration};
use std::io::Write;

use tauri::{Manager, Emitter};
use tauri::menu::{Menu, MenuItemBuilder, PredefinedMenuItem};
use tauri::tray::{TrayIconBuilder, TrayIconEvent};
mod engine_manager;
mod updater_v2;
use engine_manager::{get_engine_status, start_engine_setup, EngineManager};
use updater_v2::{v2_download_update, v2_extract_msi, v2_apply_update};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
struct UpdateManifest {
    version: String,
    notes: String,
    platforms: std::collections::HashMap<String, PlatformUpdate>,
}

#[derive(Serialize, Deserialize)]
struct PlatformUpdate {
    url: String,
}

#[derive(Serialize)]
struct UpdateResponse {
    has_update: bool,
    latest_version: String,
    notes: String,
    url: String,
}

#[tauri::command]
fn open_main_window(window: tauri::Window) {
    if let Some(main) = window.get_webview_window("main") {
        main.show().unwrap();
        main.unminimize().unwrap();
        main.set_focus().unwrap();
    }
}

#[tauri::command]
fn switch_mode(app: tauri::AppHandle, mode: String) {
    let _ = app.emit("switch-mode-event", mode);
}

// Add drag logic
#[tauri::command]
fn start_drag(window: tauri::Window) {
    println!("Start Drag Command Received!");
    let _ = window.start_dragging();
}

struct BackendState {
    port: std::sync::Arc<std::sync::Mutex<Option<u16>>>,
    log_path: std::path::PathBuf,
}

#[tauri::command]
fn get_backend_port(state: tauri::State<BackendState>) -> Option<u16> {
    let port_guard = state.port.lock().unwrap();
    *port_guard
}


#[tauri::command]
fn log_message(state: tauri::State<BackendState>, level: String, message: String) {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    let secs = now.as_secs();
    let timestamp = format!("{:02}:{:02}:{:02}", (secs % 86400) / 3600, (secs % 3600) / 60, secs % 60);
    
    let formatted = format!("[{}] [FRONTEND] [{}] {}", timestamp, level, message);
    println!("{}", formatted);
    
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&state.log_path)
    {
        let _ = writeln!(file, "{}", formatted);
    }
}

#[tauri::command]
fn inject_text(text: &str) {
    let mut enigo = Enigo::new(&Settings::default()).expect("Failed to init Enigo");
    
    // Type character by character with a delay to look natural
    for c in text.chars() {
        let _ = enigo.text(&c.to_string());
        thread::sleep(Duration::from_millis(15)); 
    }
}

#[tauri::command]
fn set_window_width(window: tauri::Window, width: f64) {
    let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize {
        width,
        height: 720.0,
    }));
}

#[tauri::command]
fn ping_me() {
    println!(">>> PING RECEIVED <<<");
    let _ = std::io::stdout().flush();
}

#[tauri::command]
fn set_theme_icon(window: tauri::Window, is_dark: bool) {
    let icon_bytes = if is_dark {
        include_bytes!("../../src/assets/logos/logo-white.png").to_vec()
    } else {
        include_bytes!("../../src/assets/logos/logo.png").to_vec()
    };
    
    if let Ok(icon) = tauri::image::Image::from_bytes(&icon_bytes) {
        if let Err(e) = window.set_icon(icon.clone()) {
            println!("Error setting window icon: {:?}", e);
        }
        if let Some(tray) = window.app_handle().tray_by_id("main-tray") {
            if let Err(e) = tray.set_icon(Some(icon)) {
                 println!("Error setting tray icon: {:?}", e);
            }
        }
    }
}

#[tauri::command]
async fn check_for_updates_rust(app: tauri::AppHandle) -> Result<UpdateResponse, String> {
    let current_version = app.package_info().version.to_string();
    println!("[RUST UPDATER] Checking for updates. Current version: {}", current_version);

    let manifest_url = "https://github.com/studiovensateam/Venscribe-Public/releases/latest/download/latest.json";
    
    let client = reqwest::Client::builder()
        .user_agent("venscribe-app")
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client.get(manifest_url)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Server returned error: {}", response.status()));
    }

    let manifest: UpdateManifest = response.json()
        .await
        .map_err(|e| format!("Failed to parse manifest: {}", e))?;

    let latest_version = manifest.version.clone();
    let has_update = is_newer_version(&current_version, &latest_version);

    let platform_key = "windows-x86_64"; // Assuming Windows for now as per project context
    let url = manifest.platforms.get(platform_key)
        .map(|p| p.url.clone())
        .unwrap_or_default();

    println!("[RUST UPDATER] Latest: {}, HasUpdate: {}", latest_version, has_update);

    Ok(UpdateResponse {
        has_update,
        latest_version,
        notes: manifest.notes,
        url,
    })
}

fn is_newer_version(current: &str, latest: &str) -> bool {
    let current_parts: Vec<&str> = current.split('.').collect();
    let latest_parts: Vec<&str> = latest.split('.').collect();

    for i in 0..std::cmp::min(current_parts.len(), latest_parts.len()) {
        let c = current_parts[i].parse::<u32>().unwrap_or(0);
        let l = latest_parts[i].parse::<u32>().unwrap_or(0);
        if l > c { return true; }
        if c > l { return false; }
    }
    latest_parts.len() > current_parts.len()
}

#[tauri::command]
fn start_backend(app: tauri::AppHandle) -> Result<(), String> {
    spawn_backend(&app)
}

fn spawn_backend(app: &tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<BackendState>();
    let log_path = state.log_path.clone();
    let backend_port_arc = state.port.clone();
    let backend_port_arc_monitor = backend_port_arc.clone();
    let backend_port_arc_health = backend_port_arc.clone();
    
    // Check if port already exists (don't spawn twice)
    {
        let port_guard = backend_port_arc.lock().unwrap();
        if port_guard.is_some() {
            return Ok(()); // Already running
        }
    }

    let engine_exe = EngineManager::get_engine_exe(app);
    let backend_exe = if engine_exe.exists() {
        engine_exe
    } else {
        let resource_dir = app.path().resource_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
        let fallback_exe = resource_dir.join("resources").join("backend").join("venscribe-engine.exe");
        if fallback_exe.exists() {
            fallback_exe
        } else {
            // Log missing and early exit
            println!("[RUST] Engine executable missing. Skipping spawn.");
            return Ok(()); // Wait for onboarding
        }
    };

    println!("[RUST] Spawning backend from: {:?}", backend_exe);
    
    use std::process::{Command, Stdio};
    use std::os::windows::process::CommandExt;
    use std::io::{BufRead, BufReader};

    let child = Command::new(&backend_exe)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(0x08000000) // CREATE_NO_WINDOW
        .spawn()
        .map_err(|e| format!("Failed to spawn backend: {:?}", e))?;

    let mut child = child;
    let stdout = child.stdout.take().expect("Failed to open stdout");
    let stderr = child.stderr.take().expect("Failed to open stderr");

    let app_handle_clone = app.clone();
    let log_path_thread = log_path.clone();
    
    // 1. Output Monitor Thread (Stdout)
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line in reader.lines() {
            if let Ok(line) = line {
                 println!("[BACKEND] {}", line);
                 if let Some(idx) = line.find("PORT: ") {
                    let port_str = line[idx+6..].trim();
                    if let Ok(p) = port_str.parse::<u16>() {
                        {
                            let mut port_guard = backend_port_arc_monitor.lock().unwrap();
                            *port_guard = Some(p);
                        }
                        println!("[RUST] Detected Backend Port: {}", p);
                        let _ = app_handle_clone.emit("backend-port", p);
                    }
                 }
                 if let Ok(mut file) = std::fs::OpenOptions::new().create(true).append(true).open(&log_path_thread) {
                      let _ = writeln!(file, "[BACKEND] {}", line.trim());
                 }
            }
        }
    });

    // 2. Stderr Monitor Thread
    let log_path_err = log_path.clone();
    std::thread::spawn(move || {
        let reader = BufReader::new(stderr);
        for line in reader.lines() {
            if let Ok(line) = line {
                eprintln!("[BACKEND ERR] {}", line);
                if let Ok(mut file) = std::fs::OpenOptions::new().create(true).append(true).open(&log_path_err) {
                     let _ = writeln!(file, "[BACKEND ERR] {}", line.trim());
                }
            }
        }
    });

    // 3. Health Check Thread
    let log_path_health = log_path.clone();
    let app_handle_health = app.clone();
    
    tauri::async_runtime::spawn(async move {
        let max_attempts = 30; // 15 seconds
        let mut port: Option<u16> = None;
        for _ in 0..max_attempts {
            {
                let port_guard = backend_port_arc_health.lock().unwrap();
                if let Some(p) = *port_guard {
                    port = Some(p);
                    break; 
                }
            }
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;
        }

        if let Some(p) = port {
            let health_url = format!("http://127.0.0.1:{}/health", p);
            let client = reqwest::Client::new();
            let mut health_attempts = 0;
            loop {
                match client.get(&health_url).send().await {
                    Ok(response) if response.status().is_success() => break,
                    _ => {
                        health_attempts += 1;
                        if health_attempts >= 40 {
                            show_native_error_dialog("Venscribe - Backend Error", &format!("Backend health check failed.\n\nLogs: {}", log_path_health.display()));
                            std::process::exit(1);
                        }
                        tokio::time::sleep(std::time::Duration::from_millis(500)).await;
                    },
                }
            }
        } else {
             show_native_error_dialog("Venscribe - Backend Error", &format!("Backend timeout (15s). No port detected.\n\nLogs: {}", log_path_health.display()));
             std::process::exit(1);
        }
    });

    Ok(())
}

fn show_native_error_dialog(title: &str, message: &str) {
    let safe_msg = message.replace("'", "''");
    let safe_title = title.replace("'", "''");
    let ps_command = format!(
        "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show('{}', '{}', 'OK', 'Error')",
        safe_msg, safe_title
    );
    let _ = std::process::Command::new("powershell")
        .args(&["-NoProfile", "-Command", &ps_command])
        .output();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            inject_text, 
            open_main_window, 
            start_drag, 
            set_window_width, 
            switch_mode, 
            set_theme_icon, 
            ping_me, 
            get_backend_port, 
            log_message,
            get_engine_status,
            start_engine_setup,
            start_backend,
            check_for_updates_rust,
            v2_download_update,
            v2_extract_msi,
            v2_apply_update
        ])
        .setup(|app| {
            let backend_port_arc: std::sync::Arc<std::sync::Mutex<Option<u16>>>= std::sync::Arc::new(std::sync::Mutex::new(None));

            use rand::Rng;
            let handshake_secret_val: String = rand::thread_rng()
                .sample_iter(&rand::distributions::Alphanumeric)
                .take(32)
                .map(char::from)
                .collect();

            let app_log_dir = app.path().app_log_dir().unwrap_or_else(|_| {
                std::env::temp_dir().join("Venscribe").join("logs")
            });
            if !app_log_dir.exists() {
                 let _ = std::fs::create_dir_all(&app_log_dir);
            }
            let log_path = app_log_dir.join("venscribe_debug.log");

            app.manage(BackendState {
                port: backend_port_arc.clone(),
                log_path: log_path.clone(),
            });

            // Tray & Windows Setup
            let show_i = MenuItemBuilder::with_id("show", "Show Venscribe").build(app)?;
            let quit_i = MenuItemBuilder::with_id("quit", "Quit Venscribe").build(app)?;
            let tray_menu = Menu::with_items(app, &[&show_i, &PredefinedMenuItem::separator(app)?, &quit_i])?;

            let _tray = TrayIconBuilder::with_id("main-tray")
                .menu(&tray_menu)
                .on_menu_event(|app, event| {
                    if event.id == "quit" { app.exit(0); }
                    else if event.id == "show" {
                        if let Some(main) = app.get_webview_window("main") {
                            let _ = main.show(); let _ = main.unminimize(); let _ = main.set_focus();
                        }
                    }
                })
                .icon(app.default_window_icon().unwrap().clone())
                .build(app)?;

            let main_window = app.get_webview_window("main").unwrap();
            let main_clone = main_window.clone();

            #[cfg(target_os = "windows")]
            {
               let _ = main_window.set_shadow(false);
               let _ = main_window.set_decorations(false);
            }
            let _ = main_window.show();

            main_window.on_window_event(move |event| {
                if let tauri::WindowEvent::CloseRequested { .. } = event {
                    std::process::exit(0);
                }
            });

            // Initial Backend Spawn
            let _ = spawn_backend(&app.handle());

            // Overlay Polling
            if let Some(overlay_window) = app.get_webview_window("overlay") {
                #[cfg(target_os = "windows")]
                {
                    let _ = overlay_window.set_shadow(false);
                    let _ = overlay_window.set_decorations(false);
                }
                
                let main_window_for_polling = main_clone.clone();
                let overlay_window_clone = overlay_window.clone();
                std::thread::spawn(move || {
                    let mut is_shown = false;
                    loop {
                        if let Ok(minimized) = main_window_for_polling.is_minimized() {
                            if minimized && !is_shown {
                                if let Ok(Some(monitor)) = overlay_window_clone.primary_monitor() {
                                    let screen_size = monitor.size();
                                    let scale = monitor.scale_factor();
                                    if let Ok(size) = overlay_window_clone.inner_size() {
                                        let x = (screen_size.width as f64 / scale - size.width as f64 / scale) / 2.0;
                                        let _ = overlay_window_clone.set_position(tauri::Position::Logical(tauri::LogicalPosition { x, y: 20.0 }));
                                    }
                                }
                                let _ = overlay_window_clone.show(); is_shown = true;
                            } else if !minimized && is_shown {
                                let _ = overlay_window_clone.hide(); is_shown = false;
                            }
                        }
                        thread::sleep(Duration::from_millis(200));
                    }
                });
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, event| {
            if let tauri::RunEvent::ExitRequested { .. } = event {
                #[cfg(target_os = "windows")]
                {
                    use std::os::windows::process::CommandExt;
                    const CREATE_NO_WINDOW: u32 = 0x08000000;
                    let _ = std::process::Command::new("taskkill")
                        .args(["/F", "/IM", "venscribe-engine.exe"])
                        .creation_flags(CREATE_NO_WINDOW)
                        .output();
                }
            }
        });
}
