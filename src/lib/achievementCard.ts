import { tr } from "./i18n";
import { CATCHPHRASE } from "./sound";
import { drawBrandLockup } from "./brandCanvas";
import type { DoorId } from "./doors";
import { ACTS, paint, type Act } from "../components/brand/pixelFrames";
import { ramp } from "../components/brand/pixels";

/* بطاقة الإنجاز للستوري (1080×1920) — فكرة Spotify Wrapped: الطالب يتباهى بإنجازه هو، والاسم يوصل معه.
   بدون عنوان البحث ولا أسماء الفريق (بحثهم ما انشر، وخصوصيتهم أول) — بس الإنجاز ورحلتهم من 10. */

export const DOOR_SHARE: Partial<Record<DoorId, { title: string; sub: string }>> = {
  write: { title: tr("أول دراسة بمكتبة بحثنا"), sub: tr("وانفتح لنا المقترح") },
  methodology: { title: tr("كتبنا أول قسم من المقترح"), sub: tr("والمنهجية صارت قدّامنا") },
  supervisor: { title: tr("شغلنا صار جاهز للمشرف/ة"), sub: tr("خطوة خطوة، بوقتنا") },
  calendar: { title: tr("أول موعد مع الدكتورة"), sub: tr("كل مواعيدنا وملفاتنا بمكان واحد") },
  collect: { title: tr("المنهجية جاهزة"), sub: tr("بدأنا جمع البيانات") },
};

/** يقسم النص لأسطر بعرض محدد (العربي يتشكّل صح بالكانفس مع direction=rtl) */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** رابط البطاقة بكود الفريق (حلقة النمو): wesyncapp.com/?r=CODE */
export const shareLink = (code?: string | null) => (code ? `wesyncapp.com/?r=${code}` : "wesyncapp.com");

/** سما البكسل (نفس خلفية الكروت): أسود فوق وأزرق فاتح تحت، ثابتة لنفس الصورة */
function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, cell: number) {
  const stops = ramp(["--wx-black", "--wx-navy-1", "--wx-blue", "--wx-blue-text", "--wx-blue-light"]);
  for (let y = 0; y * cell < h; y++)
    for (let x = 0; x * cell < w; x++) {
      const grain = Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
      const v = Math.max(0, Math.min(1, (y * cell) / h + Math.sin(x * 0.55 + y * 0.2) * 0.07 + (grain - 0.5) * 0.2)) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(v));
      const c = stops[i].map((n, k) => Math.round(n + (stops[i + 1][k] - n) * (v - i)));
      ctx.fillStyle = `rgb(${c.join(",")})`;
      ctx.fillRect(x * cell, y * cell, cell + 1, cell + 1);
    }
}

/** ويسي البكسل على الكانفس (نفس لقطات PixelWesy) */
function drawWesy(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, act: Act = "cheer", frame = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  for (const p of paint(ACTS[act][frame])) {
    ctx.fillStyle = p.c;
    ctx.fill(new Path2D(p.d));
  }
  ctx.restore();
}

/** بطاقة الستوري: ويسي ينط فوق ورقة بيضا فيها الإنجاز بخط كبير، وتحتها الرابط */
export async function drawAchievement({ title, sub, step, refCode, founder }: { title: string; sub: string; step: number | null; refCode?: string | null; founder?: number | null }): Promise<Blob | null> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  try {
    await Promise.all([document.fonts.load("600 96px 'Wesync Display'", "أ1"), document.fonts.load("600 44px 'Wesync Text'", "أa")]);
  } catch {
    /* نكمل بالخط الاحتياطي */
  }
  const css = getComputedStyle(document.documentElement);
  const ink = (t: string) => css.getPropertyValue(t).trim();
  const head = (px: number) => `700 ${px}px 'Wesync Display', 'IBM Plex Sans Arabic', sans-serif`;
  const text = (px: number) => `600 ${px}px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif`;
  const rtl = document.documentElement.dir !== "ltr";

  drawSky(ctx, W, H, 60);
  drawBrandLockup(ctx, W / 2, 190, 84);

  ctx.textAlign = "center";
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.font = head(118);
  const lines = wrap(ctx, title, W - 300).slice(0, 3);
  const cardH = 214 + lines.length * 150 + (step !== null ? 150 : 0);
  const top = 980 - cardH / 2 + 130;

  drawWesy(ctx, W / 2 - 230, top - 432, 460);
  ctx.fillStyle = ink("--wx-white");
  ctx.beginPath();
  ctx.roundRect(80, top, W - 160, cardH, 84);
  ctx.fill();

  ctx.fillStyle = ink("--wx-black");
  ctx.font = head(118);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + 170 + i * 150));
  let y = top + 170 + (lines.length - 1) * 150 + 96;
  ctx.fillStyle = ink("--wx-blue");
  ctx.font = text(48);
  ctx.fillText(founder ? `${sub} · ${tr("فريق مؤسس #{0}", founder)}` : sub, W / 2, y);

  // رحلة البحث: عشر مربعات
  if (step !== null) {
    y += 80;
    for (let i = 0; i < 10; i++) {
      const at = rtl ? 9 - i : i;
      ctx.fillStyle = i < step ? ink("--wx-blue") : "rgba(5, 6, 8, .1)";
      ctx.fillRect(W / 2 - 350 + at * 71, y, 61, 34);
    }
  }

  ctx.fillStyle = ink("--wx-black");
  ctx.beginPath();
  ctx.roundRect(W / 2 - 370, H - 330, 740, 120, 60);
  ctx.fill();
  ctx.fillStyle = ink("--wx-white");
  ctx.font = text(46);
  ctx.direction = "ltr";
  ctx.fillText(shareLink(refCode), W / 2, H - 253);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

/** يشارك الصورة (قائمة المشاركة بالجوال: ستوري، واتساب…) وإلا ينزّلها */
export async function shareOrDownload(blob: Blob, name = "wesync-achievement.png", refCode?: string | null): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], name, { type: "image/png", lastModified: Date.now() });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${CATCHPHRASE} https://${shareLink(refCode)}` });
      return "shared";
    }
  } catch (e) {
    if ((e as DOMException)?.name === "AbortError") return "cancelled";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "downloaded";
}
