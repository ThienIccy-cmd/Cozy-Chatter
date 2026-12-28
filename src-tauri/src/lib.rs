// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

// Swap the small loading window for the real one. Safe to call more than once.
fn show_main(app: &tauri::AppHandle) {
    use tauri::Manager;
    if let Some(splash) = app.get_webview_window("splash") {
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.show();
            let _ = main.set_focus();
        }
        let _ = splash.close();
    }
}

#[tauri::command]
fn app_ready(app: tauri::AppHandle) {
    show_main(&app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            #[cfg(any(windows, target_os = "linux"))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                app.deep_link().register_all()?;
            }
            // Never leave the app stuck on the loading window
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(10));
                show_main(&handle);
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet, app_ready])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
