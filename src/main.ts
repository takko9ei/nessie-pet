import { listen } from "@tauri-apps/api/event";
import working from "./assets/working.webp";
import type { Item } from "./data/items";
import { BASE_HEIGHT, BASE_WIDTH, movementBounds, WINDOW_SIZE, type Point } from "./pet/geometry";
import { Gesture } from "./pet/gesture";
import { Pet } from "./pet/machine";
import { createPlatform, isTauri } from "./platform";
import { ipcRetryDelay } from "./platform/ipc-retry";
import { Animator } from "./render/animator";
import { createHitTest } from "./render/hit-test";
import { nessieSprite } from "./render/sprite";
import { affectionLevel, CLOSE_AFFECTION } from "./systems/affection";
import { collectItem, drawItem } from "./systems/collection";
import { fileAffection, type FileFood } from "./systems/feeding";
import { FocusTimer } from "./systems/focus";
import { dailyLaunch, dayPeriod, NightRoutine } from "./systems/routine";
import { playSqueak, setSqueakEnabled, type SqueakKind } from "./systems/squeak";
import { loadSettings, saveSettings } from "./systems/storage";
import { TypingTracker } from "./systems/typing";
import { observeKeyListener, refreshKeyhookDebug } from "./ui/keyhook-debug"; // DEBUG-REMOVE
import { LootPop } from "./ui/loot";
import { Menu, type Action } from "./ui/menu";
import "./style.css";

interface Treasure {
  item: Item;
  duplicate: boolean;
  levelUp: boolean;
}

const KEY_SAVE_INTERVAL = 2_000;
const POSITION_CHECK_INTERVAL = 800;
const SAVE_RETRY_INTERVAL = 800;

document.documentElement.dataset.mode = isTauri ? "tauri" : "web";

async function start(): Promise<void> {
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const petWindow = document.querySelector<HTMLElement>("#pet-window")!;
  const content = document.querySelector<HTMLElement>("#pet-content")!;
  const reopen = document.querySelector<HTMLButtonElement>("#reopen")!;
  const sprite = document.querySelector<HTMLElement>("#sprite")!;
  petWindow.style.setProperty("--base-width", `${BASE_WIDTH}px`);
  petWindow.style.setProperty("--base-height", `${BASE_HEIGHT}px`);
  petWindow.style.setProperty("--window-width", `${WINDOW_SIZE.width}px`);
  petWindow.style.setProperty("--window-height", `${WINDOW_SIZE.height}px`);
  stage.addEventListener("mousedown", (event) => event.preventDefault());
  const workingImage = new Image();
  workingImage.src = working;
  void workingImage.decode().catch((error) => console.warn("Nessie 打字动画预热解码失败", error));
  sprite.innerHTML = nessieSprite;
  const workingLayer = sprite.querySelector<HTMLImageElement>("#working")!;
  const hitTest = await createHitTest(sprite);
  let settingsDirty = false;
  const settings = loadSettings(() => { settingsDirty = true; });
  setSqueakEnabled(settings.sound);
  const typing = new TypingTracker(settings.typing);
  const animator = new Animator(sprite);
  const focus = new FocusTimer();
  const night = new NightRoutine();
  const loot = new LootPop(document.querySelector("#loot")!, settings.collection);
  const meals: (FileFood | null)[] = [];
  let focusGift: Treasure | undefined;
  let nextMealAt = 0;
  let lastPress = -Infinity;
  let gesture: Gesture | undefined;
  let closed = false;
  let frameId: number | undefined;
  let sizing = false;
  let resizePending = false;
  let changingTopmost = false;
  let lastWebPosition: Point | undefined;
  let pendingPosition: Point | undefined;
  let lastPositionCheck = 0;
  let retrySaveAt = -Infinity;
  let savedKeys = settings.keys;
  let lastKeysSaved = performance.now();
  let geometryChanged = () => { resizePending = true; };

  const platform = await createPlatform(stage, petWindow, reopen, capturesPointer, overPet, () => geometryChanged());
  let scale = 1;
  let appliedPreference = settings.scale;
  try {
    scale = await platform.setScale(settings.scale);
  } catch (error) {
    console.warn("Nessie 无法设置启动缩放，沿用默认窗口尺寸", error);
  }
  const initialBounds = boundsFor(scale);
  const initialPosition = settings.position ?? {
    x: initialBounds.left + (initialBounds.right - initialBounds.left) * 0.6,
    y: initialBounds.ground,
  };
  const pet = new Pet(initialPosition, initialBounds, performance.now());
  const menu = new Menu(
    document.querySelector("#context-menu")!,
    document.querySelector("#about")!,
    document.querySelector("#collection")!,
    sprite,
    platform.isTauri,
    onAction,
  );
  geometryChanged = () => { void resize(); };
  document.querySelector("#about-version")!.textContent = `v${__APP_VERSION__}`;
  document.querySelector("#repo-link")!.addEventListener("click", (event) => {
    event.preventDefault();
    platform.openRepo();
  });
  let previousTime = performance.now();
  const launch = dailyLaunch(new Date(), settings.lastLaunch);
  if (launch.day !== settings.lastLaunch) {
    settings.lastLaunch = launch.day;
    persistSettings();
  }
  if (launch.greet) animator.sparkle(previousTime);
  void applyTopmost(settings.topmost, true);
  if (resizePending) geometryChanged();
  queueFrame();

  platform.onFileDrop((files) => {
    if (closed || !files.length) return;
    const now = performance.now();
    recordInteraction(now);
    for (const file of files) meals.push(file);
    if (!menu.visible && !sizing && !gesture && !focusGift) startMeal(now);
  });
  reopen.addEventListener("click", () => location.reload());
  window.addEventListener("resize", () => { if (!platform.isTauri) void resize(); });
  window.addEventListener("pagehide", () => remember(true));
  if (platform.isTauri) {
    document.addEventListener("contextmenu", (event) => event.preventDefault());
    subscribeToKeys();
  } else {
    window.addEventListener("keydown", () => onKey(performance.now(), 1));
  }

  sprite.addEventListener("contextmenu", (event) => {
    if (!overPet(event.clientX, event.clientY)) return;
    event.preventDefault();
    if (gesture || sizing) return;
    const rect = content.getBoundingClientRect();
    const actual = rect.width / content.offsetWidth;
    openMenu((event.clientX - rect.left) / actual, (event.clientY - rect.top) / actual);
  });

  sprite.addEventListener("keydown", (event) => {
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      event.preventDefault();
      openMenu(sprite.offsetLeft + BASE_WIDTH * 0.5, sprite.offsetTop + BASE_HEIGHT * 0.44);
    }
    if ((event.key === "Enter" || event.key === " ") && !sizing && !gesture) {
      event.preventDefault();
      if (pet.state === "sleep" || focus.active) clickPet(performance.now());
      else onAction("pet");
    }
  });

  sprite.addEventListener("dblclick", (event) => {
    if (!sizing && overPet(event.clientX, event.clientY)) {
      pet.dive(performance.now());
    }
  });

  sprite.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || gesture || sizing) return;
    const hit = hitTest(event.clientX, event.clientY);
    if (!hit || pet.state === "dive" || pet.state === "surface") return;
    event.preventDefault();
    const now = performance.now();
    pet.touch(now);
    // 拖拽只累加屏幕坐标的位移，精灵在窗口内的留白无需再次扣除。
    gesture = new Gesture(event.pointerId, sample(event, now), { ...pet.position }, hit === "head");
    sprite.setPointerCapture(event.pointerId);
  });
  sprite.addEventListener("pointermove", (event) => {
    if (gesture?.pointerId !== event.pointerId) {
      sprite.dataset.hit = hitTest(event.clientX, event.clientY) ?? "";
      return;
    }
    const now = performance.now();
    pet.touch(now);
    const change = gesture.move(sample(event, now));
    if (change.drag && !gesture.dragging) {
      gesture.dragging = pet.grab(now);
      if (gesture.dragging) squeak("grab");
    }
    if (change.drag && gesture.dragging) pet.dragTo(change.drag);
    if (change.pet && pet.pet(now)) applyPetEffects(now, new Date());
  });
  sprite.addEventListener("pointerleave", () => { delete sprite.dataset.hit; });
  sprite.addEventListener("pointerup", (event) => finishGesture(event, true));
  sprite.addEventListener("pointercancel", (event) => finishGesture(event, false));
  sprite.addEventListener("lostpointercapture", (event) => finishGesture(event, false));

  function finishGesture(event: PointerEvent, launch: boolean): void {
    if (gesture?.pointerId !== event.pointerId) return;
    const now = performance.now();
    const end = sample(event, now);
    if (gesture.dragging) {
      pet.release(launch ? gesture.velocity(end) : { x: 0, y: 0 }, now);
      if (launch) recordInteraction(now);
    } else if (launch && gesture.isClick(end)) {
      clickPet(now);
    } else if (launch) {
      recordInteraction(now);
    }
    gesture = undefined;
  }

  function clickPet(now: number): void {
    if (pet.state === "dive" || pet.state === "surface") return;
    if (pet.wake(now)) {
      night.reset();
      applyPetEffects(now, new Date());
    } else {
      recordInteraction(now);
      lastPress = now;
      squeak("press");
    }
  }

  function recordInteraction(now: number): void {
    pet.touch(now);
    if (pet.state !== "sleep") night.interact(now, new Date());
  }

  function squeak(kind: SqueakKind): void {
    void playSqueak(kind);
  }

  function onKey(now: number, count: number): void {
    if (closed) return;
    settings.keys = Math.min(Number.MAX_SAFE_INTEGER, settings.keys + count);
    if (typing.hit(now) && pet.seated && !menu.visible) pet.touch(now);
    menu.refreshAbout(settings.affection, settings.keys);
  }

  function subscribeToKeys(failures = 0): void {
    let active = true;
    // 原生事件不会重发。只重试失败的 IPC 订阅，并屏蔽旧回调，避免同一次按键重复计数。
    const registration = listen<{ count: number } | null | undefined>("nessie:key", ({ payload }) => {
      if (!active) return;
      // 旧原生端每次发送一个空事件，对应一次按键。
      const count = payload == null ? 1 : payload.count;
      if (Number.isInteger(count) && count > 0 && count <= 0xffff_ffff) onKey(performance.now(), count);
    });
    void registration.catch((error) => {
      active = false;
      console.warn("Nessie 无法订阅 nessie:key", error);
      setTimeout(() => subscribeToKeys(failures + 1), ipcRetryDelay(failures));
    });
    observeKeyListener(registration); // DEBUG-REMOVE
  }

  function queueFrame(): void {
    if (!closed && frameId === undefined) frameId = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    frameId = undefined;
    if (closed) return;
    const dt = Math.min(Math.max(0, now - previousTime) / 1000, 0.048);
    previousTime = now;
    const date = new Date();
    const period = dayPeriod(date);
    const available = !menu.visible && !sizing && !gesture;
    if (focus.update(date.getTime()) === "done") {
      pet.setFocus(false, now);
      focusGift = findTreasure(date);
      menu.syncFocus(false, pet.state === "sleep");
    }

    const typingRecent = typing.active(now) && !menu.visible;
    if (!menu.visible && !sizing && (!gesture || gesture.dragging)) {
      const typingActive = typingRecent && pet.seated;
      const roaming = settings.roaming && platform.canMove && !typingActive;
      pet.update(now, dt, roaming, settings.affection >= CLOSE_AFFECTION, typingActive);
    }
    applyPetEffects(now, date);
    if (available) {
      if (focusGift) {
        // 睡着时照常展示专注奖励卡，无需唤醒宠物。
        if (!loot.visible && (pet.seated || pet.state === "sleep")) {
          showTreasure(focusGift, now, true);
          focusGift = undefined;
        }
      } else if (pet.seated && !startMeal(now) && night.ready(now, date) && pet.scheduleNightSleep(now)) {
        night.reset();
      }
    }

    const typingVisible = typingRecent && pet.seated;
    stage.classList.toggle("typing", typingVisible);
    workingLayer.toggleAttribute("hidden", !typingVisible);
    render(now, dt, period === "night", typingVisible);
    if (now - lastPositionCheck >= POSITION_CHECK_INTERVAL) remember();
    const keysDue = settings.keys !== savedKeys && now - lastKeysSaved >= KEY_SAVE_INTERVAL;
    if (now >= retrySaveAt && (settingsDirty || pendingPosition || keysDue)) persistSettings();
    queueFrame();
  }

  function startMeal(now: number): boolean {
    if (!meals.length || now < nextMealAt || !pet.eat(now)) return false;
    const file = meals.shift();
    if (gainAffection(file ? fileAffection(file) : 1)) animateLevelUp(now);
    squeak("happy");
    return true;
  }

  function gainAffection(points: number): boolean {
    const before = affectionLevel(settings.affection);
    settings.affection = Math.min(Number.MAX_SAFE_INTEGER, settings.affection + points);
    persistSettings();
    if (menu.collection.visible) menu.collection.refresh(settings);
    menu.refreshAbout(settings.affection, settings.keys);
    return affectionLevel(settings.affection) !== before;
  }

  function animateLevelUp(now: number): void {
    animator.flash(now);
    for (let i = 0; i < 8; i++) animator.heart(now - i * 28, pet.facing);
  }

  function findTreasure(date: Date): Treasure {
    const item = drawItem();
    const { duplicate, affection } = collectItem(settings.collection, item, date);
    return { item, duplicate, levelUp: gainAffection(affection) };
  }

  function showTreasure(treasure: Treasure, now: number, focusDone = false): void {
    const { item, duplicate, levelUp } = treasure;
    if (item.rarity !== "charm") animator.sparkle(now, item.rarity === "mythic");
    if (levelUp) animateLevelUp(now);
    else if (item.rarity === "mythic") animator.flash(now);
    if (focusDone) animator.celebrate(now);
    loot.show(item, duplicate);
    if (!focusDone) squeak("pop");
    if (focusDone || levelUp) squeak("happy");
    nextMealAt = now + 1_200;
  }

  function applyPetEffects(now: number, date: Date): void {
    for (const effect of pet.takeEffects()) {
      switch (effect.type) {
        case "impact":
          animator.impact(effect.strength);
          squeak("land");
          break;
        case "pet": {
          animator.heart(now, pet.facing);
          if (now - lastPress >= 180) {
            lastPress = now;
            squeak("press");
          }
          if (gainAffection(1)) {
            animateLevelUp(now);
            squeak("happy");
          }
          break;
        }
        case "dive-return":
          showTreasure(findTreasure(date), now);
          break;
        case "wake":
          squeak("sleepy");
          break;
      }
    }
  }

  function render(now: number, dt: number, nightTime: boolean, typingVisible: boolean): void {
    const depth = pet.submersion(now);
    const height = BASE_HEIGHT * scale;
    // 潜水位移沿用精灵高度，桌面窗口上缘仍留在屏内，网页视图可以播完动画。
    const offset = depth * Math.max(0, height - (platform.isTauri ? 2 : 0));
    const position = { x: pet.position.x, y: pet.position.y + (platform.canMove ? offset : 0) };
    if (platform.isTauri && platform.canMove) {
      petWindow.style.clipPath = depth > 0 ? `inset(0 0 ${offset}px 0)` : "";
    }
    if (platform.isTauri) {
      // 桌面平台在后续帧补试仍未应用的位置，网页位移则同步完成。
      if (!sizing) platform.setPosition(position);
    } else if (position.x !== lastWebPosition?.x || position.y !== lastWebPosition.y) {
      platform.setPosition(position);
      lastWebPosition = position;
    }
    petWindow.classList.toggle("submerged", depth === 1);
    animator.draw(pet, now, dt, settings.affection, nightTime, platform.canMove ? 0 : depth * BASE_HEIGHT, typingVisible);
    sprite.classList.toggle("dragging", pet.state === "dragged");
  }

  function persistSettings(force = false): void {
    const now = performance.now();
    const keys = force || now - lastKeysSaved >= KEY_SAVE_INTERVAL ? settings.keys : savedKeys;
    const position = pendingPosition ?? settings.position;
    // Position and menu changes can save independently of the counter.
    if (!saveSettings({ ...settings, keys, position })) {
      settingsDirty = true;
      retrySaveAt = now + SAVE_RETRY_INTERVAL;
      return;
    }
    if (keys !== savedKeys) {
      savedKeys = keys;
      lastKeysSaved = now;
    }
    settings.position = position;
    pendingPosition = undefined;
    settingsDirty = false;
    retrySaveAt = -Infinity;
  }

  function remember(force = false): void {
    const now = performance.now();
    lastPositionCheck = now;
    const canRememberPosition = platform.canMove && pet.state !== "dragged" && pet.state !== "falling"
      && pet.state !== "dive" && pet.state !== "surface";
    const position = pendingPosition ?? settings.position;
    const moved = canRememberPosition
      && (position?.x !== pet.position.x || position.y !== pet.position.y);
    if (moved) pendingPosition = { ...pet.position };
    if (force || (moved && now >= retrySaveAt)) persistSettings(force);
  }

  function capturesPointer(x: number, y: number): boolean {
    return Boolean(gesture || document.elementFromPoint(x, y)?.closest("[data-pet-ui]") || overPet(x, y));
  }

  function overPet(x: number, y: number): boolean {
    return hitTest(x, y) !== null;
  }

  function boundsFor(actualScale: number) {
    const bounds = movementBounds(platform.getWorkArea(), actualScale, WINDOW_SIZE);
    if (platform.canMove) return bounds;
    return { left: bounds.left, right: bounds.left, top: bounds.ground, ground: bounds.ground };
  }

  async function resize(): Promise<void> {
    resizePending = true;
    if (sizing || closed) return;
    sizing = true;
    try {
      while (resizePending && !closed) {
        resizePending = false;
        const requested = settings.scale;
        try {
          scale = await platform.setScale(requested);
          appliedPreference = requested;
        } catch (error) {
          if (settings.scale === requested && requested !== appliedPreference) {
            settings.scale = appliedPreference;
            persistSettings();
          }
          console.warn("Nessie could not resize", error);
        }
        const anchor = platform.isTauri ? await platform.getPosition() : null;
        pet.resize(boundsFor(scale), anchor?.x);
        if (platform.isTauri) menu.syncScale(settings.scale, scale);
        lastWebPosition = undefined;
        remember();
      }
    } finally {
      sizing = false;
    }
  }

  function openMenu(x: number, y: number): void {
    if (pet.state === "dive" || pet.state === "surface") return;
    pet.touch(performance.now());
    menu.open(x, y, settings, {
      sleeping: pet.state === "sleep", eating: pet.state === "eat", focusing: focus.active, seated: pet.seated,
    }, platform.isTauri ? scale : undefined);
  }

  async function applyTopmost(requested: boolean, startup = false): Promise<void> {
    if (!platform.isTauri || changingTopmost) return;
    changingTopmost = true;
    menu.syncTopmost(settings.topmost, changingTopmost);
    let confirmed = settings.topmost;
    try {
      await platform.setAlwaysOnTop(requested);
      confirmed = requested;
    } catch (error) {
      console.warn("Nessie 无法设置窗口置顶", error);
      if (startup) {
        // 读取失败时沿用原生窗口配置中的启动值。
        confirmed = await platform.getAlwaysOnTop().catch(() => true);
      }
    }
    if (confirmed !== settings.topmost) {
      settings.topmost = confirmed;
      persistSettings();
    }
    changingTopmost = false;
    menu.syncTopmost(settings.topmost, changingTopmost);
  }

  function onAction(action: Action): void {
    const now = performance.now();
    recordInteraction(now);
    if (typeof action === "object") {
      settings.scale = action.scale;
      persistSettings();
      void resize();
      return;
    }
    switch (action) {
      case "pet":
        if (pet.pet(now)) applyPetEffects(now, new Date());
        break;
      case "snack":
        meals.push(null);
        if (!sizing && !gesture && !focusGift) startMeal(now);
        break;
      case "dive":
        pet.dive(now);
        break;
      case "focus":
        if (focus.active) {
          focus.stop();
          pet.setFocus(false, now);
        } else if (pet.state !== "sleep" && focus.start(Date.now())) {
          pet.setFocus(true, now);
        }
        break;
      case "collection":
        menu.collection.open(settings);
        break;
      case "roam":
        settings.roaming = !settings.roaming;
        persistSettings();
        break;
      case "sound":
        settings.sound = !settings.sound;
        setSqueakEnabled(settings.sound);
        persistSettings();
        break;
      case "typing":
        settings.typing = !settings.typing;
        typing.setEnabled(settings.typing);
        persistSettings();
        break;
      case "topmost":
        void applyTopmost(!settings.topmost);
        break;
      case "sleep":
        pet.sleep(now);
        night.reset();
        break;
      case "about":
        menu.showAbout(settings.affection, settings.keys);
        if (platform.isTauri) refreshKeyhookDebug(settings.keys); // DEBUG-REMOVE
        break;
      case "quit":
        if (closed) break;
        remember(true);
        closed = true;
        if (frameId !== undefined) {
          cancelAnimationFrame(frameId);
          frameId = undefined;
        }
        void platform.close().catch((error) => {
          console.warn("Nessie could not close", error);
          closed = false;
          queueFrame();
        });
        break;
    }
  }
}

function sample(event: PointerEvent, time: number) {
  return { x: event.screenX, y: event.screenY, time };
}

void start().catch((error) => {
  console.error("Nessie could not start", error);
  document.querySelector<HTMLElement>("#startup-error")!.hidden = false;
});
