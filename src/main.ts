import { listen } from "@tauri-apps/api/event";
import working from "./assets/working.webp";
import type { Item } from "./data/items";
import { BASE_HEIGHT, BASE_WIDTH, movementBounds, WINDOW_SIZE, type Point } from "./pet/geometry";
import { Gesture } from "./pet/gesture";
import { Pet } from "./pet/machine";
import { createPlatform, isTauri } from "./platform";
import { Animator } from "./render/animator";
import { createHitTest } from "./render/hit-test";
import { nessieSprite } from "./render/sprite";
import { affectionLevel, CLOSE_AFFECTION } from "./systems/affection";
import { collectItem, drawItem } from "./systems/collection";
import { fileAffection, type FileFood } from "./systems/feeding";
import { FocusTimer } from "./systems/focus";
import { dailyLaunch, dayPeriod, NightRoutine } from "./systems/routine";
import { playSqueak, type SqueakKind } from "./systems/squeak";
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
  const hitTest = await createHitTest(sprite);
  const settings = loadSettings();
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
  let sizing = false;
  let resizePending = false;
  let lastPosition: Point | undefined;
  let lastSaved = 0;
  let savedKeys = settings.keys;
  let lastKeysSaved = performance.now();
  let geometryChanged = () => {};

  const platform = await createPlatform(stage, petWindow, reopen, capturesPointer, overPet, () => geometryChanged());
  let scale = await platform.setScale(settings.scale);
  applyTopmost();
  let appliedScale = settings.scale;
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
  requestAnimationFrame(frame);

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
    // 桌面 WebView 启动时只注册一次，重建原生 tap 时继续使用这个订阅。
    const keyListener = listen("nessie:key", () => onKey(performance.now()));
    void keyListener.catch((error) => {
      console.error("Nessie 无法订阅 nessie:key", error);
    });
    observeKeyListener(keyListener); // DEBUG-REMOVE
  } else {
    window.addEventListener("keydown", () => onKey(performance.now()));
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
    if (settings.sound) void playSqueak(kind);
  }

  function onKey(now: number): void {
    if (closed || !typing.hit(now)) return;
    if (settings.keys < Number.MAX_SAFE_INTEGER) settings.keys++;
    if (pet.seated && !menu.visible) pet.touch(now);
    menu.refreshAbout(settings.affection, settings.keys);
  }

  function frame(now: number): void {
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
    if (available && pet.seated) {
      if (focusGift) {
        if (!loot.visible) {
          showTreasure(focusGift, now, true);
          focusGift = undefined;
        }
      } else if (!startMeal(now) && night.ready(now, date) && pet.scheduleNightSleep(now)) {
        night.reset();
      }
    }

    stage.classList.toggle("typing", typingRecent && pet.seated);
    render(now, dt, period === "night");
    if (now - lastSaved >= 800) remember();
    if (settings.keys !== savedKeys && now - lastKeysSaved >= KEY_SAVE_INTERVAL) persistSettings();
    requestAnimationFrame(frame);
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
    settings.affection += points;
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

  function render(now: number, dt: number, nightTime: boolean): void {
    const depth = pet.submersion(now);
    const height = BASE_HEIGHT * scale;
    // 潜水位移沿用精灵高度，桌面窗口上缘仍留在屏内，网页视图可以播完动画。
    const offset = depth * Math.max(0, height - (platform.isTauri ? 2 : 0));
    const position = { x: pet.position.x, y: pet.position.y + (platform.canMove ? offset : 0) };
    if (platform.isTauri && platform.canMove) {
      petWindow.style.clipPath = depth > 0 ? `inset(0 0 ${offset}px 0)` : "";
    }
    if (position.x !== lastPosition?.x || position.y !== lastPosition.y) {
      platform.setPosition(position);
      lastPosition = position;
    }
    petWindow.classList.toggle("submerged", depth === 1);
    animator.draw(pet, now, dt, settings.affection, nightTime, platform.canMove ? 0 : depth * BASE_HEIGHT);
    sprite.classList.toggle("dragging", pet.state === "dragged");
  }

  function persistSettings(force = false): void {
    const now = performance.now();
    if (settings.keys !== savedKeys && (force || now - lastKeysSaved >= KEY_SAVE_INTERVAL)) {
      savedKeys = settings.keys;
      lastKeysSaved = now;
    }
    // Position and menu changes can save independently of the counter.
    saveSettings({ ...settings, keys: savedKeys });
  }

  function remember(force = false): void {
    lastSaved = performance.now();
    const canRememberPosition = platform.canMove && pet.state !== "dragged" && pet.state !== "falling"
      && pet.state !== "dive" && pet.state !== "surface";
    const moved = canRememberPosition
      && (settings.position?.x !== pet.position.x || settings.position.y !== pet.position.y);
    if (moved) settings.position = { ...pet.position };
    if (moved || force) persistSettings(force);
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
        scale = await platform.setScale(requested);
        appliedScale = requested;
        const anchor = platform.isTauri ? await platform.getPosition() : null;
        pet.resize(boundsFor(scale), anchor?.x);
        lastPosition = undefined;
        remember();
      }
    } catch (error) {
      settings.scale = appliedScale;
      persistSettings();
      console.warn("Nessie could not resize", error);
    } finally {
      sizing = false;
    }
  }

  function openMenu(x: number, y: number): void {
    if (pet.state === "dive" || pet.state === "surface") return;
    pet.touch(performance.now());
    menu.open(x, y, settings, pet.state === "sleep", focus.active, pet.seated);
  }

  function applyTopmost(): void {
    void platform.setAlwaysOnTop(settings.topmost).catch((error) => {
      console.warn("Nessie 无法设置窗口置顶", error);
    });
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
        persistSettings();
        break;
      case "typing":
        settings.typing = !settings.typing;
        typing.setEnabled(settings.typing);
        persistSettings();
        break;
      case "topmost":
        settings.topmost = !settings.topmost;
        persistSettings();
        applyTopmost();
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
        remember(true);
        closed = true;
        void platform.close().catch((error) => {
          console.warn("Nessie could not close", error);
          closed = false;
          requestAnimationFrame(frame);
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
