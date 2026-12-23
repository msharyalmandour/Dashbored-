import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanCover, readReply, readRequest, usefulSources } from "../../../supabase/functions/doc-english/lib";
import { englishDoc, englishFileName, isArabicText, latinSigns, numbersKept, translateAll, type Translate } from "./english";
import { toCover } from "../coverInfo";
import { docToHtml } from "./html";
import type { Doc } from "./model";

const dict: Record<string, string> = {
  "معرفة الممرضات بالهذيان": "Nurses' Knowledge of Delirium",
  "بلغت النسبة ٣٨٪ عند 180 ممرضًا.": "The rate was 38% among 180 nurses.",
  "نعم": "Yes",
  "سارة الحربي": "Sara Alharbi",
  "إقرار": "Declaration",
};
const fake: Translate = async (items) => items.map((s) => dict[s] ?? "");

const doc: Doc = {
  title: "معرفة الممرضات بالهذيان",
  rtl: true,
  front: [{ k: "h", level: 3, text: "إقرار" }],
  blocks: [
    { k: "p", text: "بلغت النسبة ٣٨٪ عند 180 ممرضًا.", rtl: true },
    { k: "li", mark: "١.", text: "Already English" },
    { k: "table", cols: ["Name", "Answer"], rows: [["سارة الحربي", "نعم"]] },
  ],
};

describe("English export", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves no Arabic letter anywhere and turns the page left-to-right", async () => {
    const out = await englishDoc(doc, fake);
    const html = docToHtml(out);
    expect(isArabicText(html)).toBe(false);
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain("The rate was 38% among 180 nurses.");
    expect(out.blocks[1]).toMatchObject({ mark: "1.", text: "Already English" });
    expect(englishFileName("معرفة الممرضات بالهذيان.docx", out.title)).toBe("Nurses' Knowledge of Delirium.docx");
  });

  it("rejects a translation that loses a number or keeps Arabic letters", async () => {
    expect(numbersKept("p = 0٫05 لعدد 1,200", "p = 0.05 for 1200")).toBe(true);
    expect(numbersKept("بلغت 38%", "It was 83%")).toBe(false);
    const got = await translateAll(["بلغت 38%", "نص", "نعم"], [], async (items) => items.map((s) => (s === "نعم" ? "Yes" : s === "نص" ? "نص text" : "It was 83%")));
    expect([...got]).toEqual([["نعم", "Yes"]]);
  });

  it("keeps the file and reports what is left when the server fails", async () => {
    const seen = vi.fn();
    vi.stubGlobal("window", { dispatchEvent: (e: CustomEvent) => seen(e.detail) });
    const out = await englishDoc({ title: "T", rtl: false, blocks: [{ k: "p", text: "فقرة ما انترجمت" }] }, async () => { throw new Error("down"); });
    expect(out.blocks[0]).toMatchObject({ text: "فقرة ما انترجمت" });
    expect(seen).toHaveBeenLastCalledWith({ state: "partial", left: 1 });
  });

  it("uses the English names Wesy found", async () => {
    const out = await englishDoc({ title: "T", rtl: false, blocks: [{ k: "p", text: "نورة القحطاني" }] }, fake, [["نورة القحطاني", "Norah Alqahtani"]]);
    expect(out.blocks[0]).toMatchObject({ text: "Norah Alqahtani" });
  });

  it("splits long documents and sends short terms first as a glossary", async () => {
    const calls: { n: number; terms: number }[] = [];
    const long = Array.from({ length: 6 }, (_, i) => `${"فقرة طويلة جدًا ".repeat(100)}${i}`);
    const got = await translateAll(["نعم", ...long], [], async (items, g) => (calls.push({ n: items.join("").length, terms: g.length }), items.map((s) => `Text ${/\d$/.exec(s)?.[0] ?? ""}`)));
    expect(got.size).toBe(7);
    expect(calls[0].terms).toBe(0);
    expect(calls.slice(1).every((c) => c.terms === 1 && c.n <= 4000)).toBe(true);
  });

  it("server side checks the request and orders the reply", () => {
    expect(readRequest({ items: [] })).toBeNull();
    expect(readRequest({ items: ["x".repeat(9001)] })).toBeNull();
    expect(readRequest({ items: ["أ"], glossary: [["a", "b"], "bad"] })).toEqual({ items: ["أ"], glossary: [["a", "b"]] });
    expect(readReply({ items: [{ i: 1, t: " B " }, { i: 9, t: "x" }] }, 2)).toEqual(["", "B"]);
    expect(latinSigns("٢٠٢٦، «نص»؟")).toBe("2026, “نص”?");
  });

  it("Wesy fills the cover from the chat and never invents a number", () => {
    const sources = usefulSources([{ from: "سارة", text: "رقمي ٢٤٠٠٠٠١" }, { from: "ريم", text: "جوالي 0551234567 ورقم الجامعة 2400003" }, { from: "نورة", text: "صباح الخير" }]);
    expect(sources).toHaveLength(2);
    const reply = cleanCover(
      { university: "King Saud University", faculty: "كلية التمريض", course: "NUR 410", program: "", supervisorEn: "Dr. Huda Alomari", members: [
        { name: "سارة", nameEn: "Sara", id: "2400001" },
        { name: "ريم", nameEn: "Reem", id: "0551234567" },
        { name: "نورة", nameEn: "Norah", id: "2400009" },
        { name: "غريب", nameEn: "X", id: "2400003" },
      ] },
      ["سارة", "ريم", "نورة"],
      sources,
    );
    expect(reply.members.map((m) => m.id)).toEqual(["2400001", "", ""]);
    expect(reply.faculty).toBe("");
    const cover = toCover(reply, "د. هدى العمري");
    expect(cover).toMatchObject({ university: "King Saud University", faculty: "Faculty of Nursing", course: "NUR 410", ids: { "سارة": "2400001" } });
    expect(cover.names["د. هدى العمري"]).toBe("Dr. Huda Alomari");
  });
});
