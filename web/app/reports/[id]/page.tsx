"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Report, type EntryFull, type EntryFrame, type Industry, type Lens, type JobRole } from "@/lib/api";
import { loadReportNav } from "@/lib/report-nav";
import { PUB_DATE_MISSING } from "@/lib/report-dates";
import { usePendingPoll } from "@/lib/use-pending-poll";
import { WordLookup } from "@/components/word-lookup";
import { Highlighter } from "@/components/highlighter";
import { MemoLayer } from "@/components/memo";
import { RichNote } from "@/components/rich-note";
import { BookmarkIcon } from "@/components/bookmark-icon";

const DOC_TYPE_LABEL: Record<string, string> = { industry: "산업 리포트", company: "기업 리포트", news: "경제뉴스" };

export default function ReportReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [entry, setEntry] = useState<EntryFull | null>(null);
  const [catalog, setCatalog] = useState<Industry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hlKey, setHlKey] = useState(0);
  const [dupInfo, setDupInfo] = useState<{ id: string; title: string | null } | null>(null);
  const [editingPub, setEditingPub] = useState(false);
  const [pubInput, setPubInput] = useState("");
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  // 목록에서 넘어온 순서 스냅샷 → 이전/다음 리포트
  const [navIds, setNavIds] = useState<string[]>([]);
  useEffect(() => setNavIds(loadReportNav()), []);
  // 목록 복귀 시 이 카드가 중앙에 오도록 마지막으로 본 자료 id 저장(화살표로 바뀌어도 갱신)
  useEffect(() => {
    try {
      sessionStorage.setItem("reportNavCurrent", id);
    } catch {
      // 무시
    }
  }, [id]);
  const navIdx = navIds.indexOf(id);
  const prevId = navIdx > 0 ? navIds[navIdx - 1] : null;
  const nextId = navIdx >= 0 && navIdx < navIds.length - 1 ? navIds[navIdx + 1] : null;
  const contentRef = useRef<HTMLDivElement>(null);

  // 리포트 본문/엔트리만 조회(처리 중 2.5초 폴링이 매번 산업 카탈로그까지 받지 않도록 분리).
  const load = useCallback(async () => {
    const d = await api.reportEntries(id);
    setReport(d.report);
    setEntry(d.entries[0] ?? null);
    setDupInfo(d.dupInfo ?? null);
    setHlKey((k) => k + 1);
    setLoaded(true);
  }, [id]);

  useEffect(() => {
    load().catch(() => setLoaded(true));
  }, [load]);

  // 산업 카탈로그는 자주 안 바뀌므로 1회만.
  useEffect(() => {
    api.industries().then(({ industries }) => setCatalog(industries)).catch(() => {});
  }, []);

  // 처리 중이면 경량 pending-count 만 폴링하다가 완료되면 한 번 다시 불러온다(백오프).
  usePendingPoll(!!report && (report.parseStatus === "pending" || report.parseStatus === "parsing"), () => load().catch(() => {}));

  async function reExtract() {
    await api.reExtract(id).catch((e) => alert(e instanceof Error ? e.message : "실패"));
    await load();
  }
  async function remove() {
    if (!confirm("이 리포트를 삭제할까요? 분석 결과도 함께 삭제됩니다.")) return;
    await api.deleteReport(id);
    router.push("/");
  }
  async function mergeHide() {
    // 유사 중복 병합 = 이 리포트를 숨기고 원본으로 이동
    await api.hideReport(id).catch(() => {});
    router.push(dupInfo ? `/reports/${dupInfo.id}` : "/");
  }
  async function notDup() {
    // 오탐 해제 = dup_of 제거 → 유사중복 표시 사라짐
    await api.notDup(id).catch(() => {});
    setDupInfo(null);
  }
  async function savePubDate() {
    const v = pubInput.trim();
    try {
      await api.setPubDate(id, v || null);
      setEditingPub(false);
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "발간일 저장 실패");
    }
  }
  async function toggleBookmark() {
    if (!report) return;
    setBookmarkBusy(true);
    try {
      if (report.bookmarked) {
        await api.unbookmarkReport(report.id);
        setReport({ ...report, bookmarked: false });
      } else {
        await api.bookmarkReport(report.id);
        setReport({ ...report, bookmarked: true });
      }
    } finally {
      setBookmarkBusy(false);
    }
  }

  if (!loaded) return <main className="p-12 text-ink-muted">불러오는 중...</main>;
  if (!report)
    return (
      <main className="p-12 text-ink-sub">
        리포트를 찾을 수 없어요. <a href="/" className="text-primary">대시보드</a>
      </main>
    );

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      {/* 목록 순서 이전/다음: 콘텐츠 양옆 세로 중앙 고정(크게) */}
      {prevId && (
        <Link
          href={`/reports/${prevId}`}
          replace
          title="이전 자료"
          className="fixed left-2 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line/60 bg-card/50 text-2xl text-ink-sub shadow-card backdrop-blur transition hover:bg-card hover:text-ink print:hidden md:left-4 lg:left-8"
        >
          ‹
        </Link>
      )}
      {nextId && (
        <Link
          href={`/reports/${nextId}`}
          replace
          title="다음 자료"
          className="fixed right-2 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line/60 bg-card/50 text-2xl text-ink-sub shadow-card backdrop-blur transition hover:bg-card hover:text-ink print:hidden md:right-4 lg:right-8"
        >
          ›
        </Link>
      )}

      <div className="flex items-center justify-between">
        <button
          onClick={() => (window.history.length > 1 ? window.history.back() : (window.location.href = "/"))}
          className="text-sm text-ink-sub hover:text-ink"
        >
          ← 목록으로
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={toggleBookmark}
            disabled={bookmarkBusy}
            title={report.bookmarked ? "저장 해제" : "저장"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
              report.bookmarked ? "bg-primary/10 text-primary" : "text-ink-muted hover:bg-bg-deep hover:text-ink"
            }`}
          >
            <BookmarkIcon filled={!!report.bookmarked} className="h-4 w-4" />
            {report.bookmarked ? "저장됨" : "저장"}
          </button>
          {report.parseStatus === "parsed" && (
            <a href={`/reports/${id}/print`} className="text-sm text-primary hover:underline">PDF 내보내기</a>
          )}
          <button onClick={remove} className="text-sm text-ink-muted hover:text-red-500">삭제</button>
        </div>
      </div>
      <div className="mt-3 flex items-start justify-between gap-4">
        <h1 className="text-2xl font-bold">{report.title ?? "리포트"}</h1>
        <StatusBadge status={report.parseStatus} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        {report.docType && <span className="rounded bg-ink/5 px-2 py-0.5">{DOC_TYPE_LABEL[report.docType]}</span>}
        {editingPub ? (
          <span className="inline-flex items-center gap-1">
            <span>발간</span>
            <input
              type="date"
              value={pubInput}
              onChange={(e) => setPubInput(e.target.value)}
              className="rounded border border-line bg-card px-1.5 py-0.5 text-xs outline-none focus:border-primary"
            />
            <button onClick={savePubDate} className="font-medium text-primary hover:underline">저장</button>
            <button onClick={() => setEditingPub(false)} className="text-ink-muted hover:text-ink">취소</button>
          </span>
        ) : (
          <button
            onClick={() => {
              setPubInput(report.pubDate ?? "");
              setEditingPub(true);
            }}
            title="발간일 수정"
            className={`rounded px-2 py-0.5 hover:bg-ink/10 ${report.pubDate ? "bg-ink/5" : "border border-dashed border-line text-ink-sub"}`}
          >
            {report.pubDate ? `발간 ${report.pubDate}` : PUB_DATE_MISSING}
          </button>
        )}
        <span>· 추가 {new Date(report.createdAt).toLocaleDateString("ko-KR")}</span>
        {!report.pubDate && report.fileKey && (
          <span className="text-ink-muted/80" title="원본 파일명(발간일 확인용)">
            · 원본 {report.fileKey.replace(/^[^/]+\/[0-9a-f-]{36}-/, "")}
          </span>
        )}
      </div>

      <IndustryRow report={report} catalog={catalog} onSaved={load} />

      {/* 유사 중복 안내(병합) */}
      {dupInfo && (
        <div className="mt-4 rounded-card border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="font-medium text-amber-800">이미 올린 리포트와 내용이 거의 같아요.</p>
          <p className="mt-0.5 text-amber-700">“{dupInfo.title ?? "기존 리포트"}”</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`/reports/${dupInfo.id}`} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white">
              기존 리포트 보기
            </a>
            <button onClick={mergeHide} className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-sub hover:bg-bg-deep">
              이 리포트 숨기기(병합)
            </button>
            <button onClick={notDup} className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-sub hover:bg-bg-deep">
              유사 아님
            </button>
          </div>
        </div>
      )}

      {report.parseStatus !== "parsing" && <LensEditor report={report} onReanalyze={load} />}

      {report.parseStatus !== "parsed" ? (
        <div className="mt-6 rounded-card bg-card p-8 text-center shadow-card">
          <p className="text-ink-sub">
            {report.parseStatus === "failed" ? "추출 실패." : "분석 중... (처리되면 자동 갱신)"}
          </p>
          <button onClick={reExtract} className="mt-4 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white">
            {report.parseStatus === "failed" ? "다시 분석" : "지금 분석"}
          </button>
        </div>
      ) : entry ? (
        <div ref={contentRef}>
          <AnalysisCard entry={entry} onSaved={load} />
        </div>
      ) : (
        <p className="mt-6 text-ink-sub">분석 결과가 없어요.</p>
      )}

      {report.parseStatus === "parsed" && entry && (
        <>
          <Highlighter reportId={id} rootRef={contentRef} ready={loaded} reloadKey={hlKey} />
          <MemoLayer reportId={id} rootRef={contentRef} ready={loaded} reloadKey={hlKey} />
          <WordLookup targetRef={contentRef} contextText={`${report.title ?? ""} ${entry.frame?.summary ?? ""}`} />
        </>
      )}

      {/* 기사 밑 자유 메모(서식·손글씨) */}
      <div className="mt-10">
        <RichNote scopeType="report" scopeKey={id} title="이 리포트 메모" />
      </div>
    </main>
  );
}

// 렌즈 편집 + 다시 분석: 원문이 서버에 보존되므로 렌즈(취업/투자)·직무를 바꿔 재요약 가능.
function LensEditor({ report, onReanalyze }: { report: Report; onReanalyze: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Lens[]>([]);
  const [enabled, setEnabled] = useState<string[]>([]);
  const [jobRoles, setJobRoles] = useState<JobRole[]>([]);
  const [sel, setSel] = useState<string[]>(report.requestedLenses ?? []);
  const [job, setJob] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    Promise.all([api.lenses(), api.jobRoles(), api.myLenses()])
      .then(([{ lenses }, { jobRoles }, { enabled, jobRole }]) => {
        setCatalog(lenses);
        setEnabled(enabled);
        setJobRoles(jobRoles);
        setJob(jobRole ?? "");
        setSel((report.requestedLenses ?? []).filter((k) => enabled.includes(k)));
      })
      .catch(() => {});
  }, [open, report.requestedLenses]);

  const options = catalog.filter((l) => enabled.includes(l.key));
  const toggle = (k: string) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  async function run() {
    if (sel.length === 0) return alert("최소 1개 렌즈를 선택하세요.");
    setBusy(true);
    try {
      await api.reExtract(report.id, { lensKeys: sel, jobRole: sel.includes("job") ? job || undefined : undefined });
      setOpen(false);
      await onReanalyze();
    } catch (e) {
      alert(e instanceof Error ? e.message : "다시 분석 실패");
    } finally {
      setBusy(false);
    }
  }

  const curLabels = (report.requestedLenses ?? []).map((k) => (k === "job" ? "취업" : k === "invest" ? "투자" : k)).join(" · ") || "없음";

  return (
    <div className="mt-4 rounded-card bg-card p-4 shadow-card">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
        <span className="text-sm">
          <span className="font-medium">렌즈</span> <span className="text-ink-muted">{curLabels}</span>
        </span>
        <span className="text-xs text-primary">{open ? "닫기" : "렌즈 편집 · 다시 분석"}</span>
      </button>
      {open && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-xs text-ink-muted">원문이 서버에 보존돼 있어 렌즈·직무를 바꿔 다시 요약할 수 있어요. (분석 1건 차감)</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {options.map((l) => (
              <button
                key={l.key}
                onClick={() => toggle(l.key)}
                className={`rounded-full px-3 py-1 text-sm font-medium ${
                  sel.includes(l.key) ? "bg-primary text-white" : "border border-line text-ink-sub hover:bg-bg-deep"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          {sel.includes("job") && jobRoles.length > 0 && (
            <div className="mt-3">
              <label className="text-xs text-ink-muted">취업 직무</label>
              <select
                value={job}
                onChange={(e) => setJob(e.target.value)}
                className="ml-2 rounded-lg border border-line bg-card px-2 py-1 text-sm outline-none focus:border-primary"
              >
                <option value="">직무 선택</option>
                {jobRoles.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
              <span className="ml-2 text-[11px] text-ink-muted">계정 직무로 저장돼 이후 분석에도 적용돼요.</span>
            </div>
          )}
          <div className="mt-3 flex justify-end">
            <button onClick={run} disabled={busy} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              {busy ? "요청 중..." : "이 렌즈로 다시 분석"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Report["parseStatus"] }) {
  const map: Record<string, { t: string; c: string }> = {
    parsed: { t: "완료", c: "bg-success-bg text-success-text" },
    pending: { t: "분석중", c: "bg-ink/5 text-ink-muted" },
    parsing: { t: "분석중", c: "bg-primary/10 text-primary" },
    failed: { t: "실패", c: "bg-red-50 text-red-500" },
  };
  const s = map[status] ?? map.pending;
  return <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${s.c}`}>{s.t}</span>;
}

function IndustryRow({ report, catalog, onSaved }: { report: Report; catalog: Industry[]; onSaved: () => void }) {
  const initial = report.industries?.length ? report.industries.map((i) => i.id) : report.industryId ? [report.industryId] : [];
  const [sel, setSel] = useState<string[]>(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const nameOf = (id: string) => catalog.find((c) => c.id === id)?.name ?? id;
  const available = catalog.filter((c) => !sel.includes(c.id));
  async function save() {
    setSaving(true);
    try {
      await api.setReportIndustries(report.id, sel);
      setEditing(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mt-4 rounded-card bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink-muted">산업</span>
        {!report.industryConfirmed && initial.length > 0 && (
          <span className="text-xs text-ink-muted">AI 추정</span>
        )}
        {sel.length === 0 && !editing && <span className="text-sm text-ink-muted">미지정</span>}
        {sel.map((id, i) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
          >
            {i === 0 && sel.length > 1 && <span className="text-[10px] font-semibold text-primary/70">대표</span>}
            {nameOf(id)}
            {editing && (
              <button onClick={() => setSel(sel.filter((x) => x !== id))} title="제거" className="ml-0.5 text-primary/60 hover:text-primary">
                ×
              </button>
            )}
          </span>
        ))}
        {editing && sel.length < 3 && available.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) setSel([...sel, e.target.value]);
            }}
            className="rounded-lg border border-line bg-white px-2 py-1 text-sm outline-none focus:border-primary"
          >
            <option value="">+ 산업 추가</option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        {editing ? (
          <>
            <button onClick={save} disabled={saving} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">
              {saving ? "..." : "저장"}
            </button>
            <button
              onClick={() => {
                setSel(initial);
                setEditing(false);
              }}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-sub hover:bg-bg-deep"
            >
              취소
            </button>
          </>
        ) : (
          <button onClick={() => setEditing(true)} className="text-xs font-medium text-ink-sub hover:text-primary">
            수정
          </button>
        )}
      </div>
      {editing && <p className="mt-2 text-[11px] text-ink-muted">첫 번째가 대표 산업(대시보드·흐름보드 기준). 최대 3개까지 추가.</p>}
    </div>
  );
}

// 읽기/편집 겸용 텍스트
function TextBlock({ value, edit, onChange, rows = 2 }: { value?: string; edit: boolean; onChange: (v: string) => void; rows?: number }) {
  if (edit)
    return (
      <textarea
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full resize-y rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-primary"
      />
    );
  return <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{value?.trim() || <span className="text-ink-muted">명시 없음</span>}</p>;
}
// 읽기/편집 겸용 리스트(편집은 줄바꿈 구분). tone 으로 마커 색 구분(동인=파랑, 리스크=주황).
function ListBlock({
  items,
  edit,
  onChange,
  tone = "default",
}: {
  items?: string[];
  edit: boolean;
  onChange: (v: string[]) => void;
  tone?: "default" | "driver" | "risk";
}) {
  if (edit)
    return (
      <textarea
        value={(items ?? []).join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
        rows={Math.max(2, (items ?? []).length)}
        className="w-full resize-y rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-primary"
        placeholder="한 줄에 하나씩"
      />
    );
  if (!items || items.length === 0) return <p className="text-sm text-ink-muted">명시 없음</p>;
  const dot = tone === "risk" ? "bg-amber-500" : tone === "driver" ? "bg-primary" : "bg-ink-muted";
  return (
    <ul className="space-y-1.5 text-sm text-ink">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2">
          <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          <span className="leading-relaxed">{it}</span>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-semibold text-ink-muted">{title}</h3>
      {children}
    </div>
  );
}

function AnalysisCard({ entry, onSaved }: { entry: EntryFull; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState<EntryFrame>(entry.frame ?? {});
  const [saving, setSaving] = useState(false);
  const inv = f.perspectives?.investment;
  const car = f.perspectives?.career;

  // 중첩 업데이트 헬퍼
  const set = (patch: Partial<EntryFrame>) => setF((p) => ({ ...p, ...patch }));
  const setInv = (patch: Partial<NonNullable<NonNullable<EntryFrame["perspectives"]>["investment"]>>) =>
    setF((p) => ({ ...p, perspectives: { ...p.perspectives, investment: { ...p.perspectives?.investment, ...patch } } }));
  const setCar = (patch: Partial<NonNullable<NonNullable<EntryFrame["perspectives"]>["career"]>>) =>
    setF((p) => ({ ...p, perspectives: { ...p.perspectives, career: { ...p.perspectives?.career, ...patch } } }));

  async function save() {
    setSaving(true);
    try {
      await api.saveEntry(entry.id, { frame: f, status: "saved" });
      setEditing(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 space-y-6 rounded-card bg-card p-6 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink-muted">
          {entry.provider ?? "mock"} · {entry.status === "saved" ? "저장됨" : "초안"}
        </span>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded border border-line px-2 py-1 text-xs hover:bg-bg-deep">
            수정
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50">
              {saving ? "저장 중..." : "저장"}
            </button>
            <button onClick={() => { setF(entry.frame ?? {}); setEditing(false); }} className="text-xs text-ink-sub">취소</button>
          </div>
        )}
      </div>

      <div data-highlight-root className="space-y-6">
      {/* 핵심 하이라이트 */}
      {editing ? (
        <Section title="⭐ 핵심 하이라이트">
          <TextBlock value={f.highlight} edit onChange={(v) => set({ highlight: v })} rows={2} />
        </Section>
      ) : (
        f.highlight?.trim() && (
          <div className="rounded-xl border-l-4 border-primary bg-primary/5 p-4">
            <div className="mb-0.5 text-xs font-semibold text-primary">⭐ 핵심</div>
            <p className="text-[15px] font-semibold leading-snug text-ink">{f.highlight.replace(/\*\*/g, "")}</p>
          </div>
        )
      )}

      <Section title="① 한 줄 요약">
        <TextBlock value={f.summary} edit={editing} onChange={(v) => set({ summary: v })} />
      </Section>

      <Section title="② 핵심 사실">
        <div className="space-y-2">
          <TextBlock value={f.facts?.what} edit={editing} onChange={(v) => set({ facts: { ...f.facts, what: v } })} />
          <div className="text-xs text-ink-muted">숫자</div>
          <TextBlock value={f.facts?.numbers} edit={editing} onChange={(v) => set({ facts: { ...f.facts, numbers: v } })} />
          <div className="text-xs text-ink-muted">출처 기준일</div>
          <TextBlock value={f.facts?.sourceDate} edit={editing} onChange={(v) => set({ facts: { ...f.facts, sourceDate: v } })} rows={1} />
        </div>
      </Section>

      <Section title="③ 동인 · 맥락">
        <ListBlock items={f.drivers} edit={editing} onChange={(v) => set({ drivers: v })} tone="driver" />
      </Section>

      <Section title="④ 리스크 · 쟁점">
        <ListBlock items={f.risks} edit={editing} onChange={(v) => set({ risks: v })} tone="risk" />
      </Section>

      {(inv || (editing && entry.frame?.perspectives?.investment)) && (
        <div className="rounded-xl bg-bg-deep p-4">
          <h3 className="mb-2 text-sm font-bold">💰 투자 관점</h3>
          <div className="space-y-2">
            <Section title="밸류에이션"><TextBlock value={inv?.valuation} edit={editing} onChange={(v) => setInv({ valuation: v })} rows={1} /></Section>
            <Section title="투자 포인트"><ListBlock items={inv?.points} edit={editing} onChange={(v) => setInv({ points: v })} /></Section>
            <Section title="하방 리스크"><ListBlock items={inv?.downside} edit={editing} onChange={(v) => setInv({ downside: v })} /></Section>
            <Section title="잠정 의견"><TextBlock value={inv?.opinion} edit={editing} onChange={(v) => setInv({ opinion: v })} /></Section>
          </div>
        </div>
      )}

      {(car || (editing && entry.frame?.perspectives?.career)) && (
        <div className="rounded-xl bg-bg-deep p-4">
          <h3 className="mb-2 text-sm font-bold">🎯 취업 관점</h3>
          <div className="space-y-2">
            <Section title="회사·산업 방향성"><TextBlock value={car?.direction} edit={editing} onChange={(v) => setCar({ direction: v })} /></Section>
            <Section title="내 직무와의 접점"><TextBlock value={car?.jobFit} edit={editing} onChange={(v) => setCar({ jobFit: v })} /></Section>
            <Section title="AI·프로덕트 시사점"><TextBlock value={car?.aiInsight} edit={editing} onChange={(v) => setCar({ aiInsight: v })} /></Section>
            <Section title="면접·자소서 활용"><ListBlock items={car?.interviewHooks} edit={editing} onChange={(v) => setCar({ interviewHooks: v })} /></Section>
            <Section title="지원동기 연결 한 문장"><TextBlock value={car?.motivation} edit={editing} onChange={(v) => setCar({ motivation: v })} rows={1} /></Section>
          </div>
        </div>
      )}

      {/* ⑥ 출처 (편집 시 언론사·기자 등 직접 추가·수정) */}
      <Section title="⑥ 출처">
        {editing ? (
          <div className="space-y-2">
            {(f.sources ?? []).map((s, i) => {
              const upd = (patch: Partial<{ item: string; source: string; date: string }>) =>
                set({ sources: (f.sources ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="flex flex-wrap items-center gap-1.5">
                  <input
                    value={s.item ?? ""}
                    onChange={(e) => upd({ item: e.target.value })}
                    placeholder="내용/항목"
                    className="min-w-[8rem] flex-1 rounded-lg border border-line px-2 py-1 text-sm outline-none focus:border-primary"
                  />
                  <input
                    value={s.source ?? ""}
                    onChange={(e) => upd({ source: e.target.value })}
                    placeholder="언론사·기자"
                    className="w-36 rounded-lg border border-line px-2 py-1 text-sm outline-none focus:border-primary"
                  />
                  <input
                    value={s.date ?? ""}
                    onChange={(e) => upd({ date: e.target.value })}
                    placeholder="날짜"
                    className="w-24 rounded-lg border border-line px-2 py-1 text-sm outline-none focus:border-primary"
                  />
                  <button
                    onClick={() => set({ sources: (f.sources ?? []).filter((_, j) => j !== i) })}
                    title="삭제"
                    className="rounded px-1.5 text-ink-muted hover:text-red-500"
                  >
                    ×
                  </button>
                </div>
              );
            })}
            <button
              onClick={() => set({ sources: [...(f.sources ?? []), { item: "", source: "", date: "" }] })}
              className="rounded-lg border border-dashed border-line px-3 py-1 text-xs font-medium text-ink-sub hover:bg-bg-deep"
            >
              + 출처 추가
            </button>
          </div>
        ) : (f.sources ?? []).length > 0 ? (
          <ul className="text-xs text-ink-muted">
            {(f.sources ?? []).map((s, i) => (
              <li key={i}>· {s.item} {s.source && `(${s.source}${s.date ? `, ${s.date}` : ""})`}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-sub">출처 정보가 없어요.</p>
        )}
      </Section>
      </div>
    </section>
  );
}
