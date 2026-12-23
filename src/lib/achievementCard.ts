import { tr } from "./i18n";
import { CATCHPHRASE } from "./sound";
import { drawBrandLockup } from "./brandCanvas";
import type { DoorId } from "./doors";
import wesyFace from "../assets/wesy/wesy-face.webp";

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

/** راس ويسي (الرسمة الكرتونية البسيطة) كصورة للكانفس */
async function wesyHead(_px: number): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined") return null;
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => {
      img.onload = () => ok();
      img.onerror = () => bad(new Error("wesy"));
      img.src = wesyFace;
    });
    return img;
  } catch {
    return null;
  }
}

export async function drawAchievement({ title, sub, step, refCode, founder }: { title: string; sub: string; step: number | null; refCode?: string | null; founder?: number | null }): Promise<Blob | null> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  try {
    await Promise.all([document.fonts.load("600 96px 'Wesync Display'", "أ1"), document.fonts.load("500 44px 'Wesync Text'", "أa")]);
  } catch {
    /* نكمل بالخط الاحتياطي */
  }

  // Obsidian × Ember: أسود مع توهّج برتقالي من فوق
  ctx.fillStyle = "#050608";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.3, 30, W * 0.5, H * 0.3, W * 0.95);
  glow.addColorStop(0, "rgba(91, 157, 255,0.50)");
  glow.addColorStop(0.4, "rgba(91, 157, 255,0.16)");
  glow.addColorStop(1, "rgba(8,8,8,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.direction = "rtl";

  // العلامة فوق: شعار W + Wesync
  drawBrandLockup(ctx, W / 2, 160, 64);
  ctx.textAlign = "center";
  ctx.direction = "rtl";

  // شارة المؤسسين (رقم حقيقي من القاعدة بس)
  if (founder) {
    ctx.font = "800 34px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif";
    const t = tr("فريق مؤسس #{0}", founder);
    const tw = ctx.measureText(t).width + 56;
    ctx.fillStyle = "rgba(91, 157, 255,0.12)";
    ctx.strokeStyle = "rgba(91, 157, 255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W / 2 - tw / 2, 246, tw, 62, 31);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5B9DFF";
    ctx.fillText(t, W / 2, 289);
  }

  // الختم الذهبي: دائرة وعلامة صح
  const cx = W / 2;
  const cy = 600;
  const seal = ctx.createRadialGradient(cx - 50, cy - 60, 20, cx, cy, 190);
  seal.addColorStop(0, "#5B9DFF");
  seal.addColorStop(0.45, "#5B9DFF");
  seal.addColorStop(1, "#EFEDE6");
  ctx.fillStyle = seal;
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(91, 157, 255,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 205, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#050608";
  ctx.lineWidth = 26;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy + 4);
  ctx.lineTo(cx - 18, cy + 58);
  ctx.lineTo(cx + 82, cy - 52);
  ctx.stroke();

  // الكيكر
  ctx.fillStyle = "#5B9DFF";
  ctx.font = "800 44px 'Wesync Display', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillText(tr("إنجاز جديد"), W / 2, 930);

  // العنوان (سطرين بالكثير)
  ctx.fillStyle = "#F4F4F5";
  ctx.font = "800 96px 'Wesync Display', 'IBM Plex Sans Arabic', sans-serif";
  const lines = wrap(ctx, title, W - 180).slice(0, 2);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 1060 + i * 120));
  const afterTitle = 1060 + (lines.length - 1) * 120;

  ctx.fillStyle = "#5B9DFF";
  ctx.font = "500 50px 'Wesync Display', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillText(sub, W / 2, afterTitle + 100);

  // رحلة البحث من 10
  if (step !== null) {
    const segW = 70;
    const gap = 14;
    const total = 10 * segW + 9 * gap;
    const y = afterTitle + 250;
    for (let i = 0; i < 10; i++) {
      // RTL: أول خطوة على اليمين
      const x = W / 2 + total / 2 - (i + 1) * segW - i * gap;
      ctx.fillStyle = i < step ? "#5B9DFF" : "rgba(255,255,255,0.10)";
      ctx.beginPath();
      ctx.roundRect(x, y, segW, 10, 5);
      ctx.fill();
    }
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "500 40px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(tr("الخطوة {0} من {1}", step, 10), W / 2, y + 80);
  }

  // «معتمد من ويسي · الرئيس التنفيذي» مع راسه بمربع كريمي
  const head = await wesyHead(120);
  const by = H - 330;
  ctx.font = "700 40px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif";
  const label = tr("معتمد من ويسي · الرئيس التنفيذي");
  const lw = ctx.measureText(label).width;
  const total = 120 + 24 + lw;
  const right = W / 2 + total / 2;
  ctx.fillStyle = "#5B9DFF";
  ctx.beginPath();
  ctx.roundRect(right - 120, by - 60, 120, 120, 34);
  ctx.fill();
  ctx.strokeStyle = "#5B9DFF";
  ctx.lineWidth = 3;
  ctx.stroke();
  if (head) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(right - 120, by - 60, 120, 120, 34);
    ctx.clip();
    ctx.drawImage(head, right - 120, by - 60, 120, 120);
    ctx.restore();
  }
  ctx.fillStyle = "#F4F4F5";
  ctx.textAlign = "right";
  ctx.fillText(label, right - 144, by + 14);
  ctx.textAlign = "center";

  ctx.fillStyle = "#5B9DFF";
  ctx.font = "700 42px 'Wesync Display', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillText(tr(CATCHPHRASE), W / 2, H - 190);
  ctx.fillStyle = "#EFEDE6";
  ctx.font = "700 40px 'Wesync Text', 'IBM Plex Sans Arabic', sans-serif";
  ctx.direction = "ltr";
  ctx.fillText(shareLink(refCode), W / 2, H - 120);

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
