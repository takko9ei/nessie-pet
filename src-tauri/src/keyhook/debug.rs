// DEBUG-REMOVE：临时按键统计、采样日志和查询命令。
use std::path::Path;
use std::sync::atomic::{AtomicU64, AtomicU8, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use super::write_log;

pub(super) enum TapState {
    NotStarted = 0,
    Running = 1,
    Failed = 2,
}

static TAP_STATE: AtomicU8 = AtomicU8::new(TapState::NotStarted as u8);
static KEYS_SEEN: AtomicU64 = AtomicU64::new(0);
static LAST_KEY_AT_MS: AtomicU64 = AtomicU64::new(0);

pub(super) fn set_tap_state(state: TapState) {
    TAP_STATE.store(state as u8, Ordering::Relaxed);
}

pub(super) fn record_key_time() {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    LAST_KEY_AT_MS.store(now.as_millis() as u64, Ordering::Relaxed);
}

pub(super) fn record_keys(count: u32) {
    KEYS_SEEN.fetch_add(u64::from(count), Ordering::Release);
}

pub(super) fn log_key_samples(log_dir: Option<&Path>, next_sample: &mut u64) {
    // 在转发线程补记本批跨过的采样点，回调无需写文件。
    let keys_seen = KEYS_SEEN.load(Ordering::Acquire);
    while *next_sample <= keys_seen {
        write_log(log_dir, &format!("收到原生按键事件 #{}", *next_sample));
        *next_sample = match *next_sample {
            1..=4 => *next_sample + 1,
            5 => 500,
            _ => *next_sample + 500,
        };
    }
}

#[cfg(target_os = "macos")]
#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> u8;
}

fn ax_trust() -> Option<bool> {
    #[cfg(target_os = "macos")]
    // 安全性：系统函数无参数，只查询当前进程的辅助功能信任状态。
    return Some(unsafe { AXIsProcessTrusted() != 0 });
    #[cfg(not(target_os = "macos"))]
    None
}

#[cfg(target_os = "macos")]
pub(super) fn with_ax_trust(message: &str) -> String {
    let trust = if ax_trust() == Some(true) {
        "已授予"
    } else {
        "未授予"
    };
    format!("{message}（辅助功能信任：{trust}）")
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct KeyhookStatus {
    tap_state: u8,
    keys_seen: u64,
    last_key_at_ms: Option<u64>,
    ax_trusted: Option<bool>,
}

#[tauri::command]
pub(crate) fn keyhook_status() -> KeyhookStatus {
    let keys_seen = KEYS_SEEN.load(Ordering::Acquire);
    let last_key_at_ms = LAST_KEY_AT_MS.load(Ordering::Relaxed);
    KeyhookStatus {
        tap_state: TAP_STATE.load(Ordering::Relaxed),
        keys_seen,
        last_key_at_ms: (last_key_at_ms != 0).then_some(last_key_at_ms),
        ax_trusted: ax_trust(),
    }
}
