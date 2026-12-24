import type { ReactNode } from "react";

/* أغراض البحث اللي تطير بالاحتفال — مرسومة عندنا، بإضاءة من فوق يسار */
const G = ({ id, a, b }: { id: string; a: string; b: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor={a} />
    <stop offset="1" stopColor={b} />
  </linearGradient>
);

export type ResearchObject = "book" | "pencil" | "clip" | "chart" | "cap" | "star" | "plane" | "lens";

const ART: Record<ResearchObject, ReactNode> = {
  book: (
    <>
      <G id="wo-book" a="var(--wx-blue-light)" b="var(--wx-blue)" />
      <path d="M18 22a10 10 0 0 1 10-10h50v56H28a10 10 0 0 0-10 8z" fill="url(#wo-book)" />
      <path d="M28 68h50v14H28a7 7 0 0 1 0-14z" fill="#fff" />
      <path d="M31 12v56" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
      <path d="M42 28h24M42 38h16" stroke="#fff" strokeOpacity=".85" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  pencil: (
    <g transform="rotate(45 48 48)">
      <G id="wo-pen" a="var(--wx-blue-light)" b="var(--wx-blue-light)" />
      <rect x="37" y="4" width="22" height="16" rx="6" fill="var(--wx-blue-light)" />
      <rect x="37" y="16" width="22" height="8" fill="#C9D3E6" />
      <rect x="37" y="24" width="22" height="46" fill="url(#wo-pen)" />
      <path d="M44 24v46" stroke="#fff" strokeOpacity=".5" strokeWidth="4" />
      <path d="M37 70h22L48 92z" fill="#fff" />
      <path d="M44 84h8l-4 8z" fill="#1B2233" />
    </g>
  ),
  clip: (
    <>
      <G id="wo-clip" a="var(--wx-blue-light)" b="var(--wx-blue)" />
      <rect x="18" y="16" width="60" height="70" rx="12" fill="url(#wo-clip)" />
      <rect x="26" y="26" width="44" height="52" rx="6" fill="#F8FBFF" />
      <rect x="34" y="9" width="28" height="16" rx="7" fill="#1B2A44" />
      <path d="m32 43 4 4 7-8M32 63l4 4 7-8" fill="none" stroke="var(--wx-blue)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 43h13M50 63h13" stroke="#B9C6DA" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  chart: (
    <>
      <G id="wo-ch" a="#8FBAFF" b="#3E73C4" />
      <rect x="12" y="14" width="72" height="68" rx="16" fill="#F3F7FF" />
      <rect x="25" y="50" width="12" height="20" rx="4" fill="url(#wo-ch)" />
      <rect x="42" y="38" width="12" height="32" rx="4" fill="url(#wo-ch)" />
      <rect x="59" y="26" width="12" height="44" rx="4" fill="url(#wo-ch)" />
    </>
  ),
  cap: (
    <>
      <G id="wo-cap" a="#5B86D6" b="#1E3A73" />
      <path d="M24 46v22c0 8 48 8 48 0V46z" fill="#16294F" />
      <path d="M48 20 92 41 48 62 4 41z" fill="url(#wo-cap)" />
      <path d="M48 20 92 41l-44 4z" fill="#fff" fillOpacity=".14" />
      <path d="M48 41 80 47v22" fill="none" stroke="var(--wx-blue-light)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="80" cy="73" r="6" fill="var(--wx-blue-light)" />
    </>
  ),
  star: (
    <>
      <G id="wo-star" a="#fff" b="var(--wx-blue-light)" />
      <path d="m48 12 11 23 25 4-18 18 4 25-22-12-22 12 4-25-18-18 25-4z" fill="url(#wo-star)" stroke="url(#wo-star)" strokeWidth="10" strokeLinejoin="round" />
      <path d="M36 36c-6 1-10 2-13 4" stroke="#fff" strokeOpacity=".9" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  plane: (
    <>
      <path d="M8 46 88 10 66 84 46 60z" fill="#F7FAFF" />
      <path d="M88 10 46 60l-2 24 10-15z" fill="#A9C4EE" />
      <path d="M8 46 88 10 36 54z" fill="#fff" />
    </>
  ),
  lens: (
    <>
      <G id="wo-lens" a="var(--wx-blue-light)" b="var(--wx-blue-text)" />
      <path d="m60 60 22 22" stroke="var(--wx-blue-text)" strokeWidth="15" strokeLinecap="round" />
      <circle cx="40" cy="40" r="26" fill="#CFE2FF" fillOpacity=".5" stroke="url(#wo-lens)" strokeWidth="10" />
      <path d="M27 38a14 14 0 0 1 12-12" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
};

export default function ResearchArt({ kind, size = 84 }: { kind: ResearchObject; size?: number }) {
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} aria-hidden>
      {ART[kind]}
    </svg>
  );
}
