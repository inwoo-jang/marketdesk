# 발간일이 없는 리포트를 업로드일로 표시하지 않기

2026.12.01 · 회귀 테스트와 화면 확인 기록

## AI에 맡긴 단계
업로드한 PDF에서 제목·발간일·요약을 뽑는 일은 모델이 한다(`worker/src/prompts.ts`, `pub_date: 없으면 null`). 워커는 모델이 준 `pub_date`를 `reports.pub_date`에 그대로 저장하고, 업로드 시각은 `created_at`이 된다.

이번 기록은 **제품이 결과를 안전하게 보여 주는가**만 확인한다. 실모델이 날짜를 맞게 찾는지는 평가하지 않았다. 아래 테스트의 모델 출력은 "모델이 올바르게 답했다"고 가정해 고정한 값이다.

## 내가 정한 기준
- 발간일이 없으면 `발간일 미확인`으로 표시한다. 업로드일로 채우지 않는다.
- 업로드일을 보여 줄 때는 `업로드`라고 밝힌다.
- 발간일순 정렬에서 발간일 미확인 문서는 발간일이 있는 문서 뒤에 두고, 그 안에서는 업로드 최신순으로 정렬한다.

## 실패 입력
가상 PDF 3건이다(`worker/test/fixtures/pubdate/`). 기대값과 근거 페이지는 PDF를 만들기 전에 `expected.json`에 적었다.

| 문서 | 내용 | 기대 발간일 | 업로드(테스트용) |
|---|---|---|---|
| A | 표지(p.1)에 `발간일 2026.05.12` | 2026-05-12 | 2026-05-13 |
| B | 날짜 없음 | 없음 | 2026-11-20 |
| C | p.2에 `자료 기준일: 2026.03.31`, `2025.12.31 기준 수주 잔고`만 있음 | 없음 | 2026-11-25 |

수정 전 화면(별도 테스트 DB, 위 고정 출력으로 적재):

- **산업리포트 목록**: 발간일이 없는 C와 B가 업로드일 기준으로 정렬돼, 발간일이 있는 A보다 앞에 놓였다. 카드 문구는 원래부터 `발간 -`라서 업로드일을 찍지는 않았다.
  ![수정 전 산업리포트](pubdate/before-docs-industry.png)
- **알림**: B와 C에 업로드일(2026.11.20, 2026.11.25)이 발간일과 같은 모양으로 표시됐다.
  ![수정 전 알림](pubdate/before-notifications.png)

수정 전 코드로 같은 테스트를 돌린 결과는 1건 통과, 4건 실패였다. 실패 4건은 정렬 2건, 알림 1건, 문구 1건이다. 문구 1건은 `발간 -`를 `발간일 미확인`으로 바꾼 문구 변경이며 버그는 아니었다.

## 바꾼 일
- 흩어져 있던 날짜 규칙을 `web/lib/report-dates.ts`로 모았다: `pubDateCell`, `pubDateText`, `compareByPubDateDesc`, `notificationDateLabel`.
- 발간일순 정렬: 홈 피드(`app/page.tsx`)와 문서 목록(`app/docs/[type]/page.tsx`)에서 `pubDate ?? createdAt` 대신 위 비교 함수를 쓴다.
- 알림 페이지와 알림 벨: 발간일이 없으면 `업로드 11.25`처럼 표시한다.
- 카드와 상세: `발간 -`를 `발간일 미확인`으로 바꿨다. 표형 피드의 좁은 칸에는 `미확인`으로 표시한다.

## 다시 확인한 결과
- `pnpm --filter @reportlens/web test`: 5건 통과
- `pnpm --filter @reportlens/worker test`: 4건 통과
  - PDF 3건의 텍스트가 의도한 입력인지 확인했다.
  - mock 공급자 한계 1건도 기록했다. mock은 정규식으로 본문의 첫 날짜를 잡기 때문에 C에서 자료 기준일 `2026-03-31`을 발간일로 잡는다. 실모델 결과가 아니고, mock은 고치지 않았다.
- `tsc --noEmit`(web, worker): 오류 없음
- 수정 후 화면:
  ![수정 후 산업리포트](pubdate/after-docs-industry.png)
  ![수정 후 알림](pubdate/after-notifications.png)

## 남은 경로 (이번에 고치지 않음)
- **API 기간 필터** `api/src/routes/me.ts`: `COALESCE(pub_date, created_at)`를 쓴다. 그래서 홈의 기본값 '최근 3개월'(발간일순)에서는 발간일이 없는 B와 C는 업로드일 기준으로 포함되고, 5월 발간인 A는 빠진다.
- **산업 페이지 월 묶음** `app/industry/[id]/page.tsx`: 발간일이 없으면 업로드한 달에 묶인다.
- **알림 API 정렬**: 업로드일 대체 기준을 그대로 쓴다. 날짜 앞에 '업로드'를 표시하므로 오인 소지는 줄었다.

## 재현
```bash
# 1) 모델 없는 테스트
pnpm --filter @reportlens/worker test   # PDF 입력 확인 + mock 한계 기록
pnpm --filter @reportlens/web test      # 표시·정렬·알림 규칙

# 2) 화면 확인(기존 개발 DB와 분리)
createdb reportlens_pubdate_test
(cd packages/db && DATABASE_URL=postgres://<사용자>@localhost:5432/reportlens_pubdate_test npx drizzle-kit push --force)
(cd api && DATABASE_URL=postgres://<사용자>@localhost:5432/reportlens_pubdate_test PORT=8797 WEB_ORIGIN=http://localhost:3010 npx tsx src/index.ts)
(cd web && NEXT_PUBLIC_API_URL=http://localhost:8797 npx next dev --turbopack -p 3010)
# /api/auth/dev-login 으로 테스트 계정을 만든 뒤 expected.json 의 fixedModel·uploadedAt 대로
# reports 3건과 알림 3건을 넣고 /docs/industry, /notifications 를 연다. 끝나면 dropdb reportlens_pubdate_test
```

## 한계
- 실모델 추출(AI가 A의 발간일을 찾고 B·C에서 null을 내는지)은 평가하지 않았다. 평가할 때는 같은 PDF 3건으로 따로 실행하고, 이 기록과 섞지 않는다.
- 비용과 성능은 비교하지 않았다.
