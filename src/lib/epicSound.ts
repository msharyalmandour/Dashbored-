import { isSyncSoundOn } from "./sound";

/* صوت اللحظات الكبيرة، مركّب بالكود (بدون ملف ولا حقوق):
   throwSound: يرمون ملفاتهم ← نفَس يتصاعد، ضربة عميقة عند HIT، ونغمة تفتح مثل النور.
   grantSound: كل شي راح لمكانه ← جرس هادي يقفل النغمة. يطفى من «أصوات اللحظات الكبيرة» بالمزيد. */

/** الضربة بعد كم ثانية: المشهد يمشي عليها */
export const HIT = 1;

type Ctx = BaseAudioContext;
const noise = (c: Ctx, sec: number, shape: (k: number) => number, channels = 1) => {
  const b = c.createBuffer(channels, Math.ceil(c.sampleRate * sec), c.sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * shape(i / d.length);
  }
  return b;
};
/** قاعة كبيرة: صدى ٣ ثواني، ومحدّد عشان ما يفرقع بالسماعات الصغيرة */
function hall(c: Ctx) {
  const out = c.createDynamicsCompressor();
  out.threshold.value = -14;
  out.ratio.value = 6;
  const master = c.createGain();
  master.gain.value = 0.62;
  out.connect(master).connect(c.destination);
  const verb = c.createConvolver();
  verb.buffer = noise(c, 3.2, (k) => (1 - k) ** 2.6, 2);
  const wet = c.createGain();
  wet.gain.value = 0.55;
  verb.connect(wet).connect(out);
  const bus = c.createGain();
  bus.connect(out);
  bus.connect(verb);
  return bus;
}
function tone(c: Ctx, to: AudioNode, type: OscillatorType, f: number, t: number, peak: number, attack: number, len: number, bend?: number, detune = 0) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.detune.value = detune;
  o.frequency.setValueAtTime(f, t);
  if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + len * 0.7);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(to);
  o.start(t);
  o.stop(t + len + 0.05);
}
const bell = (c: Ctx, to: AudioNode, f: number, t: number, v: number) => {
  tone(c, to, "sine", f, t, v, 0.008, 2.4);
  tone(c, to, "sine", f * 2.76, t, v * 0.22, 0.005, 0.9);
};

export function scoreThrow(c: Ctx, t: number) {
  const bus = hall(c);
  const hit = t + HIT;
  // النفَس: هوا يتصاعد ويوقف لحظة قبل الضربة
  const air = c.createBufferSource();
  air.buffer = noise(c, HIT, (k) => k ** 2.2);
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.1;
  band.frequency.setValueAtTime(260, t);
  band.frequency.exponentialRampToValueAtTime(5200, hit - 0.04);
  const ag = c.createGain();
  ag.gain.value = 0.5;
  air.connect(band).connect(ag).connect(bus);
  air.start(t);
  tone(c, bus, "sine", 73.4, t, 0.3, HIT * 0.92, HIT + 0.02, 146.8);
  // الضربة: قاع عميق، وجسم يسمعه الجوال اللي ما عنده باس
  tone(c, bus, "sine", 110, hit, 1, 0.006, 2.1, 36.7);
  tone(c, bus, "triangle", 146.8, hit, 0.5, 0.006, 0.7, 73.4);
  const thud = c.createBufferSource();
  thud.buffer = noise(c, 0.5, (k) => (1 - k) ** 5);
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 900;
  thud.connect(low).connect(bus);
  thud.start(hit);
  // النغمة تفتح: ري كبير واسع، فلتر ينفتح مثل باب نور
  const open = c.createBiquadFilter();
  open.type = "lowpass";
  open.Q.value = 0.8;
  open.frequency.setValueAtTime(280, hit);
  open.frequency.exponentialRampToValueAtTime(3400, hit + 1.3);
  open.frequency.exponentialRampToValueAtTime(700, hit + 4);
  open.connect(bus);
  [73.42, 110, 146.83, 220, 293.66, 329.63, 369.99, 440].forEach((f, i) => {
    for (const d of [-7, 7]) tone(c, open, "sawtooth", f, hit + i * 0.03, 0.085 - i * 0.005, 0.45, 4.1, undefined, d);
  });
  [587.33, 739.99, 880, 1174.66, 1318.51].forEach((f, i) => bell(c, bus, f, hit + 0.5 + i * 0.16, 0.13 - i * 0.012));
}
export function scoreGrant(c: Ctx, t: number) {
  const bus = hall(c);
  tone(c, bus, "sine", 146.83, t, 0.4, 0.02, 1.6, 73.4);
  [293.66, 440, 587.33, 739.99, 1174.66].forEach((f, i) => bell(c, bus, f, t + i * 0.11, 0.2 - i * 0.02));
}

let ctx: AudioContext | null = null;
/** سفاري يحتاج لمسة قبل أي صوت: نجهّزه مع أول لمسة بالموقع */
export function wakeSound() {
  if (!isSyncSoundOn()) return;
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new C();
    if (ctx.state !== "running") void ctx.resume();
  } catch {
    /* الصوت مو متاح — نكمل بهدوء */
  }
}
const last = { throw: -1e9, grant: -1e9 };
function play(kind: "throw" | "grant") {
  if (!isSyncSoundOn() || performance.now() - last[kind] < 3000) return;
  last[kind] = performance.now();
  wakeSound();
  try {
    if (ctx) (kind === "throw" ? scoreThrow : scoreGrant)(ctx, ctx.currentTime + 0.03);
  } catch {
    /* نكمل بدون صوت */
  }
}
export const throwSound = () => play("throw");
export const grantSound = () => play("grant");
