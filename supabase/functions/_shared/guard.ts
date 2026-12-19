// حواجز مشتركة بين دوال الحافة والواجهة. بدون أسرار وبدون Deno، عشان الاختبارات والبناء يشوفونها.
// أصل واحد: لا تنسخون المنطق في ملف ثاني.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** مقارنة ثابتة الوقت لنصوص قصيرة (أسرار الويب هوك). */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aa = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(aa.length, bb.length);
  let diff = aa.length === bb.length ? 0 : 1;
  for (let i = 0; i < len; i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/**
 * مسار تخزين يخص الفريق: أول مقطع = teamId، وبدون .. أو شرطة مائلة عكسية.
 * extra يقيّد المقطع الثاني (مثل معرّف الرمية أو "voice").
 */
export function storageOwnedByTeam(path: string, teamId: string, extra?: string): boolean {
  if (!UUID.test(teamId)) return false;
  if (!path || path.length > 512) return false;
  if (path.includes("..") || path.includes("\\") || path.includes("\0") || path.startsWith("/")) return false;
  const parts = path.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) return false;
  if (parts[0] !== teamId) return false;
  if (extra !== undefined && parts[1] !== extra) return false;
  return parts.length >= 2;
}

function ipv4Private(a: number, b: number, c: number, _d: number): boolean {
  if ([a, b, c, _d].some((n) => n < 0 || n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function parseIPv4(host: string): [number, number, number, number] | null {
  if (/^\d+$/.test(host)) {
    const n = Number(host);
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) return [0, 0, 0, 0];
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  // صفر في البداية (0177.0.0.1) يتفسّر ثمانيًا عند بعض العملاء = عنوان داخلي
  if (m.slice(1).some((p) => p.length > 1 && p.startsWith("0"))) return [127, 0, 0, 1];
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

/** عنوان http(s) عام. يرفض المحلي والخاص وبيانات السحابة والتحويلات الداخلية. */
export function publicHttpUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw.trim().replace(/[).,،؛]+$/, ""));
  } catch {
    return null;
  }
  if (u.username || u.password) return null;
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return null;
  if (h === "metadata.google.internal" || h === "metadata.goog") return null;
  if (h.includes(":")) return null;
  const ip = parseIPv4(h);
  if (ip && ipv4Private(ip[0], ip[1], ip[2], ip[3])) return null;
  return u;
}

const HOP_LIMIT = 3;

/** fetch يتبع التحويل يدويًا ويعيد فحص كل قفزة، عشان موقع عام ما يحوّل لعنوان داخلي. */
export async function guardedFetch(raw: string | URL, init: RequestInit = {}, hops = 0): Promise<Response | null> {
  const u = typeof raw === "string" ? publicHttpUrl(raw) : publicHttpUrl(raw.toString());
  if (!u || hops > HOP_LIMIT) return null;
  try {
    const res = await fetch(u.toString(), { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      const next = publicHttpUrl(new URL(loc, u).toString());
      if (!next) return null;
      return guardedFetch(next, init, hops + 1);
    }
    return res;
  } catch {
    return null;
  }
}

/** رابط تسجيل Google فقط — قبل ما ننقل المتصفح له. */
export function isGoogleOAuthUrl(raw: string | null | undefined): boolean {
  const u = raw ? publicHttpUrl(raw) : null;
  return !!u && u.protocol === "https:" && u.hostname === "accounts.google.com" && u.pathname.startsWith("/o/oauth2/");
}

/** رابط يُعرض في الواجهة: http(s) عام، أو مسار داخلي يبدأ بـ / أو #. غير كذا = null. */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t || /[\u0000-\u001f\u007f]/.test(t)) return null;
  if (t.startsWith("#") && !t.toLowerCase().includes("javascript")) return t;
  if (t.startsWith("/") && !t.startsWith("//") && !t.startsWith("/\\")) return t;
  const u = publicHttpUrl(t);
  return u ? u.toString() : null;
}

/** أصل مسموح لاستدعاء الدوال من المتصفح. غير المسموح يرجع موقع الإنتاج (ما نستخدم *). */
export function allowOrigin(origin: string | null): string {
  const fallback = "https://wesyncapp.com";
  if (!origin) return fallback;
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return fallback;
  }
  if (u.origin !== origin) return fallback;
  const host = u.hostname.toLowerCase();
  if (u.protocol === "https:" && (host === "wesyncapp.com" || host === "www.wesyncapp.com" || host.endsWith(".wesyncapp.com"))) return origin;
  if (u.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) return origin;
  if (u.protocol === "https:" && (host.endsWith(".vercel.app") || host.endsWith(".vercel.live") || host === "vercel.live")) return origin;
  return fallback;
}

/** يقرأ JSON بحد حجم. Content-Length الكاذب ما يكفي؛ نحد النص نفسه. */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  const len = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(len) && len > maxBytes) throw new Error("too_large");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too_large");
  if (!text) return {};
  return JSON.parse(text);
}
