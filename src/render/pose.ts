import { BASE_WIDTH, clamp, DESKTOP_WINDOW_SIZE, type Point } from "../pet/geometry";

interface Pose {
  rotation: number;
  tilt: number;
  facing: number;
  scaleX: number;
  scaleY: number;
  bob: number;
  travelY: number;
}

const RADIANS = Math.PI / 180;
// 与 #flight 的宽高比、旋转原点和 #squash 的旋转高度一致。
const HEIGHT = BASE_WIDTH * 1000 / 829;
const HEIGHT_BELOW_FLIGHT_ORIGIN = HEIGHT * 0.45;
const BODY_ROTATION_OFFSET = HEIGHT * 0.04;

export function fitDesktopPose(pose: Pose): Point & { scale: number } {
  const rotation = pose.rotation * RADIANS;
  const tilt = pose.tilt * RADIANS;
  const halfWidth = BASE_WIDTH * pose.scaleX / 2;
  const halfHeight = HEIGHT * pose.scaleY / 2;

  // 先变换精灵中心，再用两条轴在窗口坐标中的投影计算外缘。
  const bodyCenter = BODY_ROTATION_OFFSET - halfHeight;
  const bodyX = -bodyCenter * Math.sin(rotation) * pose.facing;
  const bodyY = bodyCenter * Math.cos(rotation) - BODY_ROTATION_OFFSET + pose.bob + HEIGHT_BELOW_FLIGHT_ORIGIN;
  const centerX = bodyX * Math.cos(tilt) - bodyY * Math.sin(tilt);
  const centerY = bodyX * Math.sin(tilt) + bodyY * Math.cos(tilt) + pose.travelY;
  const angle = rotation * pose.facing + tilt;
  const sin = Math.abs(Math.sin(angle));
  const cos = Math.abs(Math.cos(angle));
  const extentX = cos * halfWidth + sin * halfHeight;
  const extentY = sin * halfWidth + cos * halfHeight;

  const { width, height } = DESKTOP_WINDOW_SIZE;
  const scale = Math.min(1, width / (2 * extentX), height / (2 * extentY));
  const x = centerX * scale;
  const y = centerY * scale;
  const horizontalRoom = Math.max(0, width / 2 - extentX * scale);
  const top = HEIGHT_BELOW_FLIGHT_ORIGIN - height + extentY * scale;
  const bottom = HEIGHT_BELOW_FLIGHT_ORIGIN - extentY * scale;
  return { x: clamp(x, -horizontalRoom, horizontalRoom) - x, y: clamp(y, top, bottom) - y, scale };
}
