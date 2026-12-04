use std::fs::{self, OpenOptions};
use std::io::Write;
use std::panic::catch_unwind;
use std::path::Path;
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[cfg(target_os = "macos")]
use macos::listen;
use tauri::{AppHandle, Emitter, Manager};

const EMIT_INTERVAL: Duration = Duration::from_millis(30);

#[cfg(target_os = "macos")]
mod macos {
    use super::write_log;
    use std::cell::Cell;
    use std::ffi::c_void;
    use std::path::Path;
    use std::ptr;
    use std::sync::mpsc::SyncSender;

    const SESSION_EVENT_TAP: u32 = 1;
    const HEAD_INSERT_EVENT_TAP: u32 = 0;
    const LISTEN_ONLY: u32 = 1;
    const KEY_DOWN: u32 = 10;
    const TAP_DISABLED_BY_TIMEOUT: u32 = 0xFFFF_FFFE;
    const TAP_DISABLED_BY_USER_INPUT: u32 = 0xFFFF_FFFF;

    type EventTapCallback =
        extern "C" fn(*mut c_void, u32, *mut c_void, *mut c_void) -> *mut c_void;

    #[link(name = "ApplicationServices", kind = "framework")]
    extern "C" {
        fn AXIsProcessTrusted() -> u8;
    }

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventTapCreate(
            location: u32,
            placement: u32,
            options: u32,
            mask: u64,
            callback: EventTapCallback,
            refcon: *mut c_void,
        ) -> *mut c_void;
        fn CGEventTapEnable(port: *mut c_void, enable: bool);
        // 回调参数已经提供事件类型，无需再次读取事件。
        #[allow(dead_code)]
        fn CGEventGetType(event: *mut c_void) -> u32;
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        static kCFRunLoopCommonModes: *const c_void;
        fn CFMachPortCreateRunLoopSource(
            allocator: *const c_void,
            port: *mut c_void,
            order: isize,
        ) -> *mut c_void;
        fn CFMachPortInvalidate(port: *mut c_void);
        fn CFRunLoopGetCurrent() -> *mut c_void;
        fn CFRunLoopAddSource(run_loop: *mut c_void, source: *mut c_void, mode: *const c_void);
        fn CFRunLoopRun();
        fn CFRelease(object: *const c_void);
    }

    struct TapContext {
        sender: SyncSender<()>,
        port: Cell<*mut c_void>,
    }

    pub(super) fn is_trusted() -> bool {
        // 安全性：该函数无参数，只读取当前进程的辅助功能信任状态。
        unsafe { AXIsProcessTrusted() != 0 }
    }

    pub(super) fn listen(sender: SyncSender<()>, log_dir: Option<&Path>) -> Result<(), String> {
        // refcon 不由系统持有所有权。将发送端和端口常驻于堆上，正常监听时与应用同寿命。
        let context = Box::leak(Box::new(TapContext {
            sender,
            port: Cell::new(ptr::null_mut()),
        })) as *mut TapContext;

        // 安全性：系统仅在注册的当前线程 run loop 上调用回调。先保存有效端口再注册，
        // 退出时先使端口及其 source 失效，再释放 Create 返回的引用和 refcon。
        unsafe {
            let port = CGEventTapCreate(
                SESSION_EVENT_TAP,
                HEAD_INSERT_EVENT_TAP,
                LISTEN_ONLY,
                1_u64 << KEY_DOWN,
                event_callback,
                context.cast(),
            );
            if port.is_null() {
                drop(Box::from_raw(context));
                return Err("CGEventTapCreate 返回空指针".into());
            }

            let source = CFMachPortCreateRunLoopSource(ptr::null(), port, 0);
            if source.is_null() {
                CFMachPortInvalidate(port);
                CFRelease(port);
                drop(Box::from_raw(context));
                return Err("CFMachPortCreateRunLoopSource 返回空指针".into());
            }

            (*context).port.set(port);
            CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
            CGEventTapEnable(port, true);
            write_log(log_dir, "已创建 macOS 按键 CGEventTap");
            CFRunLoopRun();

            CFMachPortInvalidate(port);
            CFRelease(source);
            CFRelease(port);
            drop(Box::from_raw(context));
        }
        Ok(())
    }

    extern "C" fn event_callback(
        _proxy: *mut c_void,
        event_type: u32,
        event: *mut c_void,
        refcon: *mut c_void,
    ) -> *mut c_void {
        // 只处理系统给出的事件类型，避免在监听线程查询键盘布局或翻译字符。
        // 安全性：refcon 指向当前监听线程持有的 TapContext，端口在回调可能触发前已初始化。
        unsafe {
            let context = &*refcon.cast::<TapContext>();
            match event_type {
                KEY_DOWN => {
                    let _ = context.sender.try_send(());
                }
                TAP_DISABLED_BY_TIMEOUT | TAP_DISABLED_BY_USER_INPUT => {
                    CGEventTapEnable(context.port.get(), true);
                }
                _ => {}
            }
        }
        event
    }
}

#[cfg(not(target_os = "macos"))]
fn listen(send_key: mpsc::SyncSender<()>, _log_dir: Option<&Path>) -> Result<(), String> {
    use std::sync::Arc;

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
    result.map_err(|error| format!("{error:?}"))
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
    if !macos::is_trusted() {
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
            let result = catch_unwind(|| listen(send_key, listener_log.as_deref()));
            match result {
                Ok(Ok(())) => write_log(listener_log.as_deref(), "全局按键监听已结束"),
                Ok(Err(error)) => write_log(
                    listener_log.as_deref(),
                    &format!("全局按键监听失败：{error}"),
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
