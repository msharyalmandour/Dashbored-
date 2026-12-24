/* ويسي بالبكسل: مرسوم حرف حرف على شبكة 24×24. كل حرف لون، والنقطة شفافة.
   كل حركة قائمة لقطات، واللقطة طبقات فوق بعض. */
export type Act = "idle" | "wave" | "write" | "search" | "walk" | "cheer" | "think" | "carry" | "coffee" | "look" | "run" | "laugh";

export const INKS: Record<string, string> = {
  O: "#FF6A00", o: "#D94F00", y: "#FFB066", K: "#14171F", k: "#4A5160", S: "#F0BE8E", s: "#D79C68", B: "#3A2217",
  W: "#FFF9F0", w: "#D9D3CB", H: "#8A5A3A", P: "#2F6BFF", M: "#5B9DFF", Y: "#9CC4FF", R: "#2F6BFF", L: "#7AA8FF", G: "#C9E0FF",
};

type Layer = [x: number, y: number, rows: string[]];
export type Frame = Layer[];

/** الراس: 12 سطر، يبدأ من (4،3) */
const HEAD = [
  "....OOOOOOO.....",
  "...OyOOyOOyOO...",
  "..OOOOyOOyOOOo..",
  "..KKKKKKKKKKK...",
  "..kKKKKKKKKKk...",
  ".OOSSSSSSSSSOo..",
  ".OySSKSSSKSSOo..",
  ".OOSSKSSSKSSyo..",
  ".OOSSSSsSSSSOo..",
  ".OyBSBBBBBSBOo..",
  ".OOBBBSSSBBByo..",
  ".OOOBBBBBBBOOo..",
];
const DRAPE = ["OOyOOWWWWWOOyOo.", ".OO.WWWWWWW.Oo.."];
const BODY = ["...WWWWWWWWw....", "...WWWWWWWWw....", "...WWWWWWWWw....", "...WWWWWWWWw...."];
const look = (dx: number): Layer[] => [[7, 9, ["SSSSSSSSS"]], [7, 10, ["SSSSSSSSS"]], [9 + dx, 9, ["K...K"]], [9 + dx, 10, ["K...K"]]];

const head = (dy = 0): Layer => [4, 3 + dy, HEAD];
const torso = (dy = 0): Layer[] => [[4, 15 + dy, DRAPE], [4, 17 + dy, BODY]];
const feet: Layer = [7, 21, ["HH....HH"]];
const stepA: Layer = [6, 21, ["HH.....HH"]];
const stepB: Layer = [9, 21, ["HH.HH"]];
const armR = (dy = 0): Layer => [5, 17 + dy, ["ww", "SS"]];
const armL = (dy = 0): Layer => [16, 17 + dy, ["ww", "SS"]];
const upL: Layer = [17, 10, [".SS.", ".ww.", ".ww.", "ww..", "ww.."]];
const upL2: Layer = [17, 11, ["...SS", "..ww.", ".ww..", "ww..."]];
const upR: Layer = [3, 14, ["SS..", ".ww.", "..ww"]];
const base = (dy = 0): Frame => [feet, ...torso(dy), armR(dy), armL(dy), head(dy)];
const blink = (f: Frame, dy = 0): Frame => [...f, [7, 9 + dy, ["SSSSSSSSS"]], [8, 10 + dy, ["kk..kk"]]];

const still = base();
const paper = (n: number): Layer[] => [[12, 16, ["LLLLLLL", "LWWWWWL", "LWWWWWL", "LWWWWWL", "LLLLLLL"]], ...Array.from({ length: n }, (_, i): Layer => [13 + (i % 5), 17 + Math.floor(i / 5) * 2, ["k"]])];
const pen = (x: number, y: number): Layer => [x, y, [".RY", ".Y.", "K.."]];
const lens = (x: number, y: number): Layer => [x, y, [".PPP.", "PGWGP", "PGGGP", ".PPP.", "...KK"]];
const folder = (dy: number): Layer => [6, 16 + dy, ["YYY......", "YYYYYYYYY", "YLLLLLLLY", "SYYYYYYYS"]];
const cup = (dy: number): Layer => [16, 16 + dy, ["WWW.", "RRRR", "RRRR", "SSS."]];
const spark = (k: number): Layer[] => (k ? [[2, 6, ["Y"]], [20, 4, ["M"]], [21, 10, ["R"]], [4, 2, ["P"]]] : [[1, 9, ["M"]], [19, 7, ["Y"]], [21, 13, ["P"]], [6, 1, ["R"]]]);
const jump = (dy: number, k: number): Frame => [[8, 21 + dy, ["HH..HH"]], ...torso(dy), [2, 14 + dy, upR[2]], [17, 14 + dy, ["..SS", ".ww.", "ww.."]], head(dy), ...spark(k)];
const dots = (n: number): Layer[] => Array.from({ length: n }, (_, i): Layer => [17 + i * 2, 3 - (i % 2), ["G"]]);

/** يجري: رجل قدام ورجل ورا، ويطير بينهم، والشماغ يلحقه */
const tail = (k: number): Layer => [1, 11 + k, ["OO.", ".Oo", "OO."]];
const dash = (k: number): Layer[] => [[0, k ? 16 : 18, ["YY"]], [k ? 1 : 0, k ? 20 : 14, ["M"]]];
const sprint: Frame[] = [
  [[4, 20, ["HH"]], [6, 20, ["ww"]], [14, 20, ["wwHH"]], ...torso(), [3, 16, ["SSw"]], [16, 17, ["wwS"]], tail(0), head(), ...dash(0)],
  [[8, 21, ["HHHH"]], ...torso(1), [5, 18, ["ww", "SS"]], [16, 18, ["ww", "SS"]], tail(1), head(1), ...dash(1)],
  [[5, 19, ["HH"]], [13, 19, ["wwHH"]], ...torso(-1), [16, 15, ["wwS"]], [3, 16, ["Sww"]], tail(-1), head(-1), ...dash(0)],
  [[8, 21, ["HHHH"]], ...torso(1), [5, 18, ["ww", "SS"]], [16, 18, ["ww", "SS"]], tail(0), head(1), ...dash(1)],
];
/** يضحك: عيونه مغمضة لفوق وفمه مفتوح ويهتز */
const ha = (dy: number, k: number): Frame => [feet, ...torso(dy), [5, 16 + dy, ["ww", ".S"]], [15, 16 + dy, ["ww", "S."]], head(dy), [7, 9 + dy, [".K.SSS.K.".replace(/\./g, "S"), "KSKSSSKSK"]], [9, 12 + dy, ["BWWWB", "BRRRB"]], ...spark(k)];

export const ACTS: Record<Act, Frame[]> = {
  idle: [still, still, still, still, still, still, blink(still), still, still, still, base(1), still],
  wave: [still, [feet, ...torso(), armR(), upL, head()], [feet, ...torso(), armR(), upL2, head()], [feet, ...torso(), armR(), upL, head()], [feet, ...torso(), armR(), upL2, head()], [feet, ...torso(), armR(), upL, head()], blink(still), still],
  write: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [feet, ...torso(), armR(), head(), ...look(1), ...paper(n), pen(13 + (n % 5), 14 + Math.floor(n / 5) * 2 + (n % 2))] as Frame),
  search: [-2, -1, 0, 1, 2, 2, 1, 0, -1, -2].map((d) => [feet, ...torso(), armL(), head(), ...look(Math.sign(d)), lens(9 + d * 2, 14)] as Frame),
  walk: [[stepA, ...torso(), [5, 17, ["ww", ".S"]], [16, 17, ["ww", "S."]], head()], base(1).map((l) => (l === feet ? stepB : l)), [stepA, ...torso(), [5, 18, ["ww", "SS"]], [16, 16, ["ww", "SS"]], head()], base(1).map((l) => (l === feet ? stepB : l))],
  cheer: [base(1), jump(-1, 0), jump(-3, 1), jump(-3, 0), jump(-1, 1), base(1), jump(-2, 0), jump(-3, 1), jump(-1, 0), base(1), still, blink(still)],
  think: [0, 1, 2, 3, 3, 0].map((n) => [feet, ...torso(), armR(), [13, 14, ["SS", "ww", "ww"]], head(), ...look(1), ...dots(n)] as Frame),
  carry: [[stepA, ...torso(), head(), folder(0)], [stepB, ...torso(1), head(1), folder(1)], [stepA, ...torso(), head(), folder(0)], [stepB, ...torso(1), head(1), folder(1)], blink([feet, ...torso(), head(), folder(0)])],
  run: sprint,
  laugh: [ha(0, 0), ha(1, 0), ha(0, 0), ha(1, 1), ha(0, 1), ha(1, 1), ha(0, 0), ha(1, 0)],
  look: [still, still, [...still, ...look(-1)], [...still, ...look(-1)], still, [...still, ...look(1)], [...still, ...look(1)], blink(still)],
  coffee: [[...still, cup(0), [17, 14, ["G"]]], [...still, cup(0), [18, 13, ["G"]]], [...still, cup(-1), [17, 12, ["G"]]], [...blink(still), cup(-4)], [...blink(still), cup(-4)], [...still, cup(0), [18, 13, ["G"]]]],
};

/** وهو فاضي: يرمش، يتلفّت، يتنفس. اللي بيده شي (قلم، عدسة، كوب) يكمل شغله هو */
export const REST: Frame[][] = [[still, blink(still), blink(still), still], [still, still, blink(still), still, blink(still), still], [base(1), base(1), still], ACTS.look];
export const FREE: Act[] = ["idle", "wave", "walk", "cheer", "look"];

export type Ink = { c: string; d: string };
const cache = new Map<Frame, Ink[]>();

/** اللقطة كمسارات: مسار واحد لكل لون */
export function paint(frame: Frame): Ink[] {
  const hit = cache.get(frame);
  if (hit) return hit;
  const px = Array.from({ length: 24 }, () => Array<string>(24).fill("."));
  for (const [x, y, rows] of frame)
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch !== "." && px[y + j]?.[x + i] !== undefined) px[y + j][x + i] = ch;
    }));
  const d: Record<string, string> = {};
  px.forEach((row, y) => {
    for (let x = 0; x < 24; ) {
      const ch = row[x];
      let n = 1;
      while (x + n < 24 && row[x + n] === ch) n++;
      if (ch !== ".") d[ch] = `${d[ch] ?? ""}M${x} ${y}h${n}v1h-${n}z`;
      x += n;
    }
  });
  const out = Object.entries(d).map(([k, v]) => ({ c: INKS[k], d: v }));
  cache.set(frame, out);
  return out;
}
