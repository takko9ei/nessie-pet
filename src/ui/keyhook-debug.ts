// DEBUG-REMOVE：临时按键诊断面板和前端订阅状态。
import { invoke } from "@tauri-apps/api/core";

interface KeyhookStatus {
  tapState: 0 | 1 | 2;
  keysSeen: number;
  lastKeyAtMs: number | null;
  axTrusted: boolean | null;
}

const tapStateLabels = ["未启动", "运行中", "创建失败"];
let latestRequest = 0;

export function observeKeyListener(registration: Promise<unknown>): void {
  const label = document.querySelector("#keyhook-debug-listener")!;
  void registration.then(
    () => { label.textContent = "已注册"; },
    (error: unknown) => { label.textContent = `注册失败（${String(error)}）`; },
  );
}

export function refreshKeyhookDebug(keys: number): void {
  const panel = document.querySelector<HTMLElement>("#keyhook-debug")!;
  const native = panel.querySelector("#keyhook-debug-native")!;
  panel.querySelector("#keyhook-debug-keys")!.textContent = String(keys);
  native.textContent = "正在读取监听状态…";
  panel.hidden = false;
  const request = ++latestRequest;
  void invoke<KeyhookStatus>("keyhook_status").then(({ tapState, keysSeen, lastKeyAtMs, axTrusted }) => {
    if (request !== latestRequest) return;
    const age = lastKeyAtMs === null ? "暂无" : `${(Math.max(0, Date.now() - lastKeyAtMs) / 1000).toFixed(1)} 秒`;
    const lines = [
      `监听状态 ${tapStateLabels[tapState]}`,
      `原生收到按键数 ${keysSeen}`,
      `最近按键距今 ${age}`,
    ];
    if (axTrusted !== null) lines.push(`辅助功能信任 ${axTrusted ? "已授予" : "未授予"}`);
    native.textContent = lines.join("\n");
  }).catch((error: unknown) => {
    if (request === latestRequest) native.textContent = `读取监听状态失败（${String(error)}）`;
  });
}
