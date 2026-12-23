import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import PixelSky from "../wesychat/PixelSky";
import PixelWesy from "../brand/PixelWesy";
import { Melt } from "../brand/PixelGift";
import PopCard from "../ui/PopCard";
import { JOKES, deck } from "../../lib/wesyPal";
import { tr } from "../../lib/i18n";

type Mode = "hi" | "joke" | "calm" | "game";

/** كرت السوالف: نكتة، نفَس، أو لعبة نص دقيقة. بدون أي إدخال وما يحفظ وش اختاروا */
export default function PalCard({ onClose, onRest, chat }: { onClose: () => void; onRest: () => void; chat: ReactNode }) {
  const [mode, setMode] = useState<Mode>("hi");
  const back = <button type="button" className="pc-no" onClick={() => setMode("hi")}>{tr("شي ثاني")}</button>;
  if (mode === "joke") return <Joke onClose={onClose} back={back} />;
  if (mode === "calm") return <Breathe onClose={onClose} back={back} />;
  if (mode === "game") return <Game onClose={onClose} back={back} />;
  return (
    <PopCard key="hi" onClose={onClose} title={tr("هلا! وش جوّكم اليوم؟")} art={<Stage />} act="wave" className="pal-c">
      <div className="pal-ops">
        <button type="button" onClick={() => setMode("joke")}>{tr("ضحّكني")}</button>
        <button type="button" onClick={() => setMode("calm")}>{tr("أبي أهدى")}</button>
        <button type="button" onClick={() => setMode("game")}>{tr("نلعب شوي")}</button>
        {chat}
      </div>
      <div className="pc-a"><button type="button" className="pc-no" onClick={onRest}>{tr("خلّك مرتاح اليوم، لا تجري")}</button></div>
    </PopCard>
  );
}

const Stage = ({ children }: { children?: ReactNode }) => (
  <span className="gf pal-st">
    <PixelSky full deep className="gf-sky" />
    <Melt />
    {children}
  </span>
);

function Joke({ onClose, back }: { onClose: () => void; back: ReactNode }) {
  const draw = useRef(deck(JOKES));
  const [[ask, hit], setJoke] = useState(() => draw.current()());
  const [told, setTold] = useState(false);
  useEffect(() => {
    setTold(false);
    const t = window.setTimeout(() => setTold(true), 1900);
    return () => clearTimeout(t);
  }, [ask]);
  return (
    <PopCard onClose={onClose} title={ask} art={<Stage />} act={told ? "laugh" : "look"} className="pal-c" actions={<><button type="button" className="pc-go" onClick={() => setJoke(draw.current()())}>{tr("وحدة ثانية")}</button>{back}</>}>
      <p className="pal-hit" aria-live="polite">{told ? <span key={hit}>{hit}</span> : <i aria-hidden><b /><b /><b /></i>}</p>
    </PopCard>
  );
}

const BREATH: { ms: number; say: () => string; big: boolean }[] = [
  { ms: 4000, say: () => tr("خذوا نفَس"), big: true },
  { ms: 2000, say: () => tr("امسكوه"), big: true },
  { ms: 6000, say: () => tr("طلّعوه على مهل"), big: false },
];
const ROUNDS = 3;

function Breathe({ onClose, back }: { onClose: () => void; back: ReactNode }) {
  const [n, setN] = useState(-1);
  const done = n >= BREATH.length * ROUNDS;
  const now = BREATH[Math.max(0, n) % BREATH.length];
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setN((v) => v + 1), n < 0 ? 900 : now.ms);
    return () => clearTimeout(t);
  }, [n, done, now.ms]);
  return (
    <PopCard
      onClose={onClose}
      title={done ? tr("أحسن كذا؟") : n < 0 ? tr("نتنفس سوا") : now.say()}
      text={done ? tr("لو الضغط طوّل معكم، كلّموا أحد ترتاحون له. ما تشيلونها لحالكم.") : tr("نفَس {0} من {1}", Math.min(ROUNDS, Math.floor(Math.max(0, n) / BREATH.length) + 1), ROUNDS)}
      art={<Stage><span className="pal-air" data-big={(!done && n >= 0 && now.big) || undefined} style={{ "--t": `${n < 0 ? 600 : now.ms}ms` } as CSSProperties} /></Stage>}
      act={done ? "cheer" : "idle"}
      className="pal-c calm"
      actions={<>{done && <button type="button" className="pc-go" onClick={() => setN(-1)}>{tr("مرة ثانية")}</button>}{back}</>}
    />
  );
}

const SECONDS = 20;
type Spot = { x: number; y: number; flip: boolean };

function Game({ onClose, back }: { onClose: () => void; back: ReactNode }) {
  const [left, setLeft] = useState(SECONDS);
  const [hits, setHits] = useState(0);
  const [at, setAt] = useState<Spot>({ x: 50, y: 46, flip: false });
  const over = left <= 0;
  useEffect(() => {
    if (over) return;
    const t = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [left, over]);
  useEffect(() => {
    if (over) return;
    const move = () => setAt((p) => {
      const x = 14 + Math.random() * 72;
      return { x, y: 24 + Math.random() * 44, flip: x < p.x };
    });
    // كل ما مسكوه صار أسرع
    const t = window.setInterval(move, Math.max(620, 1150 - hits * 40));
    move();
    return () => clearInterval(t);
  }, [hits, over]);
  return (
    <PopCard
      onClose={onClose}
      title={over ? (hits ? tr("مسكتوني {0} مرات!", hits) : tr("ما مسكتوني!")) : tr("امسكوني!")}
      text={over ? tr("تعبت من الركض، وأنتم ارتحتوا شوي. نرجع للبحث؟") : tr("اضغطوا عليّ وأنا أجري. باقي {0} ثانية.", left)}
      act="laugh"
      className={`pal-c game${over ? " over" : ""}`}
      art={
        <Stage>
          <b className="pal-n" key={hits} aria-hidden>{hits}</b>
          {!over && (
            <button type="button" className="pal-run" style={{ left: `${at.x}%`, top: `${at.y}%` }} onPointerDown={() => setHits((h) => h + 1)} onKeyDown={(e) => e.key === "Enter" && setHits((h) => h + 1)} aria-label={tr("امسكوا ويسي")}>
              <span style={at.flip ? { transform: "scaleX(-1)" } : undefined}><PixelWesy act="run" size={92} loop /></span>
            </button>
          )}
        </Stage>
      }
      actions={<>{over && <button type="button" className="pc-go" onClick={() => (setHits(0), setLeft(SECONDS))}>{tr("مرة ثانية")}</button>}{back}</>}
    />
  );
}
