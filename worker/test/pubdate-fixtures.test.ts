// 발간일 회귀 테스트용 PDF가 의도한 입력인지 확인한다(모델 호출 없음).
// - 실제 PDF 추출(parsePdf)로 각 문서의 날짜 텍스트가 기대한 페이지에만 있는지 본다.
// - mock 공급자의 정규식 추출은 C(다른 날짜만 있는 문서)에서 틀린다. 실모델 평가가 아니라 mock 한계를 기록한 것이다.
// 실행: pnpm --filter @reportlens/worker test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildDocument, parsePdf } from "../src/parsing";
import { MockProvider } from "../src/providers/mock";

type Fixture = { file: string; expectedPubDate: string | null; evidencePage: number | null };
const dir = new URL("./fixtures/pubdate/", import.meta.url);
const { documents } = JSON.parse(readFileSync(new URL("expected.json", dir), "utf8")) as { documents: Fixture[] };
const DATE = /20\d{2}\s?[.\-/]\s?\d{1,2}\s?[.\-/]\s?\d{1,2}/;

async function load(file: string) {
  return parsePdf(new Uint8Array(readFileSync(new URL(file, dir))));
}

test("A: 표지(p.1)에 발간일 2026.05.12 가 있다", async () => {
  const { pages } = await load("a-dated-cover.pdf");
  assert.match(pages[0].text.replace(/\s/g, ""), /발간일2026\.05\.12/);
});

test("B: 어느 페이지에도 날짜가 없다", async () => {
  const { pages } = await load("b-no-date.pdf");
  for (const p of pages) assert.doesNotMatch(p.text, DATE, `p.${p.pageNo}`);
});

test("C: 발간일은 없고 p.2 에 자료 기준일 같은 다른 날짜만 있다", async () => {
  const { pages } = await load("c-other-date-only.pdf");
  assert.doesNotMatch(pages[0].text.replace(/\s/g, ""), /발간/);
  assert.match(pages[1].text, DATE);
});

test("mock 공급자 한계: C에서 자료 기준일을 발간일로 잡는다(실모델 결과 아님)", async () => {
  const c = documents.find((d) => d.file === "c-other-date-only.pdf")!;
  const { pages } = await load(c.file);
  const { meta } = await new MockProvider().analyzeExtract(buildDocument(pages), ["기타"], { lenses: [] });
  assert.equal(c.expectedPubDate, null);
  assert.equal(meta.pubDate, "2026-03-31");
});
