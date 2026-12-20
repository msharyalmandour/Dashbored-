import { describe, expect, it } from "vitest";
import { academicToPaperInput, searchAcademic } from "./academicSearch";

const pubmedXml = `<PubmedArticleSet><PubmedArticle>
<MedlineCitation><PMID Version="1">38123456</PMID><Article>
<ArticleTitle>Cognitive overload among nursing students</ArticleTitle>
<Abstract><AbstractText>We surveyed nursing students about cognitive overload during clinical training and found high levels.</AbstractText></Abstract>
<AuthorList><Author><LastName>Tabatabaee</LastName><Initials>SS</Initials></Author><Author><LastName>Saleh</LastName><Initials>B</Initials></Author></AuthorList>
<Journal><JournalIssue><Volume>24</Volume><Issue>1</Issue><PubDate><Year>2024</Year></PubDate></JournalIssue><Title>BMC Medical Education</Title></Journal>
<Pagination><MedlinePgn>664-672</MedlinePgn></Pagination>
</Article></MedlineCitation>
<PubmedData><ArticleIdList><ArticleId IdType="doi">10.1186/s12909-024-05664-z</ArticleId></ArticleIdList></PubmedData>
</PubmedArticle></PubmedArticleSet>`;

const openAlex = {
  results: [
    {
      id: "https://openalex.org/W1",
      doi: "https://doi.org/10.1186/s12909-024-05664-z",
      ids: { pmid: "https://pubmed.ncbi.nlm.nih.gov/38123456" },
      title: "Cognitive overload among nursing students",
      publication_year: 2024,
      authorships: [{ author: { display_name: "Seyed Saleh Tabatabaee" } }],
      primary_location: { source: { display_name: "BMC Medical Education", type: "journal" } },
      biblio: { volume: "24", issue: "1", first_page: "664", last_page: "672" },
      abstract_inverted_index: null,
      cited_by_count: 5,
      type: "article",
    },
    {
      id: "https://openalex.org/W2",
      doi: "https://doi.org/10.1000/other",
      title: "Another nursing study",
      publication_year: 2023,
      authorships: [{ author: { display_name: "Jane Doe" } }],
      primary_location: { source: { display_name: "Nurse Education Today", type: "journal" } },
      biblio: { volume: "120", issue: null, first_page: "10", last_page: "18" },
      abstract_inverted_index: { A: [0], study: [1] },
      cited_by_count: 2,
      type: "article",
    },
  ],
};

const fakeFetch = (failCrossref = false) => async (url: string) => {
  const ok = (body: string) => ({ ok: true, status: 200, text: async () => body });
  if (url.includes("esearch")) return ok(JSON.stringify({ esearchresult: { idlist: ["38123456"] } }));
  if (url.includes("efetch")) return ok(pubmedXml);
  if (url.includes("openalex")) return ok(JSON.stringify(openAlex));
  if (url.includes("crossref")) {
    if (failCrossref) return { ok: false, status: 503, text: async () => "" };
    return ok(JSON.stringify({ message: { items: [] } }));
  }
  throw new Error(`unexpected ${url}`);
};

describe("بحث أكاديمي مباشر داخل المكتبة", () => {
  it("يدمج PubMed/OpenAlex بدون تكرار ويجيب المجلة والمجلد والصفحات وDOI/PMID", async () => {
    const { results, failedSources } = await searchAcademic("cognitive overload nursing", fakeFetch());
    expect(failedSources).toEqual([]);
    expect(results).toHaveLength(2); // نفس الدراسة بالمصدرين = مرة وحدة
    const first = results.find((r) => r.doi === "10.1186/s12909-024-05664-z")!;
    expect(first).toMatchObject({ journal: "BMC Medical Education", volume: "24", issue: "1", pages: "664-672", pmid: "38123456", year: 2024 });
    expect(first.abstract).toContain("cognitive overload");
  });

  it("فشل مصدر واحد ما يطيّح البحث، ويُذكر بصدق", async () => {
    const { results, failedSources } = await searchAcademic("nursing", fakeFetch(true));
    expect(failedSources).toEqual(["Crossref"]);
    expect(results.length).toBeGreaterThan(0);
  });

  it("الاستيراد يحفظ بيانات التوثيق كاملة للمكتبة", async () => {
    const { results } = await searchAcademic("cognitive overload", fakeFetch());
    const input = academicToPaperInput(results[0], "user-1");
    expect(input).toMatchObject({
      doi: "10.1186/s12909-024-05664-z",
      pmid: "38123456",
      journal: "BMC Medical Education",
      volume: "24",
      issue: "1",
      pages: "664-672",
      addedById: "user-1",
      section: "literature-review",
    });
  });

  it("استعلام فارغ = لا طلبات ولا نتائج", async () => {
    const { results } = await searchAcademic("  ", async () => {
      throw new Error("should not fetch");
    });
    expect(results).toEqual([]);
  });
});
