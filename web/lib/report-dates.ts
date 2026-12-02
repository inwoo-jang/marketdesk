// 발간일·업로드일 표시와 발간일순 정렬. 화면마다 흩어져 있던 규칙을 한곳에 모아 테스트한다(report-dates.test.ts).
// 원칙: 업로드일(createdAt)을 발간일(pubDate) 자리에 쓰지 않는다. 발간일이 없으면 "미확인"으로 두고,
// 업로드일을 보여 줄 때는 업로드일이라고 밝힌다.

export type DatedItem = { pubDate: string | null; createdAt: string | null };

export const PUB_DATE_MISSING = "발간일 미확인";

const day = (iso: string) => {
  const t = new Date(iso);
  return `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, "0")}.${String(t.getDate()).padStart(2, "0")}`;
};
const time = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

/** 표형 피드의 발간 열(좁은 칸). */
export const pubDateCell = (pubDate: string | null) => (pubDate ? day(pubDate) : "미확인");

/** 카드·상세의 발간일 문구. */
export const pubDateText = (pubDate: string | null) => (pubDate ? `발간 ${day(pubDate)}` : PUB_DATE_MISSING);

/** 발간일순(최신 먼저). 발간일 미확인 문서는 발간일 있는 문서 뒤에, 그 안에서는 업로드 최신순. */
export function compareByPubDateDesc(a: DatedItem, b: DatedItem) {
  if (a.pubDate && b.pubDate) return time(b.pubDate) - time(a.pubDate);
  if (a.pubDate || b.pubDate) return a.pubDate ? -1 : 1;
  return time(b.createdAt) - time(a.createdAt);
}

/** 알림 날짜. short=벨(월.일), 아니면 알림 페이지(연.월.일). 발간일이 없으면 "업로드"를 붙인다. */
export function notificationDateLabel(n: DatedItem, short = false) {
  const iso = n.pubDate ?? n.createdAt;
  if (!iso) return "";
  const d = new Date(iso);
  const text = short ? `${d.getMonth() + 1}.${d.getDate()}` : `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  return n.pubDate ? text : `업로드 ${text}`;
}
