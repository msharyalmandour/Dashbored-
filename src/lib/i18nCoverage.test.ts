import { describe, expect, it } from "vitest";
// @ts-expect-error — سكربت node بدون أنواع
import { coverage, extractKeys } from "../../scripts/i18n-coverage.mjs";

/** عدد النصوص العربية بدون ترجمة إنجليزية. المرحلة ٢ ثبتته، والمرحلة ١٣ نزلته (ترجمنا نصوص المساهمة).
    الرقم ما يزيد: أي نص جديد لازم ينضاف له ترجمة في src/i18n/en/. ولما تترجمون، نزّلوا الرقم. */
const MAX_MISSING = 1635;

describe("i18n coverage", () => {
  it("reads Arabic strings inside tr/trx/tre/trxe only", () => {
    const keys = extractKeys(`tr("مرحبًا"); trx('أهلًا {0}', x); tre("Hello"); foo("لا"); tr(\`سطر \${a}\`)`);
    expect(keys).toEqual(["مرحبًا", "أهلًا {0}"]);
  });

  it("does not add untranslated strings", () => {
    const { missing } = coverage();
    expect(missing.size).toBeLessThanOrEqual(MAX_MISSING);
  });
});
