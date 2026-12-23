#!/usr/bin/env python3
"""يدمج دالة حافة مع ملفات _shared اللي تستوردها في ملف واحد (للنشر من الأداة أو لوحة Supabase).
الاستخدام: python3 scripts/bundle-edge.py <function-name> [out-file]
- يحذف `export` من ملفات _shared ويضمّنها مرة وحدة بالترتيب الصحيح (الاعتماديات أول).
- يرفع كل سطور import الخارجية (npm:/node:/https:) للأعلى بدون تكرار.
ما يغيّر أي منطق. لو ملف مشترك فيه `export default` أو `export *` يوقف بخطأ بدل ما يخمّن."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "supabase" / "functions"
IMPORT_RE = re.compile(r'^import\s+(?:type\s+)?([\s\S]*?)\s+from\s+"([^"]+)";\s*$', re.M)
EXT_RE = re.compile(r'^import\s+[\s\S]*?from\s+"(?:npm:|node:|https?:|jsr:)[^"]+";\s*$', re.M)


def split(src: str):
    """يرجّع (سطور import خارجية، مسارات محلية، باقي الكود)"""
    ext, local = [], []
    def take(m):
        stmt, path = m.group(0), m.group(2)
        if path.startswith((".", "/")):
            local.append(path)
        else:
            ext.append(stmt.strip())
        return ""
    body = IMPORT_RE.sub(take, src)
    return ext, local, body


def dedupe_consts(text: str) -> str:
    """نفس السطر `const X = ...;` في ملفين = نسخة وحدة بس (الدمج بملف واحد يرفض التكرار)."""
    seen = set()
    lines = []
    for line in text.split("\n"):
        m = re.match(r"^const (\w+) = ", line)
        if m and line in seen:
            continue
        if m:
            seen.add(line)
        lines.append(line)
    return "\n".join(lines)


def main():
    name = sys.argv[1]
    entry = ROOT / name / "index.ts"
    order, seen, ext_all = [], set(), []

    def visit(path: Path):
        if path in seen:
            return
        seen.add(path)
        src = path.read_text()
        ext, local, body = split(src)
        for l in local:
            visit((path.parent / l).resolve())
        ext_all.extend(ext)
        order.append((path, body))

    visit(entry.resolve())
    out = [f"// {name} — نسخة ملف واحد للنشر (مدموجة آليًا من الريبو بـ scripts/bundle-edge.py، بدون تغيير منطق)\n"]
    seen_ext = []
    for e in ext_all:
        if e not in seen_ext:
            seen_ext.append(e)
    out += seen_ext
    out.append("")
    for path, body in order:
        if path == entry.resolve():
            continue
        if re.search(r"^export\s+(default|\*)", body, re.M):
            sys.exit(f"unsupported export form in {path}")
        body = re.sub(r"^export\s+(?=(async\s+)?(function|const|let|class|interface|type|enum)\b)", "", body, flags=re.M)
        body = re.sub(r"^export\s*\{[^}]*\};?\s*$", "", body, flags=re.M)
        out.append(f"// ── {path.relative_to(ROOT)} ──")
        out.append(body.strip() + "\n")
    out.append(f"// ── {name}/index.ts ──")
    out.append([b for p, b in order if p == entry.resolve()][0].strip() + "\n")
    text = dedupe_consts("\n".join(out))
    dest = Path(sys.argv[2]) if len(sys.argv) > 2 else None
    if dest:
        dest.write_text(text)
        print(f"{dest} {len(text)} chars, modules: {[str(p.relative_to(ROOT)) for p, _ in order]}")
    else:
        print(text)


if __name__ == "__main__":
    main()
