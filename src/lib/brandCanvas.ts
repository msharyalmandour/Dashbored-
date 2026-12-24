import { WAVE, W_CREAM, W_INK, W_STROKE } from "../components/brand/WLogo";

/** أيقونة W على كانفس (بطاقات الستوري والمشاركة) = public/brand/wesync-w-icon.svg: مربع أبيض والـW غامق. */
export function drawWMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 200, size / 200);
  ctx.fillStyle = W_CREAM;
  ctx.beginPath();
  ctx.roundRect(0, 0, 200, 200, 46);
  ctx.fill();
  ctx.translate(20, 20);
  ctx.scale(0.8, 0.8);
  ctx.strokeStyle = W_INK;
  ctx.lineWidth = W_STROKE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(WAVE));
  ctx.restore();
}

/** الشعار + «Wesync» متوسّطين أفقيًا عند cx (خط IBM Plex Sans Arabic 700) */
export function drawBrandLockup(ctx: CanvasRenderingContext2D, cx: number, y: number, size = 56, color = "rgba(255, 255, 255,0.92)") {
  ctx.save();
  ctx.font = `700 ${Math.round(size * 0.72)}px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif`;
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
