#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{DragDropEvent, Emitter, WindowEvent};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // rdev uses X11's RECORD extension, which cannot monitor native Wayland input.
            #[cfg(target_os = "linux")]
            if std::env::var_os("WAYLAND_DISPLAY").is_some_and(|display| !display.is_empty()) {
                return Ok(());
            }

            let handle = app.handle().clone();
            std::thread::spawn(move || {
                if let Err(error) = rdev::listen(move |event| {
                    // Forward only the occurrence of a keypress. No key or text is logged or sent.
                    if matches!(event.event_type, rdev::EventType::KeyPress(_)) {
                        let _ = handle.emit("nessie:key", ());
                    }
                }) {
                    eprintln!("Nessie global keyboard listener is unavailable: {error:?}");
                }
            });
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
