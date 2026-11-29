"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Report } from "@/lib/api";
import { snapshotReportNav } from "@/lib/report-nav";
import { BookmarkIcon } from "@/components/bookmark-icon";
import { HideIcon } from "@/components/hide-icon";

const STATUS: Record<string, { t: string; c: string }> = {
  parsed: { t: "완료", c: "bg-success-bg text-success-text" },
  pending: { t: "분석중", c: "bg-ink/5 text-ink-muted" },
  parsing: { t: "분석중", c: "bg-primary/10 text-primary" },
  failed: { t: "실패", c: "bg-red-50 text-red-500" },
};
const DOC_TYPE: Record<string, string> = { industry: "산업", company: "기업", news: "뉴스" };
// 문서 타입별 아주 연한 카드 톤 + 배지 색(가독성 해치지 않게 옅게). 메뉴 칩과 색 통일.
const DOC_TONE: Record<string, { card: string; badge: string }> = {
  industry: { card: "bg-violet-50/40", badge: "bg-violet-100 text-violet-700" },
  company: { card: "bg-amber-50/40", badge: "bg-amber-100 text-amber-700" },
  news: { card: "bg-sky-50/50", badge: "bg-sky-100 text-sky-700" },
};
const fmt = (d: string | null) => {
  if (!d) return null;
  const t = new Date(d);
  return `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, "0")}.${String(t.getDate()).padStart(2, "0")}`;
};

// 표형 피드(홈) 열 정의. 헤더(page)와 행(ReportCard/PublicCard layout="row")이 같은 값을 쓴다.
// 모바일: 발간 | 제목 | 액션. sm 이상: 발간 | 분류 | 제목·요약 | 산업 | 상태·액션
export const FEED_ROW_GRID =
  "grid-cols-[72px_minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[84px_44px_minmax(0,1fr)_150px_104px]";

// 피드 카드: AI 제목·요약·산업태그·발간일·상태 + 책갈피/숨김(복원)/삭제.
// layout="row" 는 홈 표형 피드의 한 행(같은 데이터·액션, 모양만 다름).
export function ReportCard({
  report,
  onDelete,
  variant = "all",
  onRemoved,
  layout = "card",
}: {
  report: Report;
  onDelete?: (id: string) => void;
  variant?: "all" | "bookmarks" | "hidden";
  onRemoved?: (id: string) => void;
  layout?: "card" | "row";
}) {
  const s = STATUS[report.parseStatus] ?? STATUS.pending;
  // 발간일은 업로드일로 폴백하지 않는다(없으면 "발간 -"). 폴백하면 업로드일을 발간일로 오인함.
  const pubDate = fmt(report.pubDate);
  const processing = report.parseStatus === "pending" || report.parseStatus === "parsing";
  const [bm, setBm] = useState(!!report.bookmarked);
  const [busy, setBusy] = useState(false);

  async function toggleBookmark(e: React.MouseEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (bm) {
        await api.unbookmarkReport(report.id);
        setBm(false);
        if (variant === "bookmarks") onRemoved?.(report.id);
      } else {
        await api.bookmarkReport(report.id);
        setBm(true);
      }
    } finally {
      setBusy(false);
    }
  }
  async function hideOrRestore(e: React.MouseEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (variant === "hidden") await api.unhideReport(report.id);
      else await api.hideReport(report.id);
      onRemoved?.(report.id);
    } finally {
      setBusy(false);
    }
  }

  const tone = report.docType ? DOC_TONE[report.docType] : undefined;
  const title = processing ? (report.title ?? "분석 중...") : (report.title ?? "제목 없음");
  const typeBadge = report.docType && (
    <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] ${tone?.badge ?? "bg-ink/5 text-ink-muted"}`}>
      {DOC_TYPE[report.docType] ?? report.docType}
    </span>
  );
  const industryTags = (report.industries ?? []).map((i) => (
    <span key={i.id} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
      {i.name}
    </span>
  ));

  if (layout === "row") {
    return (
      <div data-report-id={report.id} className={`group relative grid ${FEED_ROW_GRID} items-start border-b border-line px-2 py-2.5 transition hover:bg-bg`}>
        {/* 행 전체 클릭 = 상세. 액션 버튼은 z-10 으로 위에 올림 */}
        <Link href={`/reports/${report.id}`} onClick={snapshotReportNav} aria-label={title} className="absolute inset-0" />
        <span className="pt-0.5 font-mono text-xs tabular-nums text-ink-sub">{pubDate ?? "-"}</span>
        <span className="hidden pt-0.5 sm:block">{typeBadge}</span>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 sm:hidden">{typeBadge}</span>
            <span className="truncate text-[13px] font-semibold">{title}</span>
            {report.dupOf && (
              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700" title="이미 올린 리포트와 내용이 거의 같아요">
                유사중복
              </span>
            )}
          </div>
          {report.summary && <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{report.summary}</p>}
          {industryTags.length > 0 && <div className="mt-1 flex flex-wrap gap-1 sm:hidden">{industryTags}</div>}
        </div>
        <div className="hidden flex-wrap gap-1 sm:flex">{industryTags}</div>
        <div className="relative z-10 flex items-center justify-end gap-2.5 pt-0.5">
          {report.parseStatus !== "parsed" &&
            (report.parseStatus === "failed" ? (
              <span title={s.t}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </span>
            ) : (
              <span title={s.t} className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            ))}
          {onDelete && (
            <button
              onClick={(e) => {
                e.preventDefault();
                if (confirm("이 리포트를 삭제할까요?")) onDelete(report.id);
              }}
              className="hidden text-[11px] text-ink-muted hover:text-red-500 group-hover:inline"
            >
              삭제
            </button>
          )}
          <button
            onClick={toggleBookmark}
            disabled={busy}
            title={bm ? "저장 해제" : "저장"}
            className={`leading-none transition ${bm ? "" : "text-ink-muted opacity-40 hover:opacity-100"}`}
          >
            <BookmarkIcon filled={bm} />
          </button>
          <button onClick={hideOrRestore} disabled={busy} title={variant === "hidden" ? "다시 표시" : "숨김"} className="text-ink-muted hover:text-ink">
            <HideIcon slashed={variant !== "hidden"} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-report-id={report.id}
      className={`group relative rounded-card shadow-card transition hover:ring-1 hover:ring-primary/30 ${tone?.card ?? "bg-card"}`}
    >
      <Link href={`/reports/${report.id}`} onClick={snapshotReportNav} className="block p-4 pr-12">
        <div className="flex items-center gap-2">
          {report.docType && (
            <span className={`rounded px-1.5 py-0.5 text-[11px] ${tone?.badge ?? "bg-ink/5 text-ink-muted"}`}>
              {DOC_TYPE[report.docType] ?? report.docType}
            </span>
          )}
          {report.dupOf && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-700" title="이미 올린 리포트와 내용이 거의 같아요">
              유사중복
            </span>
          )}
          <span className="truncate font-semibold">
            {processing ? (report.title ?? "분석 중...") : (report.title ?? "제목 없음")}
          </span>
          {report.parseStatus !== "parsed" && (
            <span className="ml-auto shrink-0" title={s.t}>
              {report.parseStatus === "failed" ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <span className="block h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              )}
            </span>
          )}
        </div>
        {report.summary && <p className="mt-1 line-clamp-2 text-sm text-ink-sub">{report.summary}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
          {(report.industries ?? []).map((i) => (
            <span key={i.id} className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
              {i.name}
            </span>
          ))}
          <span>발간 {pubDate ?? "-"}</span>
        </div>
      </Link>

      {/* 저장(책갈피): 우상단 */}
      <button
        onClick={toggleBookmark}
        disabled={busy}
        title={bm ? "저장 해제" : "저장"}
        className={`absolute right-3 top-3 leading-none transition ${bm ? "" : "text-ink-muted opacity-40 hover:opacity-100"}`}
      >
        <BookmarkIcon filled={bm} />
      </button>
      {/* 숨김/복원 + 삭제: 우하단(저장과 분리) */}
      <div className="absolute bottom-3 right-3 flex items-center gap-3">
        {onDelete && (
          <button
            onClick={(e) => {
              e.preventDefault();
              if (confirm("이 리포트를 삭제할까요?")) onDelete(report.id);
            }}
            className="hidden text-xs text-ink-muted hover:text-red-500 group-hover:block"
          >
            삭제
          </button>
        )}
        <button
          onClick={hideOrRestore}
          disabled={busy}
          title={variant === "hidden" ? "다시 표시" : "숨김"}
          className="text-ink-muted hover:text-ink"
        >
          <HideIcon slashed={variant !== "hidden"} />
        </button>
      </div>
    </div>
  );
}
