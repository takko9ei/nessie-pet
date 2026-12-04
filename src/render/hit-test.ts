import { BASE_HEIGHT, BASE_WIDTH } from "../pet/geometry";

type Hit = "body" | "head" | null;

interface Mask {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

async function readMask(image: HTMLImageElement): Promise<Mask | undefined> {
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data };
  } catch (error) {
    console.warn("Nessie 无法读取命中遮罩，改用矩形", error);
  }
}

export async function createHitTest(sprite: HTMLElement): Promise<(x: number, y: number) => Hit> {
  const open = sprite.querySelector<HTMLImageElement>("#eyes-open")!;
  const working = sprite.querySelector<HTMLImageElement>("#working")!;
  const flight = sprite.querySelector<HTMLElement>("#flight")!;
  const flip = sprite.querySelector<HTMLElement>("#flip")!;
  const squash = sprite.querySelector<HTMLElement>("#squash")!;
  const workingMask = new Image();
  workingMask.src = working.dataset.hitMask!;
  const [openMask, typingMask] = await Promise.all([readMask(open), readMask(workingMask)]);

  return (x, y) => {
    if (!sprite.contains(document.elementFromPoint(x, y))) return null;
    const rect = sprite.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    // 先扣除窗口留白和整体缩放，再逐层逆算当前立绘的布局偏移与变换。
    let point = new DOMPoint((x - rect.left) * BASE_WIDTH / rect.width, (y - rect.top) * BASE_HEIGHT / rect.height);
    const typing = !working.hidden;
    const layer = typing ? working : squash;
    for (const element of [flight, flip, layer]) {
      point.x -= element.offsetLeft;
      point.y -= element.offsetTop;
      const { transform, transformOrigin } = getComputedStyle(element);
      if (!transform || transform === "none") continue;
      const [originX, originY] = transformOrigin.split(" ").map(parseFloat);
      const inverse = new DOMMatrix().translate(originX, originY)
        .multiply(new DOMMatrix(transform)).translate(-originX, -originY).invertSelf();
      point = point.matrixTransform(inverse);
    }

    const u = point.x / layer.offsetWidth;
    const v = point.y / layer.offsetHeight;
    if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return null;
    const mask = typing ? typingMask : openMask;
    if (mask) {
      const index = (Math.floor(v * mask.height) * mask.width + Math.floor(u * mask.width)) * 4;
      if (mask.data[index + 3] <= 40) return null;
    }
    return v < 0.30 && u > 0.42 ? "head" : "body";
  };
}
