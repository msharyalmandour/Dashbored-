import WLogo from "./WLogo";

/* شاشة التحميل الطويل (البرومبت v3 القسم ٢): على الأسود، WE وSYNC بأزرق ويسنك يتحركون عكس بعض ويرجعون يتقابلون،
   وتحتها سطر واحد يقول وش يسوي ويسي («ويسي يقرأ الروبرك…»).
   للتحميل الكامل وشغل ويسي الطويل بس. التحميل الصغير = هيكل (skeleton). */
export default function BrandLoader({ status, fixed = true }: { status: string; fixed?: boolean }) {
  return (
    <div className={fixed ? "bl-load bl-load--fixed" : "bl-load"} role="status" aria-live="polite">
      <WLogo tone="bare" state="loading" size={88} className="bl-load__mark" />
      <p key={status} className="bl-load__line">
        {status}
      </p>
    </div>
  );
}
