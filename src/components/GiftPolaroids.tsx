/** صور بولارويد تنزل وتستقر مايلة فوق كرت الهدية */
export default function GiftPolaroids() {
  return (
    <div className="gp" aria-hidden>
      {["yellow", "purple", "turq", "pink", "mint"].map((k, i) => (
        <span key={k} className={`g${i}`}><img src={`/lux/ph-${k}.webp`} alt="" loading="lazy" decoding="async" /></span>
      ))}
    </div>
  );
}
