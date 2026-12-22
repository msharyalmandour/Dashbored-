import { W_INK } from "../components/brand/WLogo";
import { MARK_H, MARK_PATHS, MARK_W } from "../components/brand/markPaths";

const GRAD = ["#9CC4FF", "#5B9DFF", "#2F6BFF", "#123A7A"] as const;
const STOPS = [0, 0.45, 0.75, 1] as const;

/** أيقونة WE / SYNC على كانفس (بطاقات الستوري والمشاركة) = public/brand/wesync-app-icon.svg:
    مربع حوافه 22.4٪ بتدرّج ويسنك، والشعار بالأسود 62.5٪ من العرض بالنص. */
export function drawWMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createLinearGradient(0, 0, size, size);
  GRAD.forEach((c, i) => g.addColorStop(STOPS[i], c));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.224);
  ctx.fill();
  const k = (size * 0.625) / MARK_W;
  ctx.translate((size - MARK_W * k) / 2, (size - MARK_H * k) / 2);
  ctx.scale(k, k);
  ctx.fillStyle = W_INK;
  for (const [px, py, d] of MARK_PATHS) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, -1);
    ctx.fill(new Path2D(d));
    ctx.restore();
  }
  ctx.restore();
}

/** الشعار + «Wesync» متوسّطين أفقيًا عند cx (خط IBM Plex Sans Arabic 700) */
export function drawBrandLockup(ctx: CanvasRenderingContext2D, cx: number, y: number, size = 56, color = "rgba(255, 255, 255,0.92)") {
  ctx.save();
  ctx.font = `700 ${Math.round(size * 0.72)}px "IBM Plex Sans Arabic", sans-serif`;
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const gap = size * 0.28;
  const tw = ctx.measureText("Wesync").width;
  const x0 = cx - (size + gap + tw) / 2;
  drawWMark(ctx, x0, y - size / 2, size);
  ctx.fillStyle = color;
  ctx.fillText("Wesync", x0 + size + gap, y + size * 0.04);
  ctx.restore();
}
