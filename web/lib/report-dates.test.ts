// 발간일 회귀 테스트. 모델 출력은 worker/test/fixtures/pubdate/expected.json 의 fixedModel 로 고정한다.
// 여기서 확인하는 것은 "제품이 결과를 안전하게 표시하는가"이고, "AI가 날짜를 찾았는가"는 확인하지 않는다.
// 실행: pnpm --filter @reportlens/web test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareByPubDateDesc, notificationDateLabel, pubDateCell, pubDateText, type DatedItem } from "./report-dates";

type Fixture = { file: string; fixedModel: { pub_date: string | null }; uploadedAt: string };
const { documents } = JSON.parse(
  readFileSync(new URL("../../worker/test/fixtures/pubdate/expected.json", import.meta.url), "utf8"),
) as { documents: Fixture[] };

// 워커는 모델의 pub_date 를 reports.pub_date 에 그대로 저장하고, 업로드 시각은 created_at 이 된다.
const stored = documents.map((d) => ({ file: d.file, pubDate: d.fixedModel.pub_date, createdAt: d.uploadedAt }));
const [dated, noDate, otherDate] = stored;

test("발간일이 있는 문서는 발간일을 표시한다", () => {
  assert.equal(pubDateCell(dated.pubDate), "2026.05.12");
  assert.equal(pubDateText(dated.pubDate), "발간 2026.05.12");
});

test("발간일이 없으면 '발간일 미확인'으로 표시하고 업로드일로 채우지 않는다", () => {
  for (const r of [noDate, otherDate]) {
    assert.equal(pubDateText(r.pubDate), "발간일 미확인");
    assert.equal(pubDateCell(r.pubDate), "미확인");
    assert.ok(!pubDateText(r.pubDate).includes("2026.11"), "업로드일이 발간일 자리에 나오면 안 된다");
  }
});

test("발간일순 정렬: 발간일이 있는 문서가 먼저, 미확인 문서는 뒤에 업로드순으로", () => {
  const order = [...stored].sort(compareByPubDateDesc).map((r) => r.file);
  assert.deepEqual(order, ["a-dated-cover.pdf", "c-other-date-only.pdf", "b-no-date.pdf"]);
});

test("발간일순 정렬: 발간일 미확인 문서가 최근에 올라와도 발간일 있는 문서를 앞지르지 않는다", () => {
  const older: DatedItem = { pubDate: "2024-01-02", createdAt: "2024-01-03T00:00:00.000Z" };
  const fresh: DatedItem = { pubDate: null, createdAt: "2026-12-01T00:00:00.000Z" };
  assert.deepEqual([fresh, older].sort(compareByPubDateDesc), [older, fresh]);
});

test("알림: 발간일이 없으면 날짜 앞에 '업로드'를 붙여 업로드일임을 밝힌다", () => {
  assert.equal(notificationDateLabel(dated), "2026.5.12");
  assert.equal(notificationDateLabel(dated, true), "5.12");
  assert.equal(notificationDateLabel(noDate), "업로드 2026.11.20");
  assert.equal(notificationDateLabel(otherDate, true), "업로드 11.25");
});
