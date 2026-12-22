import { Camera, FileSpreadsheet, FileText, Image, Link2, Table2, Type } from "lucide-react";

const TILES = [
  { t: "PDF", c: "#E5484D", icon: FileText },
  { t: "Word", c: "#2F6FDE", icon: Type },
  { t: "Excel", c: "#1F8A5B", icon: FileSpreadsheet },
  { t: "JPG", c: "#C9407F", icon: Image },
  { t: "CSV", c: "#0F7F86", icon: Table2 },
  { t: "URL", c: "#6B4FE0", icon: Link2 },
  { t: "HEIC", c: "#9A6200", icon: Camera },
  { t: "TXT", c: "#4A5160", icon: FileText },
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
