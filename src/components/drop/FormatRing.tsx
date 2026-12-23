import { Camera, FileSpreadsheet, FileText, Image, Link2, Table2, Type } from "lucide-react";

const TILES = [
  { t: "PDF", c: "var(--wx-blue)", icon: FileText },
  { t: "Word", c: "var(--wx-blue-deep)", icon: Type },
  { t: "Excel", c: "var(--wx-blue)", icon: FileSpreadsheet },
  { t: "JPG", c: "var(--wx-blue-deep)", icon: Image },
  { t: "CSV", c: "var(--wx-blue)", icon: Table2 },
  { t: "URL", c: "var(--wx-blue-deep)", icon: Link2 },
  { t: "HEIC", c: "var(--wx-blue)", icon: Camera },
  { t: "TXT", c: "var(--wx-blue-deep)", icon: FileText },
];

/** كل صيغة نقبلها، بحلقة تلف لفة وحدة وتثبت */
export default function FormatRing() {
  return (
    <div className="fr">
      {TILES.map(({ t, c, icon: Icon }, i) => (
        <span key={t} style={{ "--a": `${i * 45}deg`, background: c } as React.CSSProperties}>
          <i><Icon size={24} /><b dir="ltr">{t}</b></i>
        </span>
      ))}
    </div>
  );
}
