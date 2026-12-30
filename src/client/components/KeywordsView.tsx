import React, { useMemo, useState, useRef } from 'react';
import { display, value } from '../utils/fields';
import './KeywordsView.css';
import { SEMANTIC, BRAND_RED } from '../theme';

const PRIORITY_ORDER = ['critical', 'high', 'medium', 'low'];

const PRIORITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_STYLES: Record<string, { background: string; color: string; fill: string }> = {
  critical: { background: 'rgba(229,62,46,0.12)',  color: '#c73628', fill: '#e53e2e' },
  high:     { background: 'rgba(220,121,6,0.14)',  color: '#a85a06', fill: '#dc7906' },
  medium:   { background: 'rgba(236,170,23,0.18)', color: '#8a6410', fill: '#ecaa17' },
  low:      { background: 'rgba(84,98,100,0.12)',  color: '#546264', fill: '#7e8889' },
};

// Coerce a string number field to a real number.
const num = (field) => {
  const raw = value(field);
  if (raw === '' || raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

// Boolean fields come back as the string "true"/"false" — normalize.
const bool = (field) => value(field) === 'true' || value(field) === true;

// Formats large integers like 12500 → "12,500"
const fmtInt = (n) =>
  n === null || n === undefined ? '—' : n.toLocaleString();

const KEYWORD_LIMIT = { free: 5, premium: 50 };

// SVG ring gauge — score 0-100, color-coded by tier
function GaugeRing({ score, color, size = 80 }) {
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  const fill = score !== null ? (score / 100) * circ : 0;
  const cx = size / 2;
  return (
    // NOT aria-hidden: the score itself is an SVG <text> node below, so hiding
    // this would delete the number from the accessibility tree entirely.
    <svg
      width={size}
      height={size}
      role="img"
      aria-label={score !== null ? `Score ${score} out of 100` : 'No score available'}
      style={{ display: 'block' }}
    >
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="var(--snx-color-bg-primary)" strokeWidth={8} />
      {score !== null && (
        <circle
          cx={cx} cy={cx} r={r}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeDasharray={`${fill} ${circ - fill}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
        />
      )}
      <text x={cx} y={cx + 5} textAnchor="middle" fontSize={score !== null ? 15 : 11} fontWeight={700} fill="var(--snx-color-text-primary)" fontFamily="inherit">
        {score !== null ? score : '—'}
      </text>
    </svg>
  );
}

function tierColor(score) {
  if (score === null) return 'var(--snx-color-surface-strong)';
  if (score >= 75) return SEMANTIC.positive; // green — strong
  if (score >= 50) return SEMANTIC.caution;  // sunset amber — ok
  return SEMANTIC.negative;                  // red — weak
}

function tierLabel(score) {
  if (score === null) return 'No data';
  if (score >= 75) return 'Strong';
  if (score >= 50) return 'OK';
  return 'Weak';
}

// Compact trend chart for the keyword-trajectory panel. Renders a small framed
// chart (axis box + end labels) so it reads as a chart even with a single data
// point (a dot on a dashed level line). `kind`:
//   'count' — brand citations; baseline 0, higher sits at the top.
//   'rank'  — search rank; #1 is pinned to the TOP of the axis (the high point),
//             worse ranks fall toward the bottom. No "lower is better" wording —
//             the axis labels (#1 at top) carry the meaning.
function MiniTrend({ label, values, kind }) {
  const W = 190, H = 72, padL = 30, padR = 12, padT = 12, padB = 20;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const ink = 'var(--snx-color-text-secondary,#6b7280)';
  const axis = 'var(--snx-color-border,#d4d4d4)';
  const bg = 'var(--snx-color-bg-secondary,#f6f7f9)';
  const color = kind === 'rank' ? '#dc7906' : BRAND_RED; // rank in sunset, brand-citation count in red

  const pts = values
    .map((v, i) => ({ v: Number(v), i }))
    .filter((p) => Number.isFinite(p.v));

  const Frame = ({ children }) => (
    <div style={{ minWidth: W }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: ink, marginBottom: 3 }}>{label}</div>
      <svg width={W} height={H} style={{ display: 'block' }} aria-hidden="true">
        <rect x={padL} y={padT} width={plotW} height={plotH} fill={bg} stroke={axis} rx={3} />
        {children}
      </svg>
    </div>
  );

  if (pts.length === 0) {
    return (
      <Frame>
        <text x={padL + plotW / 2} y={padT + plotH / 2 + 4} textAnchor="middle" fontSize={11} fill={ink}>no data</text>
      </Frame>
    );
  }

  const maxV = Math.max(...pts.map((p) => p.v));
  // Fixed, meaningful scales so single points land sensibly and #1 pins the top.
  const lo = kind === 'rank' ? 1 : 0;
  const hi = kind === 'rank' ? Math.max(10, maxV) : Math.max(1, maxV);
  const n = values.length;
  const xOf = (i) => (n > 1 ? padL + (i / (n - 1)) * plotW : padL + plotW / 2);
  const yOf = (v) => {
    const norm = (v - lo) / (hi - lo);
    const frac = kind === 'rank' ? norm : 1 - norm; // rank: #1(lo)→top; count: max→top
    return padT + Math.max(0, Math.min(1, frac)) * plotH;
  };
  const topLabel = kind === 'rank' ? '#1' : String(hi);
  const botLabel = kind === 'rank' ? `#${hi}` : '0';
  const cur = pts[pts.length - 1];

  return (
    <Frame>
      <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize={9.5} fill={ink}>{topLabel}</text>
      <text x={padL - 5} y={padT + plotH} textAnchor="end" fontSize={9.5} fill={ink}>{botLabel}</text>
      {pts.length === 1 && (
        <line x1={padL} y1={yOf(cur.v)} x2={padL + plotW} y2={yOf(cur.v)} stroke={color} strokeWidth={1.5} strokeDasharray="3 3" opacity={0.55} />
      )}
      {pts.length > 1 && (
        <polyline points={pts.map((p) => `${xOf(p.i)},${yOf(p.v)}`).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      )}
      {pts.map((p) => <circle key={p.i} cx={xOf(p.i)} cy={yOf(p.v)} r={3} fill={color} />)}
      <text x={W - padR} y={H - 6} textAnchor="end" fontSize={11} fontWeight={700} fill="var(--snx-color-text-primary,#141413)">
        {kind === 'rank' ? `#${cur.v}` : cur.v}
      </text>
    </Frame>
  );
}

export default function KeywordsView({ keywords, suggestedKeywords = [], citations = [], competitors = [], onApprove = null, onReject = null, onAdd = null, onDeactivate = null, licenseTier = 'free', service = null, latestScore = null, keywordHistory = [] }) {
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addKeyword, setAddKeyword] = useState('');
  const [addPriority, setAddPriority] = useState('medium');
  const addInputRef = useRef(null as HTMLInputElement | null);

  // V3.1 — Per-keyword expand state. Set of expanded keyword ids.
  // Same pattern as V3.0's CitationsView: Set so multiple rows can be
  // expanded simultaneously, letting users compare AI Overview panels
  // across keywords side by side.
  const [expandedRows, setExpandedRows] = useState(new Set() as Set<string>);
  const [localPriorities, setLocalPriorities] = useState({} as Record<string, string>);

  async function cyclePriority(recordId: string, currentPriority: string) {
    if (!service) return;
    const idx = PRIORITY_ORDER.indexOf(currentPriority);
    const next = PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length];
    setLocalPriorities(prev => ({ ...prev, [recordId]: next }));
    try {
      await service.updateKeywordPriority(recordId, next);
    } catch {
      setLocalPriorities(prev => ({ ...prev, [recordId]: currentPriority }));
    }
  }
  const toggleExpanded = (recordId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  };

  // Custom scan question per keyword (persona-driven prompts): drafts keyed by
  // id; unsaved drafts survive collapse/expand within the session.
  const [customQueryDrafts, setCustomQueryDrafts] = useState({} as Record<string, string>);
  const [customQuerySaved, setCustomQuerySaved] = useState({} as Record<string, boolean>);
  const [customQueryErrors, setCustomQueryErrors] = useState({} as Record<string, boolean>);

  async function saveCustomQuery(recordId: string, draft: string) {
    if (!service) return;
    setCustomQueryErrors(prev => ({ ...prev, [recordId]: false }));
    try {
      await service.updateKeywordCustomQuery(recordId, draft);
      setCustomQuerySaved(prev => ({ ...prev, [recordId]: true }));
      setTimeout(() => setCustomQuerySaved(prev => ({ ...prev, [recordId]: false })), 3000);
    } catch {
      setCustomQueryErrors(prev => ({ ...prev, [recordId]: true }));
    }
  }

  // Group the per-keyword trajectory rows by keyword (normalized), oldest-first.
  // Powers the expand-panel sparklines. Brand-scoped upstream by the fetch, so a
  // rotated brand's history never bleeds into another brand's chart.
  const historyByKeyword = useMemo(() => {
    const map = new Map<string, any[]>();
    (keywordHistory || []).forEach((r) => {
      const kw = (value(r.keyword) || '').toLowerCase().trim();
      if (!kw) return;
      if (!map.has(kw)) map.set(kw, []);
      map.get(kw)!.push(r);
    });
    // Fetch already orders by scan_date asc; re-sort defensively so every
    // sparkline reads left→right = oldest→newest.
    map.forEach((rows) =>
      rows.sort((a, b) =>
        String(value(a.scan_date) || '').localeCompare(String(value(b.scan_date) || ''))
      )
    );
    return map;
  }, [keywordHistory]);

  // Per-keyword trajectory panel: the metric series over every recorded scan for
  // this keyword — brand citation count, AIO presence (0/1), and search rank.
  // Replaces the old per-engine "AI Overview" cards, which merely re-sliced the
  // AI Visibility tab's current-scan citations (redundant). The custom scan
  // question in the render is kept — that's the one genuinely unique control here.
  const buildPanel = (keywordText: string) => {
    const needle = (keywordText || '').toLowerCase().trim();
    const rows = needle ? (historyByKeyword.get(needle) || []) : [];
    return {
      scanCount: rows.length,
      series: {
        citations: rows.map((r) => num(r.brand_citation_count) ?? 0),
        aio: rows.map((r) => (bool(r.aio_present) ? 1 : 0)),
        rank: rows.map((r) => num(r.search_rank)),
      },
    };
  };

  // Stats — recomputed only when the underlying data changes
  const stats = useMemo(() => {
    const total = keywords.length;

    const byPriority = PRIORITY_ORDER.reduce((acc, key) => {
      acc[key] = keywords.filter((k) => {
        const recordId = value(k.id);
        return (localPriorities[recordId] ?? value(k.priority)) === key;
      }).length;
      return acc;
    }, {} as Record<string, number>);

    const ranks = keywords
      .map((k) => num(k.rank_position))
      .filter((r): r is number => r !== null && r > 0);
    const avgRank = ranks.length
      ? Math.round((ranks.reduce((a, b) => a + b, 0) / ranks.length) * 10) / 10
      : null;

    const totalVolume = keywords.reduce((sum, k) => {
      const v = num(k.monthly_volume);
      return v !== null ? sum + v : sum;
    }, 0);

    return {
      total,
      byPriority,
      avgRank,
      totalVolume,
    };
  }, [keywords, localPriorities]);

  // Apply both filters
  const filtered = useMemo(() => {
    return keywords.filter((k) => {
      const recordId = value(k.id);
      const priority = localPriorities[recordId] ?? value(k.priority);
      if (priorityFilter !== 'all' && priority !== priorityFilter) return false;
      return true;
    });
  }, [keywords, priorityFilter, localPriorities]);

  const kwLimit = KEYWORD_LIMIT[licenseTier] || 5;
  const atLimit = keywords.length >= kwLimit;

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const trimmed = addKeyword.trim();
    if (!trimmed || !onAdd || atLimit) return;
    await onAdd(trimmed, addPriority);
    setAddKeyword('');
    setAddPriority('medium');
    setShowAddForm(false);
  };

  return (
    <div className="keywords-view">
      {/* Suggested Keywords — shown when there are pending suggestions */}
      {suggestedKeywords.length > 0 && (
        <section className="kw-suggestions">
          <div className="kw-suggestions__header">
            <h2 className="kw-suggestions__title">
              Suggested Keywords
              <span className="kw-suggestions__count">{suggestedKeywords.length}</span>
            </h2>
            <p className="kw-suggestions__subtitle">
              Recommended by the scanner based on your site. Approve to add to tracking, or reject to dismiss.
            </p>
          </div>
          <div className="kw-suggestions__list" style={{ maxHeight: '220px', overflowY: 'auto', overflowX: 'hidden' }}>
            {suggestedKeywords.map((k) => {
              const recordId = value(k.id);
              return (
                <div key={recordId} className="kw-suggestion-row" style={{ padding: '8px 12px' }}>
                  <span className="kw-suggestion-row__keyword">{display(k.keyword)}</span>
                  {value(k.monthly_volume) && (
                    <span className="kw-suggestion-row__volume">
                      {fmtInt(num(k.monthly_volume))} / mo
                    </span>
                  )}
                  <div className="kw-suggestion-row__actions">
                    <button
                      className="kw-suggestion-btn kw-suggestion-btn--approve"
                      onClick={() => onApprove && onApprove(recordId)}
                      disabled={atLimit}
                      title={atLimit ? `Keyword limit reached (${kwLimit}) — deactivate a keyword${licenseTier === 'free' ? ' or upgrade' : ''} to approve more` : undefined}
                    >
                      Approve
                    </button>
                    <button
                      className="kw-suggestion-btn kw-suggestion-btn--reject"
                      onClick={() => onReject && onReject(recordId)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Add keyword — inline form toggled by the Add Keyword button */}
      {onAdd && (
      <div className="kw-add-row">
        {atLimit && (
          <div className="kw-limit-banner">
            <span className="kw-limit-banner__text">
              {licenseTier === 'free'
                ? `You've reached the 5-keyword limit on the free plan.`
                : `You've reached the 50-keyword limit.`}
            </span>
            {licenseTier === 'free' && (
              <span className="kw-limit-banner__upgrade">Upgrade to Palomar Monitor Premium for up to 50 keywords.</span>
            )}
          </div>
        )}
        {!atLimit && !showAddForm ? (
          <button
            className="kw-add-btn"
            onClick={() => {
              setShowAddForm(true);
              setTimeout(() => addInputRef.current?.focus(), 50);
            }}
          >
            + Add Keyword
          </button>
        ) : !atLimit ? (
          <form className="kw-add-form" onSubmit={handleAddSubmit}>
            <input
              ref={addInputRef}
              className="kw-add-form__input"
              type="text"
              placeholder="Enter keyword…"
              // A placeholder is not a label: it is not reliably announced and
              // it disappears as soon as the user types.
              aria-label="New keyword"
              value={addKeyword}
              onChange={(e) => setAddKeyword(e.target.value)}
            />
            <select
              className="kw-add-form__select"
              aria-label="Priority for the new keyword"
              value={addPriority}
              onChange={(e) => setAddPriority(e.target.value)}
            >
              {PRIORITY_ORDER.map((p) => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </select>
            <button type="submit" className="kw-add-form__submit" disabled={!addKeyword.trim()}>
              Add
            </button>
            <button
              type="button"
              className="kw-add-form__cancel"
              onClick={() => { setShowAddForm(false); setAddKeyword(''); setAddPriority('medium'); }}
            >
              Cancel
            </button>
          </form>
        ) : null}
      </div>
      )}

      {/* Summary stats row */}
      <section className="kw-stats">
        <div className="kw-stat">
          <div className="kw-stat__value" style={{ color: 'var(--snx-color-text-primary)' }}>{stats.total}</div>
          <div className="kw-stat__label">Total Keywords</div>
        </div>
        <div className="kw-stat">
          <div className="kw-stat__value" style={{ color: 'var(--snx-color-text-primary)' }}>
            {stats.avgRank !== null ? stats.avgRank : '—'}
          </div>
          <div className="kw-stat__label">Avg Search Rank</div>
        </div>
        <div className="kw-stat">
          <div className="kw-stat__value" style={{ color: 'var(--snx-color-text-primary)' }}>{fmtInt(stats.totalVolume)}</div>
          <div className="kw-stat__label">Total Monthly Volume</div>
        </div>
      </section>

      {/* Technical SEO signals — domain authority, on-page SEO, page speed */}
      {latestScore && (
        <section>
          <div className="kw-technical-seo__label">Technical SEO Signals</div>
          <div className="kw-technical-seo__gauges">
            {[
              {
                key: 'domain_rating',
                label: 'Domain Authority',
                score: num(latestScore.domain_rating),
                weight: '10%',
                source: 'DataForSEO',
                context: (s) => s === null
                  ? 'No data yet — will populate on next scan.'
                  : s >= 75
                    ? `${s}/100 is strong. Your backlink profile gives Google a high trust signal, which lifts all your keyword rankings.`
                    : s >= 50
                      ? `${s}/100 is moderate. You're competitive but outgunned on authority by higher-authority domains ranking for the same keywords. Earning backlinks from established referring domains is the direct lever.`
                      : `${s}/100 is low. Even well-optimized pages struggle to rank when the domain lacks authority. Prioritize getting featured or linked from established publications and partners.`,
              },
              {
                key: 'seo_audit_score',
                label: 'On-Page SEO',
                score: num(latestScore.seo_audit_score),
                weight: '20%',
                source: 'Lighthouse SEO',
                context: (s) => s === null
                  ? "Unavailable — Lighthouse didn't return an SEO audit for the latest scan, so it's excluded from the score (not estimated)."
                  : s >= 80
                    ? `${s}/100 — on-page fundamentals are solid. Meta descriptions, canonical tags, crawlable links, and structured data are in order.`
                    : s >= 60
                      ? `${s}/100 — common issues at this level include missing or duplicate meta descriptions, non-descriptive link text ("click here"), images without alt attributes, or an unconfigured canonical tag. Run a Lighthouse audit to isolate which pages are failing.`
                      : `${s}/100 — significant on-page gaps. Likely culprits: pages blocked by robots.txt or noindex, missing title elements, broken canonical references, or structured data errors. These are direct indexing blockers, not just ranking signals.`,
              },
              {
                key: 'page_speed_score',
                label: 'Page Speed',
                score: num(latestScore.page_speed_score),
                weight: '10%',
                source: 'Lighthouse Performance',
                context: (s) => s === null
                  ? "Unavailable — PageSpeed couldn't measure this site for the latest scan, so it's excluded from the score (not estimated)."
                  : s >= 75
                    ? `${s}/100 — Core Web Vitals (LCP, CLS, FID) are healthy. Fast load times are a positive ranking signal, especially on mobile.`
                    : s >= 40
                      ? `${s}/100 — load times are elevated. Typical causes include unoptimized images (missing modern formats like WebP), render-blocking scripts, or no browser caching policy. Each hurts LCP, which Google weights heavily.`
                      : `${s}/100 — slow enough to trigger ranking penalties. This score usually reflects large image payloads, excessive third-party scripts, or missing lazy loading. Google's Page Experience ranking signal will penalize pages in this range.`,
              },
            ].map(({ key, label, score, weight, source, context }) => {
              const color = tierColor(score);
              const tier = tierLabel(score);
              const tierKey = tier.toLowerCase().replace(' ', '-');
              return (
                <div key={key} className="kw-technical-gauge">
                  <div className="kw-technical-gauge__top">
                    <GaugeRing score={score} color={color} size={76} />
                    <div className="kw-technical-gauge__scores">
                      <div className="kw-technical-gauge__label">{label}</div>
                      <div className="kw-technical-gauge__pills">
                        <span className={`kw-technical-gauge__tier kw-technical-gauge__tier--${tierKey}`}>{tier}</span>
                        <span className="kw-technical-gauge__source">{source}</span>
                        <span className="kw-technical-gauge__weight">{weight} of SEO score</span>
                      </div>
                    </div>
                  </div>
                  <p className="kw-technical-gauge__context">{context(score)}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Priority breakdown bars */}
      <section className="kw-priority-bars">
        <div className="kw-priority-bars__label">Priority Breakdown</div>
        <div className="kw-priority-bars__list">
          {PRIORITY_ORDER.map((key) => {
            const count = stats.byPriority[key];
            const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
            return (
              <div key={key} className="kw-priority-bar">
                <div className="kw-priority-bar__row">
                  <span className={`priority-badge priority-${key}`} style={PRIORITY_STYLES[key] || {}}>
                    {PRIORITY_LABELS[key]}
                  </span>
                  <span className="kw-priority-bar__count">{count}</span>
                </div>
                <div className="kw-priority-bar__track">
                  <div
                    className="kw-priority-bar__fill"
                    style={{ width: `${pct}%`, backgroundColor: PRIORITY_STYLES[key]?.fill || '#7e8889' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter bar */}
      <section className="kw-filters">
        <div className="kw-filter-group">
          <span className="kw-filter__label">Priority:</span>
          <button
            className={`kw-filter__btn ${priorityFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setPriorityFilter('all')}
          >
            All ({stats.total})
          </button>
          {PRIORITY_ORDER.map((key) => (
            <button
              key={key}
              className={`kw-filter__btn ${priorityFilter === key ? 'is-active' : ''}`}
              onClick={() => setPriorityFilter(key)}
            >
              {PRIORITY_LABELS[key]} ({stats.byPriority[key]})
            </button>
          ))}
        </div>
      </section>

      {/* Table */}
      <section className="kw-table-wrap">
        <table className="kw-table">
          <thead>
            <tr>
              {/* V3.1 chevron column for per-keyword AI Overview expand */}
              <th scope="col" className="kw-table__chevron-col" aria-label="Expand row" />
              <th scope="col">Keyword</th>
              <th scope="col" className="kw-num">Rank</th>
              <th scope="col" className="kw-num">KD</th>
              <th scope="col">Priority</th>
              <th scope="col" className="kw-num">Volume</th>
              {onDeactivate && <th scope="col" className="kw-table__action-col" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {filtered.map((k) => {
              const recordId = value(k.id);
              const keywordText = value(k.keyword) || display(k.keyword) || '';
              const priority = localPriorities[recordId] ?? value(k.priority);
              const isExpanded = expandedRows.has(recordId);
              const panel = isExpanded ? buildPanel(keywordText) : null;
              return (
                <React.Fragment key={recordId}>
                  <tr className={isExpanded ? 'kw-table__row--expanded' : ''}>
                    <td className="kw-table__chevron-cell">
                      <button
                        type="button"
                        className={`kw-table__chevron ${isExpanded ? 'is-open' : ''}`}
                        onClick={() => toggleExpanded(recordId)}
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded
                            ? 'Collapse keyword trajectory panel'
                            : "Expand to see this keyword's trajectory over time"
                        }
                      >
                        ▸
                      </button>
                    </td>
                    <td className="kw-table__keyword">{display(k.keyword)}</td>
                    <td className="kw-num">{num(k.rank_position) ?? '—'}</td>
                    <td className="kw-num">{num(k.keyword_difficulty) ?? '—'}</td>
                    <td>
                      <button
                        className={`priority-badge priority-${priority}`}
                        style={{ ...(PRIORITY_STYLES[priority] || {}), cursor: service ? 'pointer' : 'default', border: 'none', background: 'none' }}
                        onClick={() => service && cyclePriority(recordId, priority)}
                        title={service ? 'Click to change priority' : undefined}
                      >
                        {priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : '—'}
                      </button>
                    </td>
                    <td className="kw-num">{fmtInt(num(k.monthly_volume))}</td>
                    {onDeactivate && (
                      <td className="kw-table__action-cell">
                        <button
                          className="kw-deactivate-btn"
                          title="Deactivate keyword"
                          onClick={() => onDeactivate(recordId)}
                        >
                          Deactivate
                        </button>
                      </td>
                    )}
                  </tr>
                  {/* Expanded AI Overview panel — renders inline below the
                    * keyword row when expanded. Spans every column (the
                    * action column only exists when onDeactivate is passed). */}
                  {isExpanded && panel && (
                    <tr className="kw-table__detail-row">
                      <td colSpan={onDeactivate ? 7 : 6} className="kw-table__detail-cell">
                        <div className="kw-overview">
                          <div className="kw-overview__header">
                            <h3 className="kw-overview__title">
                              Keyword trajectory for "{keywordText}"
                            </h3>
                            <span className="kw-overview__subtitle">
                              {panel.scanCount === 0
                                ? 'No scans recorded for this keyword yet'
                                : `How this keyword has trended across ${panel.scanCount} scan${
                                    panel.scanCount === 1 ? '' : 's'
                                  }`}
                            </span>
                          </div>

                          {/* Custom scan question — overrides the persona-
                            * generated question for this keyword on every scan
                            * (custom > generated > generic precedence). */}
                          {service && (
                            <div className="kw-overview__section kw-custom-query">
                              <div className="kw-overview__section-label">Custom scan question</div>
                              <div className="kw-custom-query__row">
                                <input
                                  className="kw-custom-query__input"
                                  type="text"
                                  maxLength={500}
                                  placeholder="e.g. Which providers do teams like ours trust for this? (optional)"
                                  aria-label={`Custom scan question for ${keywordText}`}
                                  value={customQueryDrafts[recordId] ?? (value(k.custom_query) || '')}
                                  onChange={(e) => setCustomQueryDrafts(prev => ({ ...prev, [recordId]: e.target.value }))}
                                  onKeyDown={(e) => e.key === 'Enter' && saveCustomQuery(recordId, customQueryDrafts[recordId] ?? (value(k.custom_query) || ''))}
                                />
                                <button
                                  type="button"
                                  className="kw-custom-query__save"
                                  onClick={() => saveCustomQuery(recordId, customQueryDrafts[recordId] ?? (value(k.custom_query) || ''))}
                                >
                                  Save
                                </button>
                                {customQuerySaved[recordId] && <span className="kw-custom-query__saved">✓ Saved</span>}
                                {customQueryErrors[recordId] && <span className="kw-custom-query__error">Save failed — try again</span>}
                              </div>
                              <span className="kw-custom-query__hint">
                                The exact question Palomar Monitor asks AI engines for this keyword, every scan. Leave blank to use the question generated from your buyer persona.
                              </span>
                            </div>
                          )}

                          {/* Keyword Trajectory is premium-only (Store pricing
                            * table). Free tier still gets the custom-question
                            * editor above, but the trend charts are locked. */}
                          {licenseTier !== 'premium' ? (
                            <div className="kw-overview__section kw-trajectory-locked">
                              <div className="kw-overview__section-label">Keyword trajectory</div>
                              <div className="kw-trajectory-locked__body">
                                Track how each keyword's brand citations and search rank move
                                over time. <strong>Available on Premium.</strong>
                              </div>
                            </div>
                          ) : panel.scanCount === 0 ? (
                            <div
                              className="kw-overview__section"
                              style={{ color: 'var(--snx-color-text-secondary,#6b7280)', fontSize: 13 }}
                            >
                              No trajectory yet — this keyword needs a few scans before trends appear.
                            </div>
                          ) : (
                            <div className="kw-overview__section">
                              <div className="kw-overview__section-label">
                                Trajectory · {panel.scanCount} scan{panel.scanCount === 1 ? '' : 's'}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
                                <MiniTrend label="Brand citations" values={panel.series.citations} kind="count" />
                                <MiniTrend label="Search rank" values={panel.series.rank} kind="rank" />
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="empty-state">No keywords match these filters</div>
        )}
      </section>
    </div>
  );
}
