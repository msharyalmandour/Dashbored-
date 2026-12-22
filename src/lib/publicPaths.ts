/** وين يروح الزائر اللي ما سجّل؟ الهبوط و`/pricing` عامّان.
    أي مسار ثاني يروح لتسجيل الدخول. المسجّل ما يمر من هنا. */
export type LoggedOutDest = "landing" | "pricing" | "login";

function bare(pathname: string): string {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return path;
}

/** ترحيبة الفريق ما تغطي الهبوط ولا /pricing إلا لمستخدم داخل. روابط المشرف والقانون تبقى بدونها. */
export function splashCovers(seen: boolean, hash: string, loggedIn: boolean): boolean {
  if (seen) return false;
  const raw = hash.replace(/^#/, "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const path = raw.startsWith("/") ? raw : `/${raw}`;
  if (/^\/(s\/|survey|legal|sup|j\/|drop\/share)/.test(path)) return false;
  if ((path === "/" || path === "/pricing") && !loggedIn) return false;
  return true;
}

export function loggedOutRoute(pathname: string): LoggedOutDest {
  const path = bare(pathname);
  if (path === "/pricing") return "pricing";
  if (path === "/") return "landing";
  return "login";
}
