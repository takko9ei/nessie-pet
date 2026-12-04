import { rarityLabels, type Item } from "./data/items";
import type { LineCategory } from "./data/lines";
import { BASE_HEIGHT, BASE_WIDTH, movementBounds, type Point } from "./pet/geometry";
import { Gesture } from "./pet/gesture";
import { Pet } from "./pet/machine";
import { createPlatform, isTauri } from "./platform";
import { Animator } from "./render/animator";
import { createHitTest } from "./render/hit-test";
import { nessieSprite } from "./render/sprite";
import { affectionLevel, CLOSE_AFFECTION } from "./systems/affection";
import { collectItem, drawItem } from "./systems/collection";
import { Dialogue } from "./systems/dialogue";
import { feedingResult, type FileFood } from "./systems/feeding";
import { FocusTimer } from "./systems/focus";
import { dailyLaunch, dayPeriod, NightRoutine } from "./systems/routine";
import { loadSettings, saveSettings } from "./systems/storage";
import { Bubble } from "./ui/bubble";
import { Menu, type Action } from "./ui/menu";
import "./style.css";

interface Treasure {
  item: Item;
  duplicate: boolean;
  levelUp: string | undefined;
}

document.documentElement.dataset.mode = isTauri ? "tauri" : "web";

async function start(): Promise<void> {
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const petWindow = document.querySelector<HTMLElement>("#pet-window")!;
  const content = document.querySelector<HTMLElement>("#pet-content")!;
  const reopen = document.querySelector<HTMLButtonElement>("#reopen")!;
  const sprite = document.querySelector<HTMLElement>("#sprite")!;
  petWindow.style.setProperty("--base-width", `${BASE_WIDTH}px`);
  petWindow.style.setProperty("--base-height", `${BASE_HEIGHT}px`);
  sprite.innerHTML = nessieSprite;
  const hitTest = await createHitTest(sprite);
  const settings = loadSettings();
  const animator = new Animator(sprite);
  const dialogue = new Dialogue();
  const focus = new FocusTimer();
  const night = new NightRoutine();
  const bubble = new Bubble(document.querySelector("#bubble")!);
  const meals: (FileFood | null)[] = [];
  let focusGift: Treasure | undefined;
  let nextMealAt = 0;
  let gesture: Gesture | undefined;
  let closed = false;
  let sizing = false;
  let resizePending = false;
  let lastPosition: Point | undefined;
  let lastSaved = 0;
  let geometryChanged = () => {};

  const platform = await createPlatform(stage, petWindow, reopen, capturesPointer, overPet, () => geometryChanged());
  let scale = await platform.setScale(settings.scale);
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
    onAction,
  );
  geometryChanged = () => { void resize(); };
  let previousTime = performance.now();
  const launch = dailyLaunch(new Date(), settings.lastLaunch);
  if (launch.day !== settings.lastLaunch) {
    settings.lastLaunch = launch.day;
    saveSettings(settings);
  }
  if (launch.greet) {
    const line = pick("morning");
    bubble.show(line.startsWith("早") ? line : `早安！${line}`);
  }
  requestAnimationFrame(frame);

  platform.onFileDrop((files) => {
    if (closed || !files.length) return;
    recordInteraction(performance.now());
    for (const file of files) meals.push(file);
  });
  reopen.addEventListener("click", () => location.reload());
  window.addEventListener("resize", () => { if (!platform.isTauri) void resize(); });
  window.addEventListener("pagehide", remember);
  if (platform.isTauri) document.addEventListener("contextmenu", (event) => event.preventDefault());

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
      openMenu(BASE_WIDTH * 0.5, BASE_HEIGHT * 0.44);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const now = performance.now();
      if (!clickPet(now)) onAction("pet");
    }
  });

  sprite.addEventListener("dblclick", (event) => {
    if (!sizing && overPet(event.clientX, event.clientY)) {
      startDive(performance.now());
    }
  });

  sprite.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || gesture || sizing) return;
    const hit = hitTest(event.clientX, event.clientY);
    if (!hit || pet.state === "dive" || pet.state === "surface") return;
    event.preventDefault();
    sprite.focus({ preventScroll: true });
    const now = performance.now();
    pet.touch(now);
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
    if (change.drag && !gesture.dragging) gesture.dragging = pet.grab(now);
    if (change.drag && gesture.dragging) pet.dragTo(change.drag);
    if (change.pet) pet.pet(now);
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
    } else if (launch && gesture.isClick(end) && clickPet(now)) {
      gesture = undefined;
      return;
    }
    if (launch) recordInteraction(now);
    gesture = undefined;
  }

  function clickPet(now: number): boolean {
    if (pet.wake(now)) {
      night.reset();
      return true;
    }
    if (focus.active) {
      recordInteraction(now);
      const seconds = Math.ceil(focus.remaining(Date.now()) / 1000);
      bubble.show(`专注还剩 ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
      return true;
    }
    return false;
  }

  function recordInteraction(now: number): void {
    pet.touch(now);
    if (pet.state !== "sleep") night.interact(now, new Date());
  }

  function startDive(now: number): void {
    if (pet.dive(now)) bubble.clear();
  }

  function frame(now: number): void {
    if (closed) return;
    const dt = Math.min(Math.max(0, now - previousTime) / 1000, 0.048);
    previousTime = now;
    const date = new Date();
    const period = dayPeriod(date);
    const available = !menu.visible && !sizing && !gesture;
    const focusEvent = focus.update(date.getTime(), available && pet.state === "focus");
    if (focusEvent === "done") {
      pet.setFocus(false, now);
      focusGift = findTreasure(date);
      menu.syncFocus(false, pet.state === "sleep");
    }

    if (!menu.visible && !sizing && (!gesture || gesture.dragging)) {
      const roaming = settings.roaming && platform.canMove;
      pet.update(now, dt, roaming, settings.affection >= CLOSE_AFFECTION);
    }
    speakEffects(now, date);
    if (available && pet.seated) {
      if (focusGift) {
        showTreasure(focusGift, now, true);
        focusGift = undefined;
      } else if (meals.length && now >= nextMealAt && pet.eat(now)) {
        const file = meals.shift();
        const result = file ? feedingResult(file) : { category: "snack", affection: 1 } as const;
        const levelUp = gainAffection(result.affection);
        showWithLevel(pick(result.category), levelUp, now);
      } else if (night.ready(now, date) && pet.scheduleNightSleep(now)) {
        night.reset();
        speakEffects(now, date);
      } else if (focusEvent === "encourage") {
        bubble.show(pick("focus-encourage"));
      }
    }

    render(now, dt, period === "night");
    if (now - lastSaved >= 800) remember();
    requestAnimationFrame(frame);
  }

  function pick(category: LineCategory): string {
    return dialogue.pick(category, settings.affection >= CLOSE_AFFECTION);
  }

  function gainAffection(points: number): string | undefined {
    const before = affectionLevel(settings.affection);
    settings.affection += points;
    saveSettings(settings);
    if (menu.collection.visible) menu.collection.refresh(settings);
    menu.refreshAbout(settings.affection);
    const after = affectionLevel(settings.affection);
    return after === before ? undefined : after.name;
  }

  function showWithLevel(line: string, levelUp: string | undefined, now: number): void {
    if (levelUp) {
      animator.flash(now);
      for (let i = 0; i < 8; i++) animator.heart(now - i * 28, pet.facing);
    }
    bubble.show(levelUp ? `${line} 好感度升级，${levelUp}！` : line);
  }

  function findTreasure(date: Date): Treasure {
    const item = drawItem();
    const { duplicate, affection } = collectItem(settings.collection, item, date);
    return { item, duplicate, levelUp: gainAffection(affection) };
  }

  function showTreasure(treasure: Treasure, now: number, focusDone = false): void {
    const { item, duplicate, levelUp } = treasure;
    if (item.rarity !== "common") animator.sparkle(now, item.rarity === "epic");
    if (item.rarity === "epic") animator.flash(now);
    if (focusDone) animator.celebrate(now);
    const source = focusDone ? "focus-done" : duplicate ? "dive-duplicate" : "dive-return";
    const repeat = focusDone && duplicate ? ` ${pick("dive-duplicate")}` : "";
    showWithLevel(`${item.icon} ${item.name} · ${rarityLabels[item.rarity]}　${pick(source)}${repeat}`, levelUp, now);
    nextMealAt = now + 1_200;
  }

  function speakEffects(now: number, date: Date): void {
    for (const effect of pet.takeEffects()) {
      switch (effect.type) {
        case "impact":
          animator.impact(effect.strength);
          break;
        case "pet": {
          animator.heart(now, pet.facing);
          const levelUp = gainAffection(1);
          showWithLevel(pick("pet"), levelUp, now);
          break;
        }
        case "dive-return":
          showTreasure(findTreasure(date), now);
          break;
        case "idle": {
          const period = dayPeriod(date);
          bubble.show(pick(period === "night" || Math.random() < 0.8 ? period : "idle"));
          break;
        }
        case "wake":
          bubble.show(pick(`wake-${dayPeriod(date)}`));
          break;
        default:
          bubble.show(pick(effect.type));
      }
    }
  }

  function render(now: number, dt: number, nightTime: boolean): void {
    const depth = pet.submersion(now);
    const height = BASE_HEIGHT * scale;
    // Keep a transparent strip of the desktop window on screen so the webview can finish the dive.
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

  function remember(): void {
    lastSaved = performance.now();
    if (!platform.canMove || pet.state === "dragged" || pet.state === "falling"
      || pet.state === "dive" || pet.state === "surface") return;
    if (settings.position?.x === pet.position.x && settings.position.y === pet.position.y) return;
    settings.position = { ...pet.position };
    saveSettings(settings);
  }

  function capturesPointer(x: number, y: number): boolean {
    return Boolean(gesture || document.elementFromPoint(x, y)?.closest("[data-pet-ui]") || overPet(x, y));
  }

  function overPet(x: number, y: number): boolean {
    return hitTest(x, y) !== null;
  }

  function boundsFor(actualScale: number) {
    const bounds = movementBounds(platform.getWorkArea(), actualScale);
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
      saveSettings(settings);
      console.warn("Nessie could not resize", error);
    } finally {
      sizing = false;
    }
  }

  function openMenu(x: number, y: number): void {
    if (pet.state === "dive" || pet.state === "surface") return;
    pet.touch(performance.now());
    bubble.clear();
    menu.open(x, y, settings, pet.state === "sleep", focus.active, pet.seated);
  }

  function onAction(action: Action): void {
    const now = performance.now();
    recordInteraction(now);
    if (typeof action === "object") {
      settings.scale = action.scale;
      saveSettings(settings);
      void resize();
      return;
    }
    switch (action) {
      case "pet":
        pet.pet(now);
        break;
      case "snack":
        meals.push(null);
        break;
      case "dive":
        startDive(now);
        break;
      case "focus":
        if (focus.active) {
          focus.stop();
          pet.setFocus(false, now);
        } else if (pet.state !== "sleep" && focus.start(Date.now())) {
          pet.setFocus(true, now);
          bubble.show(pick("focus-start"));
        }
        break;
      case "collection":
        menu.collection.open(settings);
        break;
      case "roam":
        settings.roaming = !settings.roaming;
        saveSettings(settings);
        break;
      case "sleep":
        pet.sleep(now);
        night.reset();
        break;
      case "about":
        menu.showAbout(settings.affection);
        break;
      case "quit":
        remember();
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
