#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{DragDropEvent, Emitter, WindowEvent};

mod keyhook;

/// 在系统默认浏览器打开项目主页。URL 写死在原生侧，前端无法注入任意地址。
#[tauri::command]
fn open_repo() {
    let url = "https://github.com/takko9ei/nessie-pet";
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(url).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("cmd").args(["/C", "start", "", url]).spawn();
    #[cfg(target_os = "linux")]
    let _ = std::process::Command::new("xdg-open").arg(url).spawn();
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![keyhook::debug::keyhook_status, open_repo]) // DEBUG-REMOVE：keyhook_status 待删，open_repo 保留
        .setup(|app| {
            keyhook::start(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, position }) = event {
                // Only use the file name, size and extension. Never read contents,
                // move, delete, or upload files. Paths come from the native drop only.
                let files: Vec<_> = paths
                    .iter()
                    .filter_map(|path| {
                        let metadata = path.metadata().ok()?;
                        if !metadata.is_file() {
                            return None;
                        }
                        let name = path.file_name()?.to_string_lossy().into_owned();
                        let extension = path
                            .extension()
                            .unwrap_or_default()
                            .to_string_lossy()
                            .into_owned();
                        Some((name, metadata.len(), extension))
                    })
                    .collect();
                if !files.is_empty() {
                    if let Err(error) = window.emit_to(
                        window.label(),
                        "nessie://file-food",
                        (position.x, position.y, files),
                    ) {
                        eprintln!("Nessie could not deliver dropped file metadata: {error}");
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Nessie");
}
