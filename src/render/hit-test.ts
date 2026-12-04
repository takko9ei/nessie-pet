import { BASE_HEIGHT, BASE_WIDTH } from "../pet/geometry";

type Hit = "body" | "head" | null;

export async function createHitTest(stage: HTMLElement): Promise<(x: number, y: number) => Hit> {
  const image = stage.querySelector<HTMLImageElement>("#eyes-open")!;
  const layers = ["#flight", "#flip", "#squash"].map((id) => stage.querySelector<HTMLElement>(id)!);
  await image.decode();

  const imageHeight = BASE_WIDTH * image.naturalHeight / image.naturalWidth;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  return (x, y) => {
    if (!stage.contains(document.elementFromPoint(x, y))) return null;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    // Undo the window's scale and the sprite's transforms from the outside in.
    let point = new DOMPoint(
      (x - rect.left) * BASE_WIDTH / rect.width,
      (y - rect.top) * BASE_HEIGHT / rect.height - (BASE_HEIGHT - imageHeight),
    );
    for (const layer of layers) {
      const { transform, transformOrigin } = getComputedStyle(layer);
      if (transform === "none") continue;
      const [originX, originY] = transformOrigin.split(" ").map(parseFloat);
      const inverse = new DOMMatrix().translate(originX, originY)
        .multiply(new DOMMatrix(transform)).translate(-originX, -originY).invertSelf();
      point = point.matrixTransform(inverse);
    }

    const u = point.x / BASE_WIDTH;
    const v = point.y / imageHeight;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
    const index = (Math.floor(v * canvas.height) * canvas.width + Math.floor(u * canvas.width)) * 4;
    if (data[index + 3] <= 40) return null;
    return v < 0.30 && u > 0.42 ? "head" : "body";
  };
}
