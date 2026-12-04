#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;
use std::thread;
use tauri::{DragDropEvent, Emitter, WindowEvent};

mod keyhook;

const MAX_DROP_PATHS: usize = 200;

/// 在系统默认浏览器打开项目主页。URL 写死在原生侧，前端无法注入任意地址。
#[tauri::command]
fn open_repo() -> Result<(), String> {
    let url = "https://github.com/takko9ei/nessie-pet";
    #[cfg(target_os = "macos")]
    let child = Command::new("open").arg(url).spawn();
    #[cfg(target_os = "windows")]
    let child = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    #[cfg(target_os = "linux")]
    let child = Command::new("xdg-open").arg(url).spawn();

    let mut child = child.map_err(|error| {
        let message = format!("Nessie 无法启动项目链接打开器：{error}");
        eprintln!("{message}");
        message
    })?;
    let _wait = tauri::async_runtime::spawn_blocking(move || match child.wait() {
        Ok(status) if !status.success() => eprintln!("Nessie 项目链接打开器退出：{status}"),
        Err(error) => eprintln!("Nessie 无法回收项目链接打开器：{error}"),
        Ok(_) => {}
    });
    Ok(())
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
                let path_count = paths.len().min(MAX_DROP_PATHS);
                let truncated = paths.len() - path_count;
                if truncated > 0 {
                    eprintln!("Nessie 截断文件投喂批次，跳过 {truncated} 个路径");
                }
                let paths = paths[..path_count].to_vec();
                let (x, y) = (position.x, position.y);
                let window = window.clone();
                if let Err(error) = thread::Builder::new()
                    .name("nessie-file-food".into())
                    .spawn(move || {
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
                                (x, y, files),
                            ) {
                                eprintln!("Nessie could not deliver dropped file metadata: {error}");
                            }
                        }
                    })
                {
                    eprintln!("Nessie 无法启动文件投喂线程：{error}");
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Nessie");
}
