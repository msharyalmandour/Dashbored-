// CORS للدوال: الأصل المسموح يتحدد من الطلب الحالي (AsyncLocalStorage)،
// فالدوال اللي تبني الرد بـ {...corsHeaders} ما تحتاج تمرّر req في كل سطر.
// لازم كل Deno.serve يلف المعالج بـ bindRequest، وإلا الأصل يرجع wesyncapp.com (مو *).
import { AsyncLocalStorage } from "node:async_hooks";
import { allowOrigin } from "./guard.ts";

const origins = new AsyncLocalStorage<string | null>();

export function bindRequest<T>(req: Request, fn: () => T): T {
  return origins.run(req.headers.get("origin"), fn);
}

function liveHeaders(allowHeaders: string, methods: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": allowOrigin(origins.getStore() ?? null),
    Vary: "Origin",
    "Access-Control-Allow-Headers": allowHeaders,
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Max-Age": "86400",
  };
}

/** كائن يتحدّث مع كل طلب. النسخ بـ {...cors} يقرأ الأصل وقت بناء الرد. */
export function corsBag(opts?: { headers?: string; methods?: string }): Record<string, string> {
  const headers = opts?.headers ?? "authorization, x-client-info, apikey, content-type";
  const methods = opts?.methods ?? "GET, POST, OPTIONS";
  return new Proxy({} as Record<string, string>, {
    get(_t, prop) {
      return liveHeaders(headers, methods)[String(prop)];
    },
    ownKeys() {
      return Object.keys(liveHeaders(headers, methods));
    },
    getOwnPropertyDescriptor(_t, prop) {
      const value = liveHeaders(headers, methods)[String(prop)];
      if (value === undefined) return undefined;
      return { enumerable: true, configurable: true, value };
    },
  });
}
