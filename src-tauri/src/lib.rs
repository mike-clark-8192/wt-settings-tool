use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use std::env;
use std::fs;
use std::process::Command;
use notify_debouncer_mini::{new_debouncer, notify::RecursiveMode, DebounceEventResult, Debouncer};
use notify::RecommendedWatcher;
use tauri::{AppHandle, Emitter, Manager};
use serde::{Serialize, Deserialize};

// Global state to hold the file watcher
struct WatcherState {
    watcher: Option<Debouncer<RecommendedWatcher>>,
    watching_path: Option<PathBuf>,
}

// Windows Terminal installation info
#[derive(Serialize)]
struct WTInstallation {
    name: String,
    path: String,
    exists: bool,
}

#[tauri::command]
fn get_wt_settings_paths() -> Vec<WTInstallation> {
    let local_app_data = env::var("LOCALAPPDATA").unwrap_or_default();
    if local_app_data.is_empty() {
        return vec![];
    }

    let installations = vec![
        ("Windows Terminal", "Microsoft.WindowsTerminal_8wekyb3d8bbwe"),
        ("Windows Terminal Preview", "Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe"),
        ("Windows Terminal Canary", "Microsoft.WindowsTerminalCanary_8wekyb3d8bbwe"),
    ];

    installations
        .into_iter()
        .map(|(name, package)| {
            let path = format!(
                "{}\\Packages\\{}\\LocalState\\settings.json",
                local_app_data, package
            );
            let exists = PathBuf::from(&path).exists();
            WTInstallation {
                name: name.to_string(),
                path,
                exists,
            }
        })
        .collect()
}

// Built-in action from defaults.json
#[derive(Serialize, Clone)]
struct BuiltinAction {
    id: String,
    command: serde_json::Value,
}

#[tauri::command]
fn get_builtin_actions() -> Vec<BuiltinAction> {
    // Use PowerShell to get Windows Terminal installation paths (WindowsApps dir listing requires special perms)
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            "Get-AppxPackage -Name '*WindowsTerminal*' | Select-Object -ExpandProperty InstallLocation"
        ])
        .output();

    let install_locations = match output {
        Ok(out) => {
            String::from_utf8_lossy(&out.stdout)
                .lines()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect::<Vec<_>>()
        }
        Err(e) => {
            log::warn!("Failed to run PowerShell to get WT paths: {}", e);
            return vec![];
        }
    };

    if install_locations.is_empty() {
        log::warn!("No Windows Terminal installations found via PowerShell");
        return vec![];
    }

    for location in &install_locations {
        let defaults_path = PathBuf::from(location).join("defaults.json");
        log::info!("Checking for defaults.json at: {:?}", defaults_path);

        if !defaults_path.exists() {
            continue;
        }

        // Try to read and parse defaults.json
        match fs::read_to_string(&defaults_path) {
            Ok(content) => {
                // Remove comments (defaults.json has // comments)
                let clean_content = remove_json_comments(&content);

                match serde_json::from_str::<serde_json::Value>(&clean_content) {
                    Ok(json) => {
                        if let Some(actions) = json.get("actions").and_then(|a| a.as_array()) {
                            let mut result = Vec::new();

                            for action in actions {
                                if let (Some(id), Some(command)) = (
                                    action.get("id").and_then(|i| i.as_str()),
                                    action.get("command")
                                ) {
                                    result.push(BuiltinAction {
                                        id: id.to_string(),
                                        command: command.clone(),
                                    });
                                }
                            }

                            if !result.is_empty() {
                                log::info!("Loaded {} built-in actions from {:?}", result.len(), defaults_path);
                                return result;
                            }
                        }
                    }
                    Err(e) => {
                        log::warn!("Failed to parse JSON from {:?}: {}", defaults_path, e);
                    }
                }
            }
            Err(e) => {
                log::warn!("Failed to read {:?}: {}", defaults_path, e);
            }
        }
    }

    log::warn!("No Windows Terminal defaults.json found");
    vec![]
}

// Remove // and /* */ style comments from JSON, and handle trailing commas
fn remove_json_comments(input: &str) -> String {
    let mut result = String::with_capacity(input.len());
    let mut chars = input.chars().peekable();
    let mut in_string = false;

    while let Some(c) = chars.next() {
        if in_string {
            result.push(c);
            if c == '"' {
                in_string = false;
            } else if c == '\\' {
                // Skip escaped character
                if let Some(next) = chars.next() {
                    result.push(next);
                }
            }
        } else if c == '"' {
            in_string = true;
            result.push(c);
        } else if c == '/' {
            if let Some(&next) = chars.peek() {
                if next == '/' {
                    // Line comment - skip to end of line
                    chars.next();
                    while let Some(&nc) = chars.peek() {
                        if nc == '\n' {
                            break;
                        }
                        chars.next();
                    }
                } else if next == '*' {
                    // Block comment - skip to */
                    chars.next();
                    while let Some(nc) = chars.next() {
                        if nc == '*' {
                            if let Some(&'/' ) = chars.peek() {
                                chars.next();
                                break;
                            }
                        }
                    }
                } else {
                    result.push(c);
                }
            } else {
                result.push(c);
            }
        } else {
            result.push(c);
        }
    }

    // Remove trailing commas before ] or }
    // This regex approach handles: ,] ,} , ] , } with whitespace/newlines
    let re = regex::Regex::new(r",(\s*[}\]])").unwrap();
    re.replace_all(&result, "$1").to_string()
}

#[tauri::command]
fn start_watching(app: AppHandle, path: String) -> Result<(), String> {
    let state = app.state::<Mutex<WatcherState>>();
    let mut state = state.lock().map_err(|e| e.to_string())?;

    // Stop any existing watcher
    state.watcher = None;
    state.watching_path = None;

    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err(format!("File does not exist: {}", path));
    }

    let app_handle = app.clone();
    let watched_path = path.clone();

    // Create a debounced watcher (500ms debounce to avoid duplicate events)
    let mut debouncer = new_debouncer(
        Duration::from_millis(500),
        move |result: DebounceEventResult| {
            match result {
                Ok(events) => {
                    // Check if any event is for our watched file
                    for event in events {
                        if event.path.to_string_lossy().contains(&watched_path) {
                            log::info!("File changed: {:?}", event.path);
                            let _ = app_handle.emit("file-changed", &watched_path);
                            break;
                        }
                    }
                }
                Err(error) => {
                    log::error!("Watch error: {:?}", error);
                }
            }
        },
    ).map_err(|e| format!("Failed to create watcher: {}", e))?;

    // Watch the parent directory (more reliable than watching a single file)
    let parent = path_buf.parent().ok_or("Cannot get parent directory")?;
    debouncer.watcher()
        .watch(parent, RecursiveMode::NonRecursive)
        .map_err(|e| format!("Failed to watch directory: {}", e))?;

    state.watcher = Some(debouncer);
    state.watching_path = Some(path_buf);

    log::info!("Started watching: {}", path);
    Ok(())
}

#[tauri::command]
fn stop_watching(app: AppHandle) -> Result<(), String> {
    let state = app.state::<Mutex<WatcherState>>();
    let mut state = state.lock().map_err(|e| e.to_string())?;

    if let Some(path) = &state.watching_path {
        log::info!("Stopped watching: {:?}", path);
    }

    state.watcher = None;
    state.watching_path = None;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Mutex::new(WatcherState {
            watcher: None,
            watching_path: None,
        }))
        .invoke_handler(tauri::generate_handler![start_watching, stop_watching, get_wt_settings_paths, get_builtin_actions])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
                app.handle().plugin(tauri_plugin_mcp_bridge::init())?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
