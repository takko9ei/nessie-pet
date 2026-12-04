use std::fs::{self, OpenOptions};
use std::io::Write;
use std::panic::catch_unwind;
use std::path::Path;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{mpsc, Arc};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[cfg(target_os = "macos")]
use macos::listen;
use tauri::{AppHandle, Emitter, Manager};

pub(crate) mod debug; // DEBUG-REMOVE

const EMIT_INTERVAL: Duration = Duration::from_millis(30);

#[derive(Clone)]
struct KeySender {
    pending: Arc<AtomicU32>,
    wake: mpsc::SyncSender<()>,
}

impl KeySender {
    fn record(&self) {
        debug::record_key_time(); // DEBUG-REMOVE
        // 通道只负责唤醒转发线程，按键全部累加到同一个计数器。
        if self.pending.fetch_add(1, Ordering::Release) == 0 {
            let _ = self.wake.try_send(());
        }
    }
}

#[derive(Clone, serde::Serialize)]
struct KeyBatch {
    count: u32,
}

#[cfg(target_os = "macos")]
mod macos {
    use super::debug; // DEBUG-REMOVE
    use super::{thread, write_log, Duration, KeySender};
    use std::cell::Cell;
    use std::ffi::c_void;
    use std::path::Path;
    use std::ptr;

    const SESSION_EVENT_TAP: u32 = 1;
    const HEAD_INSERT_EVENT_TAP: u32 = 0;
    const LISTEN_ONLY: u32 = 1;
    const KEY_DOWN: u32 = 10;
    const TAP_DISABLED_BY_TIMEOUT: u32 = 0xFFFF_FFFE;
    const TAP_DISABLED_BY_USER_INPUT: u32 = 0xFFFF_FFFF;
    const RETRY_INTERVAL: Duration = Duration::from_secs(5);

    type EventTapCallback =
        extern "C" fn(*mut c_void, u32, *mut c_void, *mut c_void) -> *mut c_void;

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
        fn CGEventTapIsEnabled(port: *mut c_void) -> bool;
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
        fn CFRunLoopStop(run_loop: *mut c_void);
        fn CFRelease(object: *const c_void);
    }

    struct TapContext {
        sender: KeySender,
        port: Cell<*mut c_void>,
    }

    pub(super) fn listen(sender: KeySender, log_dir: Option<&Path>) -> Result<(), String> {
        let log_transition = |message: &str| {
            let message = &debug::with_ax_trust(message); // DEBUG-REMOVE
            write_log(log_dir, message);
        };
        let mut failed = false;
        loop {
            // 直接创建只读 tap；权限可能在应用运行期间授予。
            let result = run_tap(sender.clone(), || {
                debug::set_tap_state(debug::TapState::Running); // DEBUG-REMOVE
                log_transition(if failed {
                    "macOS 按键 CGEventTap 已恢复"
                } else {
                    "已创建 macOS 按键 CGEventTap"
                });
                failed = false;
            });
            match result {
                Ok(()) => {
                    debug::set_tap_state(debug::TapState::NotStarted); // DEBUG-REMOVE
                    log_transition("macOS 按键监听已停止，将重试");
                }
                Err(error) if !failed => {
                    debug::set_tap_state(debug::TapState::Failed); // DEBUG-REMOVE
                    log_transition(&format!("macOS 按键监听创建失败，将重试：{error}"));
                    failed = true;
                }
                Err(_) => {}
            }
            thread::sleep(RETRY_INTERVAL);
        }
    }

    fn run_tap(sender: KeySender, on_started: impl FnOnce()) -> Result<(), &'static str> {
        // 系统借用 refcon，每次尝试都在端口失效后释放它。
        let context = Box::into_raw(Box::new(TapContext {
            sender,
            port: Cell::new(ptr::null_mut()),
        }));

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
                return Err("CGEventTapCreate 返回空指针");
            }

            let source = CFMachPortCreateRunLoopSource(ptr::null(), port, 0);
            if source.is_null() {
                CFMachPortInvalidate(port);
                CFRelease(port);
                drop(Box::from_raw(context));
                return Err("CFMachPortCreateRunLoopSource 返回空指针");
            }

            (*context).port.set(port);
            CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
            CGEventTapEnable(port, true);
            let enabled = CGEventTapIsEnabled(port);
            if enabled {
                on_started();
                CFRunLoopRun();
            }

            CFMachPortInvalidate(port);
            CFRelease(source);
            CFRelease(port);
            drop(Box::from_raw(context));
            enabled.then_some(()).ok_or("CGEventTap 无法启用")
        }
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
                KEY_DOWN => context.sender.record(),
                TAP_DISABLED_BY_TIMEOUT | TAP_DISABLED_BY_USER_INPUT => {
                    let port = context.port.get();
                    CGEventTapEnable(port, true);
                    if !CGEventTapIsEnabled(port) {
                        // 重新启用失败时退出当前循环，由监听线程重新创建 tap。
                        CFRunLoopStop(CFRunLoopGetCurrent());
                    }
                }
                _ => {}
            }
        }
        event
    }
}

#[cfg(not(target_os = "macos"))]
fn listen(send_key: KeySender, _log_dir: Option<&Path>) -> Result<(), String> {
    // rdev 可能在监听结束后仍保留回调，发送端随监听线程退出而释放。
    let send_key = Arc::new(send_key);
    let signal = Arc::downgrade(&send_key);
    debug::set_tap_state(debug::TapState::Running); // DEBUG-REMOVE
    let result = rdev::listen(move |event| {
        if matches!(event.event_type, rdev::EventType::KeyPress(_)) {
            if let Some(sender) = signal.upgrade() {
                sender.record();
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

    let (wake, receive_key) = mpsc::sync_channel(1);
    let pending = Arc::new(AtomicU32::new(0));
    let send_key = KeySender {
        pending: Arc::clone(&pending),
        wake,
    };
    let pump_app = app.clone();
    let pump_log = log_dir.clone();
    if let Err(error) = thread::Builder::new()
        .name("nessie-key-pump".into())
        .spawn(move || {
            let mut emit_failed = false;
            let mut next_key_sample = 1; // DEBUG-REMOVE
            while receive_key.recv().is_ok() {
                thread::sleep(EMIT_INTERVAL);
                // 取出本批增量，之后到达的第一个按键会唤醒下一批。
                let count = pending.swap(0, Ordering::Acquire);
                debug::record_keys(count); // DEBUG-REMOVE
                debug::log_key_samples(pump_log.as_deref(), &mut next_key_sample); // DEBUG-REMOVE
                match pump_app.emit("nessie:key", KeyBatch { count }) {
                    Ok(()) => emit_failed = false,
                    Err(error) if !emit_failed => {
                        write_log(pump_log.as_deref(), &format!("发送按键事件失败：{error}"));
                        emit_failed = true;
                    }
                    Err(_) => {}
                }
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
                Ok(Ok(())) => {
                    debug::set_tap_state(debug::TapState::NotStarted); // DEBUG-REMOVE
                    write_log(listener_log.as_deref(), "全局按键监听已结束");
                }
                Ok(Err(error)) => {
                    debug::set_tap_state(debug::TapState::Failed); // DEBUG-REMOVE
                    write_log(
                        listener_log.as_deref(),
                        &format!("全局按键监听失败：{error}"),
                    );
                }
                Err(panic) => {
                    debug::set_tap_state(debug::TapState::NotStarted); // DEBUG-REMOVE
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
        write_log(
            log_dir.as_deref(),
            &format!("启动全局按键监听线程失败：{error}"),
        );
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
