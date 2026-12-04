# Nessie 桌宠

Nessie 是一只住在桌面上的绿色毛绒小水怪。她会沿工作区底边闲逛，停下来张望，受到逗弄时会发出橡胶捏捏玩具般的啾啾声。桌宠支持 Windows、macOS 和 Ubuntu，使用 Tauri 2、TypeScript 与 Vite。

**在线试玩（Web 演示）**：https://takko9ei.github.io/nessie-pet/ — 浏览器打开即可玩，玩法与桌面版一致（位置与收藏保存在浏览器本地）。

## 角色与动画

Nessie 是《Apex 英雄》（Apex Legends）里的经典毛绒水怪——那只藏在地图各处、被玩家们找了无数遍的绿色小水怪：长脖子、奶油色肚皮、脖子边一枚小小的金色拉链。本项目的形象就是她，渲染上使用位图精灵：睁眼与闭眼两帧对齐到同一张 829×1000 画布。呼吸、走路和落地回弹由整张精灵图的变换驱动，眨眼和入睡切换图片，爱心、星星、碎屑等由覆盖层绘制。桌面窗口和网页版宠物舞台默认都是 344×398，宽 240 的精灵贴底居中，战利品浮在宠物上方。

## v0.6 怎么玩

- **打捞和收藏**。双击 Nessie 或右键选「潜水打捞」。她会潜下去，消失 2.5–5 秒，再从工作区底边浮出，亮出战利品的图片、名称和稀有度。她闲下来时也会自己潜水。收藏柜收录 16 件 Apex Legends 收藏品，挂件、传家宝、通用传家宝的抽取比例分别为 60%、35%、5%。捞到同款会多记一件并加 3 点好感度。点击已获得的物品可查看详情和首次获得日期。
- **投喂**。把文件拖到桌面版的 Nessie 身上，或拖进 Web 舞台。她会啾啾两声，再嚼几口。100 MB（100,000,000 字节）以内的文件加 2 点好感度，更大的文件加 1 点。右键选「投喂零食」可直接喂她，加 1 点好感度。
- **专注陪伴**。右键选「开始专注 25 分钟」，她会安静坐在原地。拖动或投喂时计时继续，完成后她会跳起来庆祝，送你一件收藏品。右键选「结束专注」可提前停止。
- **打字陪伴**。你打字时，她会戴上耳机，停下来和你一起敲键盘。停打 1 秒后恢复平时的动画。累计按键次数在右键菜单的「关于」中查看。
- **作息**。每天第一次启动若在 6:00 至 10:00 之间（不含 10:00），她会闪一次星光。23:00 后她更容易犯困，23:30 至次日 6:00 若在两分钟内连续互动三次，她会自己先睡。180 秒没有互动，她也会打盹。点一下叫醒她时，她会轻轻啾一声。
- **摸头和好感度**。按住 Nessie 的头轻轻来回晃，她会冒爱心、啾一声，好感度每 300 毫秒最多加 1。等级为初识（0）、熟络（20）、亲近（60）、湖底挚友（150），在「关于」和「收藏柜」中查看。升级时会闪光并下爱心雨，到达亲近后她偶尔会伸懒腰。
- **拖动和设置**。拖动她的身体再松手，甩得快会飞出去，落差大时会晕 1.2 秒。单击她会啾一声。右键菜单可开关声音和散步，或调整大小（0.7×、1.0×、1.4×、1.8×）。设置、好感度、收藏和上次稳定的位置会保存在本地。

## 在浏览器试玩

需要 Node.js 24 和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 `http://localhost:1420/`。浏览器用渐变舞台模拟工作区，支持全部桌宠互动。右键菜单中的「退出」会收起 Nessie，点击「再叫 Nessie」可重新打开。

`npm run build` 生成 `dist/`。它使用相对资源路径，可用任意静态 HTTP 服务预览，也可部署到 GitHub Pages 的项目子路径。

## 从源码构建桌宠

除了 Node.js 24 和 npm，还需通过 [rustup](https://rustup.rs/) 安装稳定版 Rust 工具链。系统依赖见 [Tauri 2 前置要求](https://v2.tauri.app/start/prerequisites/)。

### Windows

安装 Visual Studio Build Tools，选择「使用 C++ 的桌面开发」工作负载。使用 MSVC Rust 工具链，并确保系统有 Microsoft Edge WebView2 Runtime。构建 MSI 如提示缺少 VBScript，请按 Windows 版本启用该系统组件。[Tauri Windows 安装包文档](https://v2.tauri.app/distribute/windows-installer/)

### macOS

安装 Xcode Command Line Tools。

```sh
xcode-select --install
```

默认打包当前架构。需要指定 Apple Silicon 或 Intel 时，用 `rustup target add aarch64-apple-darwin x86_64-apple-darwin` 安装目标，再给下方构建命令加上 `--target aarch64-apple-darwin` 或 `--target x86_64-apple-darwin`。

### Ubuntu 22.04 及以上

```sh
sudo apt update
sudo apt install build-essential curl wget file libssl-dev libxdo-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libxi-dev libxtst-dev patchelf
```

需要在 Ubuntu 22.04 上通过 FUSE 运行 AppImage 时，可另外安装 `libfuse2`。Linux 发布包以 Ubuntu 22.04 为构建基准。[Tauri AppImage 文档](https://v2.tauri.app/distribute/appimage/)

### 启动与打包

```sh
npm ci
npm run tauri -- dev
npm run tauri -- build
```

开发与打包分别运行。安装包位于 `src-tauri/target/` 下对应目标的 `release/bundle/`。

## 平台差异

- **Windows** 提供 NSIS 和 MSI 安装包。
- **macOS** 提供 Apple Silicon 与 Intel 的 DMG，透明窗口启用了 Tauri 的 `macOSPrivateApi`。未签名的版本首次打开时，可在 Finder 中右键点「打开」。如果系统仍拦截，先尝试打开一次，再到「系统设置 → 隐私与安全性」选「仍要打开」。[Apple 打开未签名应用说明](https://support.apple.com/zh-cn/102445)
- **Ubuntu** 提供 deb 和 AppImage。deb 声明运行依赖，使用 `sudo apt install ./文件名.deb` 可一并安装。运行 AppImage 的系统需要预装 `libwebkit2gtk-4.1-0` 等运行库。
- **Linux X11 / Wayland**。X11 支持闲逛、拖动、投掷和潜水带来的窗口位移。原生 Wayland 会将这些动作降级为原地表现，潜水仍能带回收藏品。点击穿透依赖系统提供全局鼠标坐标，缺少该能力时，透明小窗范围会接收鼠标事件。
- **键盘计数**。在 macOS「系统设置 → 隐私与安全性 → 输入监控」中允许 Nessie 监听全局按键。监听未启动时，Nessie 每 5 秒重试一次。Linux 全局监听依赖 X11，原生 Wayland 会话中停用。网页版仅在页面聚焦时计数。

## 隐私

桌面应用运行时无需联网，没有遥测或账号。投喂只取文件名、大小和扩展名，**绝不读取文件内容、移动、删除或上传文件**。WebView 或浏览器的 `localStorage` 保存桌宠设置、收藏和累计按键次数，投喂文件的元数据不会保存。键盘计数只累加次数，无按键内容记录或上报。

## 测试与发布

```sh
npm ci && npm run build && npm test
```

推送和 PR 会在 Ubuntu 上运行类型检查、测试和 Web 构建。推送 `v*` 标签会触发 Windows、两种 macOS 架构及 Ubuntu 打包，并上传安装包到草稿 Release。

角色与平台规格见 [设计文档](docs/DESIGN.md)，实现记录见 [DEVLOG](docs/DEVLOG.md)。项目使用 [MIT 许可证](LICENSE)。
