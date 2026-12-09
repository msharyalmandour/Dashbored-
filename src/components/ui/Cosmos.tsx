import "../../styles/cosmos.css";

/** خلفية كونية متحركة (مستوحاة من شاشة اشتراك TradingView — طلب المالك 2026-12-09):
    دوّامة ناعمة تدور ببطء حول «عين» داكنة، بألوان القاعدة (برتقالي + كحلي + أسود). بدون نجوم ولا لمعات، وبدون بنفسجي.
    تتوقف مع «قلّل الحركة». ضعها داخل حاوية position:relative. */
export default function Cosmos({ className = "" }: { className?: string }) {
  return (
    <div className={`cosmos ${className}`} aria-hidden>
      <i className="cosmos-swirl" />
      <i className="cosmos-swirl b" />
      <i className="cosmos-eye" />
      <i className="cosmos-grain" />
    </div>
  );
}
