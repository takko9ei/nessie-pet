use std::fs::{self, OpenOptions};
use std::io::Write;
use std::panic::catch_unwind;
use std::path::Path;
use std::sync::{mpsc, Arc};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[cfg(target_os = "macos")]
use rdev_macos as rdev;
use tauri::{AppHandle, Emitter, Manager};

const EMIT_INTERVAL: Duration = Duration::from_millis(30);

#[cfg(target_os = "macos")]
#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> u8;
}

pub fn start(app: &AppHandle) {
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|error| eprintln!("Nessie 无法解析应用日志目录：{error}"))
        .ok();

    // rdev 依赖 X11 RECORD，无法监听原生 Wayland 输入。
    #[cfg(target_os = "linux")]
    if std::env::var_os("WAYLAND_DISPLAY").is_some_and(|display| !display.is_empty()) {
        write_log(log_dir.as_deref(), "跳过监听：当前会话使用 Wayland");
        return;
    }

    #[cfg(target_os = "macos")]
    // 安全性：AXIsProcessTrusted 无参数，只读取当前进程的辅助功能信任状态。
    if unsafe { AXIsProcessTrusted() } == 0 {
        write_log(log_dir.as_deref(), "跳过监听：macOS 未授予辅助功能权限");
        return;
    }

    let (send_key, receive_key) = mpsc::sync_channel(1);
    let pump_app = app.clone();
    let pump_log = log_dir.clone();
    if let Err(error) = thread::Builder::new()
        .name("nessie-key-pump".into())
        .spawn(move || {
            let mut last_emit: Option<Instant> = None;
            while receive_key.recv().is_ok() {
                if last_emit.is_some_and(|last| last.elapsed() < EMIT_INTERVAL) {
                    continue;
                }
                if let Err(error) = pump_app.emit("nessie:key", ()) {
                    write_log(pump_log.as_deref(), &format!("发送按键事件失败：{error}"));
                    break;
                }
                last_emit = Some(Instant::now());
            }
        })
    {
        write_log(log_dir.as_deref(), &format!("启动按键泵失败：{error}"));
        return;
    }

    let listener_log = log_dir.clone();
    if let Err(error) = thread::Builder::new()
        .name("nessie-key-hook".into())
        .spawn(move || {
            write_log(listener_log.as_deref(), "启动全局按键监听");
            let result = catch_unwind(move || {
                // rdev 的键盘布局查询必须在 macOS 主线程执行。
                #[cfg(target_os = "macos")]
                rdev::set_is_main_thread(false);

                // rdev 可能在监听结束后仍保留回调，发送端随监听线程退出而释放。
                let send_key = Arc::new(send_key);
                let signal = Arc::downgrade(&send_key);
                let result = rdev::listen(move |event| {
                    if matches!(event.event_type, rdev::EventType::KeyPress(_)) {
                        if let Some(sender) = signal.upgrade() {
                            // 只尝试发送单位信号，满时丢弃，回调无需等待。
                            let _ = sender.try_send(());
                        }
                    }
                });
                drop(send_key);
                result
            });
            match result {
                Ok(Ok(())) => write_log(listener_log.as_deref(), "全局按键监听已结束"),
                Ok(Err(error)) => write_log(
                    listener_log.as_deref(),
                    &format!("全局按键监听失败：{error:?}"),
                ),
                Err(panic) => {
                    let reason = panic
                        .downcast_ref::<&str>()
                        .copied()
                        .or_else(|| panic.downcast_ref::<String>().map(String::as_str))
                        .unwrap_or("未知原因");
                    write_log(
                        listener_log.as_deref(),
                        &format!("全局按键监听发生 panic：{reason}"),
                    );
                }
            }
        })
    {
        write_log(log_dir.as_deref(), &format!("启动全局按键监听线程失败：{error}"));
    }
}

fn write_log(dir: Option<&Path>, message: &str) {
    let Some(dir) = dir else {
        eprintln!("Nessie keyhook：{message}");
        return;
    };
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let result = fs::create_dir_all(dir).and_then(|()| {
        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(dir.join("keyhook.log"))?;
        writeln!(file, "[{timestamp}] {message}")
    });
    if let Err(error) = result {
        eprintln!("Nessie 无法写入 keyhook.log：{error}（{message}）");
    }
}
