import { movementBounds, type Point } from "./pet/geometry";
import { Gesture } from "./pet/gesture";
import { Pet } from "./pet/machine";
import { createPlatform, isTauri } from "./platform";
import { Animator } from "./render/animator";
import { nessieSvg } from "./render/svg";
import { Dialogue } from "./systems/dialogue";
import { loadSettings, saveSettings } from "./systems/storage";
import { Bubble } from "./ui/bubble";
import { Menu, type Action } from "./ui/menu";
import "./style.css";

document.documentElement.dataset.mode = isTauri ? "tauri" : "web";

async function start(): Promise<void> {
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const petWindow = document.querySelector<HTMLElement>("#pet-window")!;
  const content = document.querySelector<HTMLElement>("#pet-content")!;
  const reopen = document.querySelector<HTMLButtonElement>("#reopen")!;
  const sprite = document.querySelector<HTMLElement>("#sprite")!;
  sprite.innerHTML = nessieSvg;
  const svg = sprite.querySelector("svg")!;
  const settings = loadSettings();
  const animator = new Animator(svg);
  const dialogue = new Dialogue();
  const bubble = new Bubble(document.querySelector("#bubble")!);
  let gesture: Gesture | undefined;
  let closed = false;
  let sizing = false;
  let resizePending = false;
  let lastPosition: Point | undefined;
  let lastSaved = 0;
  let geometryChanged = () => {};

  const platform = await createPlatform(stage, petWindow, reopen, capturesPointer, () => geometryChanged());
  const scale = await platform.setScale(settings.scale);
  let appliedScale = settings.scale;
  const initialBounds = boundsFor(scale);
  const initialPosition = settings.position ?? {
    x: initialBounds.left + (initialBounds.right - initialBounds.left) * 0.6,
    y: initialBounds.ground,
  };
  const pet = new Pet(initialPosition, initialBounds, performance.now());
  const menu = new Menu(document.querySelector("#context-menu")!, document.querySelector("#about")!, svg, onAction);
  geometryChanged = () => { void resize(); };
  let previousTime = performance.now();
  render(previousTime, 0);
  requestAnimationFrame(frame);

  stage.addEventListener("dragover", preventFileDrop);
  stage.addEventListener("drop", preventFileDrop);
  reopen.addEventListener("click", () => location.reload());
  window.addEventListener("resize", () => { if (!platform.isTauri) void resize(); });
  window.addEventListener("pagehide", remember);
  if (platform.isTauri) document.addEventListener("contextmenu", (event) => event.preventDefault());

  svg.addEventListener("contextmenu", (event) => {
    if (!(event.target as Element).closest("[data-pet-hit]") && event.target !== svg) return;
    event.preventDefault();
    if (gesture) return;
    const rect = content.getBoundingClientRect();
    const actual = rect.width / content.offsetWidth;
    openMenu((event.clientX - rect.left) / actual, (event.clientY - rect.top) / actual);
  });

  svg.addEventListener("keydown", (event) => {
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      event.preventDefault();
      openMenu(169, 132);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onAction("pet");
    }
  });

  svg.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || gesture || sizing) return;
    const target = (event.target as Element).closest("[data-pet-hit]");
    if (!target) return;
    event.preventDefault();
    svg.focus({ preventScroll: true });
    const now = performance.now();
    pet.wake(now);
    gesture = new Gesture(event.pointerId, sample(event, now), { ...pet.position }, target.hasAttribute("data-head"));
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointermove", (event) => {
    if (gesture?.pointerId !== event.pointerId) return;
    const now = performance.now();
    pet.touch(now);
    const change = gesture.move(sample(event, now));
    if (change.drag && !gesture.dragging) gesture.dragging = pet.grab(now);
    if (change.drag && gesture.dragging) pet.dragTo(change.drag);
    if (change.pet) pet.pet(now);
  });
  svg.addEventListener("pointerup", (event) => finishGesture(event, true));
  svg.addEventListener("pointercancel", (event) => finishGesture(event, false));
  svg.addEventListener("lostpointercapture", (event) => finishGesture(event, false));

  function finishGesture(event: PointerEvent, launch: boolean): void {
    if (gesture?.pointerId !== event.pointerId) return;
    const now = performance.now();
    pet.touch(now);
    if (gesture.dragging) {
      pet.release(launch ? gesture.velocity(sample(event, now)) : { x: 0, y: 0 }, now);
    }
    gesture = undefined;
  }

  function frame(now: number): void {
    if (closed) return;
    const dt = Math.min(Math.max(0, now - previousTime) / 1000, 0.048);
    previousTime = now;
    if (!menu.visible && !sizing && (!gesture || gesture.dragging)) {
      pet.update(now, dt, settings.roaming);
    }
    render(now, dt);
    if (now - lastSaved >= 800) remember();
    requestAnimationFrame(frame);
  }

  function render(now: number, dt: number): void {
    const position = pet.position;
    if (position.x !== lastPosition?.x || position.y !== lastPosition.y) {
      platform.setPosition(position);
      lastPosition = { ...position };
    }
    for (const effect of pet.takeEffects()) {
      if (effect.type === "impact") {
        animator.impact(effect.strength);
        continue;
      }
      if (effect.type === "pet") {
        settings.affection++;
        saveSettings(settings);
        animator.heart(now, pet.facing);
      }
      bubble.show(dialogue.pick(effect.type));
    }
    animator.draw(pet, now, dt, settings.affection);
    svg.classList.toggle("dragging", pet.state === "dragged");
  }

  function remember(): void {
    lastSaved = performance.now();
    if (!platform.canMove || pet.state === "dragged" || pet.state === "falling") return;
    if (settings.position?.x === pet.position.x && settings.position.y === pet.position.y) return;
    settings.position = { ...pet.position };
    saveSettings(settings);
  }

  function capturesPointer(x: number, y: number): boolean {
    return Boolean(gesture || document.elementFromPoint(x, y)?.closest("[data-pet-hit], [data-pet-ui]"));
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
        const actualScale = await platform.setScale(requested);
        appliedScale = requested;
        const anchor = platform.isTauri ? await platform.getPosition() : null;
        pet.resize(boundsFor(actualScale), anchor?.x);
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
    pet.touch(performance.now());
    bubble.clear();
    menu.open(x, y, settings, pet.state === "sleep");
  }

  function onAction(action: Action): void {
    const now = performance.now();
    pet.touch(now);
    if (typeof action === "object") {
      settings.scale = action.scale;
      saveSettings(settings);
      void resize();
      return;
    }
    switch (action) {
      case "pet":
        if (pet.state === "sleep") pet.wake(now);
        pet.pet(now);
        break;
      case "roam":
        settings.roaming = !settings.roaming;
        saveSettings(settings);
        break;
      case "sleep":
        if (!pet.wake(now)) pet.sleep(now);
        break;
      case "about":
        bubble.clear();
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

function preventFileDrop(event: DragEvent): void {
  event.preventDefault();
}

void start().catch((error) => {
  console.error("Nessie could not start", error);
  document.querySelector<HTMLElement>("#startup-error")!.hidden = false;
});
