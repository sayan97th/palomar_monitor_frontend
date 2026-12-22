import React, { useMemo, useState } from 'react';
import { display, value, brandLabel as resolveBrandLabel, cleanDomain } from '../utils/fields';
import SovTrendChart from './SovTrendChart';
import AiDisclaimer from './AiDisclaimer';
import ExternalLink from './ExternalLink';
import './CitationsView.css';
import { CHART_COMPETITORS, BRAND_RED } from '../theme';

const ENGINE_ORDER = [
  'chatgpt',
  'claude',
  'google_ai_mode',
  'google_aio',
];

const ENGINE_LABELS = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  google_ai_mode: 'Google AI Mode',
  google_aio: 'Google AI Overviews',
};

// Competitor SoV segment colors — the Sunset spectrum, so competitors read as
// their own layer and never compete with the brand's red. Cycles for >4.
const COMPETITOR_COLORS = CHART_COMPETITORS;

const hostnameFromUrl = (urlField) => {
  const raw = value(urlField);
  if (!raw) return '';
  try {
    return new URL(raw).hostname.replace(/^www\./, '');
  } catch {
    return raw;
  }
};

const cleanExcerpt = (text: string): string => {
  if (!text) return text;
  let cleaned = text.replace(/\[\]\(#[^)]*\)/g, '');
  cleaned = cleaned.replace(/\[([^\]]*)\]\(#[^)]*\)/g, '$1');
  cleaned = cleaned.replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '');
  cleaned = cleaned.replace(/\*\*/g, '').replace(/\*/g, '');
  cleaned = cleaned.replace(/  +/g, ' ').trim();
  if (cleaned && !/[.!?]$/.test(cleaned)) cleaned += '…';
  return cleaned;
};

// Wrap occurrences of the cited brand/competitor (name or domain) in the blurb
// with <strong> so the reader's eye lands on why this citation matters. Terms are
// matched case-insensitively and regex-escaped so domains (with dots) match
// literally. Returns React nodes; falls back to the plain string when nothing
// to highlight.
const highlightTerms = (text: string, terms: string[]): React.ReactNode => {
  const clean = (terms || []).map((t) => (t || '').trim()).filter((t) => t.length >= 2);
  if (!text || clean.length === 0) return text;
  const termSet = new Set(clean.map((t) => t.toLowerCase()));
  const escaped = clean.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'gi'));
  return parts.map((part, i) =>
    termSet.has((part || '').toLowerCase())
      ? <strong key={i} className="citation-detail__brand">{part}</strong>
      : part
  );
};

export default function CitationsView({ citations, competitors = [], scoreHistory = [], licenseTier = 'free', keywords = [], brandDomain = '', brandName = '' }: { citations: any[]; competitors?: any[]; scoreHistory?: any[]; licenseTier?: 'free' | 'premium'; keywords?: any[]; brandDomain?: string; brandName?: string }) {
  const [keywordFilter, setKeywordFilter] = useState('all');
  const [engineFilter, setEngineFilter] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');

  // Label for our own brand's citations. Prefers the configured friendly
  // brand name, falls back to the cleaned domain, then "Your brand".
  // Shared with the Overview header via utils/fields.
  const brandLabel = useMemo(
    () => resolveBrandLabel(brandName, brandDomain),
    [brandName, brandDomain],
  );

  const keywordList = useMemo(() => {
    return keywords
      .filter(k => (value(k.status) || '') === 'active')
      .map(k => display(k.keyword) || value(k.keyword))
      .filter(Boolean) as string[];
  }, [keywords]);

  const keywordCounts = useMemo(() => {
    const counts: Record<string, number> = { all: citations.length };
    keywordList.forEach(kw => {
      const kwLower = kw.toLowerCase();
      counts[kw] = citations.filter(c => {
        const sk = (value(c.source_keyword) || '').toLowerCase();
        if (sk) return sk === kwLower;
        return (value(c.query) || '').toLowerCase().includes(kwLower);
      }).length;
    });
    return counts;
  }, [citations, keywordList]);

  const keywordFiltered = useMemo(() => {
    if (keywordFilter === 'all') return citations;
    const kwLower = keywordFilter.toLowerCase();
    return citations.filter(c => {
      const sk = (value(c.source_keyword) || '').toLowerCase();
      if (sk) return sk === kwLower;
      return (value(c.query) || '').toLowerCase().includes(kwLower);
    });
  }, [citations, keywordFilter]);

  // V3 — Per-citation expand state. A Set of expanded row ids so
  // multiple rows can be expanded simultaneously. The chevron column
  // toggles membership; the row's expanded detail panel renders only
  // when its id is in the set. Using a Set (rather than a single
  // string) lets users expand several citations and compare excerpts
  // side-by-side without losing their place.
  const [expandedRows, setExpandedRows] = useState(new Set<string>());
  const toggleExpanded = (recordId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  };

  // Map id → competitor record. Lets the Brand column resolve a
  // citation's competitor reference to its display name in O(1) without
  // a per-row find().
  const competitorMap = useMemo(() => {
    const m: Record<string, any> = {};
    competitors.forEach((c) => {
      m[value(c.id)] = c;
    });
    return m;
  }, [competitors]);

  const competitorColorMap = useMemo(() => {
    const m: Record<string, string> = {};
    competitors.forEach((c, i) => {
      m[value(c.id)] = COMPETITOR_COLORS[i % COMPETITOR_COLORS.length];
    });
    return m;
  }, [competitors]);

  // Distinct market segments observed in the citation data — drives the
  // market filter dropdown options. We pull from citations (not from a
  // hardcoded list) so the dropdown always reflects what's actually in
  // the data.
  const marketSegments = useMemo(() => {
    const set = new Set<string>();
    keywordFiltered.forEach((c) => {
      const s = value(c.market_segment);
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [keywordFiltered]);

  // Stats — scoped to the active keyword tab so engine breakdown reflects
  // the selected keyword, not the full citation set.
  const stats = useMemo(() => {
    const total = keywordFiltered.length;
    const byEngine = ENGINE_ORDER.reduce((acc, key) => {
      acc[key] = keywordFiltered.filter((c) => value(c.ai_engine) === key).length;
      return acc;
    }, {});
    const domainCounts: Record<string, number> = keywordFiltered.reduce((acc, c) => {
      const host = hostnameFromUrl(c.cited_url);
      if (host) acc[host] = (acc[host] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const topDomain = (Object.entries(domainCounts) as [string, number][])
      .sort((a, b) => b[1] - a[1])[0];
    return { total, byEngine, topDomain };
  }, [keywordFiltered]);

  // Filtered citations — the engine + market filters apply to everything
  // BELOW the filter bar (Share of Voice, Competitor Breakdown, Citations
  // table). Both filters AND together — selecting "ChatGPT" + "CRM"
  // shows ChatGPT citations within the CRM market segment only.
  const filtered = useMemo(() => {
    return keywordFiltered.filter((c) => {
      if (engineFilter !== 'all' && value(c.ai_engine) !== engineFilter) return false;
      if (marketFilter !== 'all' && value(c.market_segment) !== marketFilter) return false;
      return true;
    });
  }, [keywordFiltered, engineFilter, marketFilter]);

  // Grouped citation rows — ONE row per question. Every engine that answered
  // it and every brand those answers cited merge onto that row (engine badges
  // + one pill per cited brand). The expanded panel keeps the responses
  // separate: one section per engine × cited brand, each with that brand's
  // excerpt from that engine's answer.
  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    filtered.forEach((c) => {
      const questionKey = (value(c.source_keyword) || value(c.query) || '').toLowerCase().trim();
      if (!map.has(questionKey)) map.set(questionKey, []);
      map.get(questionKey)!.push(c);
    });

    const engineIdx = (c: any) => {
      const i = ENGINE_ORDER.indexOf(value(c.ai_engine));
      return i < 0 ? ENGINE_ORDER.length : i;
    };
    // Within an engine, the brand's own citation sorts before competitors'.
    const entityIdx = (c: any) => (value(c.competitor) ? 1 : 0);

    const rows: any[] = [];
    map.forEach((cits, questionKey) => {
      const sorted = [...cits].sort((a, b) => engineIdx(a) - engineIdx(b) || entityIdx(a) - entityIdx(b));
      const engines = Array.from(new Set(sorted.map((c) => value(c.ai_engine)).filter(Boolean)));
      const types = Array.from(new Set(sorted.map((c) => value(c.citation_type)).filter(Boolean)));
      // Cited brands on this question: us first (when cited), then competitors
      // in their table order so pill colors stay stable.
      const entityKeys: string[] = [];
      if (sorted.some((c) => !value(c.competitor))) entityKeys.push('us');
      competitors.forEach((comp) => {
        const id = value(comp.id);
        if (sorted.some((c) => value(c.competitor) === id)) entityKeys.push(id);
      });
      // Prefer the longest query for the row — the buyer-voiced question over
      // the raw keyword the SERP engines store.
      const query = sorted
        .map((c) => display(c.query) || value(c.query) || '')
        .reduce((best, q) => (q.length > best.length ? q : best), '');
      // Brand's own URLs first, then competitors' — the row shows the first.
      const brandFirst = [...sorted].sort((a, b) => entityIdx(a) - entityIdx(b));
      const urls = Array.from(new Map(brandFirst
        .map((c) => value(c.cited_url))
        .filter((u) => u && /^https?:\/\//i.test(u))
        .map((u) => [u, { url: u, host: (() => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } })() }])
      ).values());
      const market = sorted.map((c) => value(c.market_segment)).find(Boolean) || '';
      const latestDate = sorted
        .map((c) => value(c.captured_date) || '')
        .sort()
        .slice(-1)[0] || '';
      rows.push({ key: questionKey, citations: sorted, engines, types, entityKeys, query, urls, market, latestDate });
    });

    rows.sort((a, b) => (b.latestDate || '').localeCompare(a.latestDate || '') || a.key.localeCompare(b.key));
    return rows;
  }, [filtered, competitors]);

  // Competitor breakdown — one row per competitor (even if zero citations
  // in current filter, so the user can see "this competitor isn't being
  // cited at all"). Sorted by count desc.
  const competitorRows = useMemo(() => {
    return competitors
      .map((c) => {
        const recordId = value(c.id);
        const cCitations = filtered.filter((cit) => value(cit.competitor) === recordId);

        // Top engine for this competitor
        const engineCounts: Record<string, number> = cCitations.reduce((acc, cit) => {
          const e = value(cit.ai_engine);
          if (e) acc[e] = (acc[e] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        const topEngineEntry = (Object.entries(engineCounts) as [string, number][])
          .sort((a, b) => b[1] - a[1])[0];
        const topEngine = topEngineEntry
          ? `${ENGINE_LABELS[topEngineEntry[0]] || topEngineEntry[0]} (${topEngineEntry[1]})`
          : '—';

        return {
          recordId,
          name: display(c.name) || value(c.name) || 'Competitor',
          domain: value(c.domain) || '',
          count: cCitations.length,
          topEngine,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [filtered, competitors]);

  if (!citations || citations.length === 0) {
    return <div className="empty-state">No citations captured yet</div>;
  }

  const showCompetitorSections = competitors.length > 0;

  return (
    <div className="citations-view">
      {/* Summary stats row — UNFILTERED top-line numbers */}
      <section className="citations-stats">
        <div className="citations-stat">
          <div className="citations-stat__value" style={{ color: BRAND_RED }}>{stats.total}</div>
          <div className="citations-stat__label">Total Citations</div>
        </div>
        <div className="citations-stat citations-stat--engines">
          <div className="citations-stat__label">By AI Engine</div>
          <div className="citations-engine-bars">
            {ENGINE_ORDER.map((key) => {
              const count = stats.byEngine[key];
              const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
              return (
                <div key={key} className="citations-engine-bar">
                  <div className="citations-engine-bar__row">
                    <span className={`engine-badge engine-${key}`}>{ENGINE_LABELS[key]}</span>
                    <span className="citations-engine-bar__count">{count}</span>
                  </div>
                  <div className="citations-engine-bar__track">
                    <div
                      className={`citations-engine-bar__fill engine-fill-${key}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="citations-stat">
          <div className="citations-stat__value" style={{ color: BRAND_RED }}>
            {stats.topDomain ? stats.topDomain[0] : '—'}
          </div>
          <div className="citations-stat__label">
            Most Cited Domain {stats.topDomain ? `(${stats.topDomain[1]})` : ''}
          </div>
        </div>
      </section>

      {/* Filter bar — engine pills + keyword dropdown + market dropdown.
       * The keyword dropdown filters the entire view below (engine stats,
       * SOV, table). Some AI-engine citations use the engine's own question
       * text rather than a tracked keyword, so they may only appear under "All".
       * The market dropdown only renders when there are market_segment
       * values in the data; otherwise it would be a useless control. */}
      <section className="citations-filter">
        <div className="citations-filter__group citations-filter__group--engines">
          <span className="citations-filter__label">Filter by engine:</span>
          <button
            className={`citations-filter__btn ${engineFilter === 'all' ? 'is-active' : ''}`}
            style={engineFilter === 'all' ? { borderColor: BRAND_RED, color: BRAND_RED, background: 'rgba(229,62,46,0.12)' } : {}}
            onClick={() => setEngineFilter('all')}
          >
            All ({stats.total})
          </button>
          {ENGINE_ORDER.map((key) => (
            <button
              key={key}
              className={`citations-filter__btn ${engineFilter === key ? 'is-active' : ''}`}
              style={engineFilter === key ? { borderColor: BRAND_RED, color: BRAND_RED, background: 'rgba(229,62,46,0.12)' } : {}}
              onClick={() => setEngineFilter(key)}
            >
              {ENGINE_LABELS[key]} ({stats.byEngine[key]})
            </button>
          ))}
        </div>

        {(keywordList.length > 0 || marketSegments.length > 0) && (
          <div className="citations-filter__group citations-filter__group--controls">
            {keywordList.length > 0 && (
              <span className="citations-filter__control">
                <span className="citations-filter__label">Keyword:</span>
                <select
                  className="citations-filter__select"
                  // The "Keyword:" span beside this is visual only -- nothing
                  // associates it with the control, so a screen reader
                  // announced an unnamed combo box.
                  aria-label="Filter citations by keyword"
                  value={keywordFilter}
                  onChange={(e) => setKeywordFilter(e.target.value)}
                >
                  <option value="all">All keywords ({keywordCounts.all})</option>
                  {keywordList.map((kw) => (
                    <option key={kw} value={kw}>{kw} ({keywordCounts[kw] ?? 0})</option>
                  ))}
                </select>
              </span>
            )}

            {marketSegments.length > 0 && (
              <span className="citations-filter__control">
                <span className="citations-filter__label">Market:</span>
                <select
                  className="citations-filter__select"
                  aria-label="Filter citations by market segment"
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                >
                  <option value="all">All markets</option>
                  {marketSegments.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Share of Voice Trend + Competitor Breakdown — premium only */}
      {licenseTier === 'free' ? (
        <section className="citations-upgrade-banner">
          <p className="citations-upgrade-banner__text">Share of Voice &amp; Competitor Breakdown are Palomar Monitor Premium features.</p>
          <p className="citations-upgrade-banner__cta">Upgrade to track competitors across every AI engine and see how your share of voice trends over time.</p>
        </section>
      ) : (
        <>
          {showCompetitorSections && (
            <section className="sov">
              <div className="sov__header">
                <h2 className="sov__title">Share of Voice Trend</h2>
                <span className="sov__subtitle">% of AI citations per scan — your brand vs competitors</span>
              </div>
              <SovTrendChart
                citations={citations}
                competitors={competitors}
                scoreHistory={scoreHistory}
              />
            </section>
          )}

          {showCompetitorSections && (
            <section className="competitor-breakdown">
              <h2 className="competitor-breakdown__title">Competitor Breakdown</h2>
              <table className="competitor-table">
                <thead>
                  <tr>
                    <th scope="col">Competitor</th>
                    <th scope="col">Domain</th>
                    <th scope="col" className="competitor-table__num">Citations</th>
                    <th scope="col">Top Engine</th>
                  </tr>
                </thead>
                <tbody>
                  {competitorRows.map((row) => (
                    <tr key={row.recordId}>
                      <td className="competitor-table__name">{row.name}</td>
                      <td className="competitor-table__domain">
                        {row.domain || <span className="muted">—</span>}
                      </td>
                      <td className="competitor-table__num">{row.count}</td>
                      <td>{row.topEngine}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}

      {/* Citations table — ONE row per question. Engine badges show every
       * engine that answered it; the Cited column shows every brand those
       * answers mentioned (yours + competitors). The chevron expands the
       * responses, kept separate per engine × cited brand. */}
      <section className="citations-table-wrap">
        <table className="citations-table">
          <thead>
            <tr>
              {/* Chevron column has no header text — it's a control,
                * not a sortable data column. Empty <th> reserves the space. */}
              <th scope="col" className="citations-table__chevron-col" aria-label="Expand row" />
              <th scope="col">Engines</th>
              <th scope="col">Type</th>
              <th scope="col">Brands Cited</th>
              <th scope="col">Query</th>
              <th scope="col">Cited URL</th>
              <th scope="col">Market</th>
              <th scope="col">Captured</th>
            </tr>
          </thead>
          <tbody>
            {grouped.map((row) => {
              const isExpanded = expandedRows.has(row.key);
              // Detail data: per engine × brand excerpts + union of related queries.
              const detailCitations = row.citations.filter((c) => value(c.response_excerpt));
              const relatedList: string[] = Array.from(new Set<string>(
                row.citations.flatMap((c) => (value(c.related_queries) || '')
                  .split('|').map((s) => s.trim()).filter(Boolean))
              ));
              const hasDetail = detailCitations.length > 0 || relatedList.length > 0;
              const multiEntity = row.entityKeys.length > 1;
              const entityPill = (entityKey: string) => {
                if (entityKey === 'us') {
                  return (
                    <span key="us" className="brand-pill brand-pill--us" style={{ background: 'rgba(229,62,46,0.14)', color: BRAND_RED, borderColor: 'rgba(229,62,46,0.40)' }}>{brandLabel}</span>
                  );
                }
                const comp = competitorMap[entityKey];
                const color = competitorColorMap[entityKey] || COMPETITOR_COLORS[0];
                return (
                  <span key={entityKey} className="brand-pill brand-pill--competitor" style={{ background: `${color}22`, color, borderColor: `${color}55` }}>
                    {display(comp?.name) || value(comp?.name) || 'Competitor'}
                  </span>
                );
              };
              return (
                <React.Fragment key={row.key}>
                  <tr className={isExpanded ? 'citations-table__row--expanded' : ''}>
                    {/* Chevron toggle. Only renders the clickable button when
                      * there's actual detail data to show; otherwise the cell
                      * stays empty so the user isn't promised something that
                      * isn't there. */}
                    <td className="citations-table__chevron-cell">
                      {hasDetail ? (
                        <button
                          type="button"
                          className={`citations-table__chevron ${isExpanded ? 'is-open' : ''}`}
                          onClick={() => toggleExpanded(row.key)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? 'Collapse row' : 'Expand row to see AI responses'}
                        >
                          ▸
                        </button>
                      ) : null}
                    </td>
                    <td>
                      <span className="citations-table__engines">
                        {row.engines.map((e: string) => (
                          <span key={e} className={`engine-badge engine-${e}`}>
                            {ENGINE_LABELS[e] || e}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td>
                      <span className="citations-table__types">
                        {row.types.map((t: string) => (
                          <span key={t} className={`citation-type citation-type--${t}`}>{t}</span>
                        ))}
                      </span>
                    </td>
                    <td>
                      <div className="citations-table__brand-cell">
                        {row.entityKeys.map((ek: string) => entityPill(ek))}
                      </div>
                    </td>
                    <td className="citations-table__query">{row.query}</td>
                    <td className="citations-table__url">
                      {row.urls.length > 0 ? (
                        <>
                          <ExternalLink href={row.urls[0].url} style={{ color: BRAND_RED }}>
                            {row.urls[0].host}
                          </ExternalLink>
                          {row.urls.length > 1 && (
                            <span className="muted"> +{row.urls.length - 1}</span>
                          )}
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="citations-table__market">
                      {row.market || <span className="muted">—</span>}
                    </td>
                    <td className="citations-table__date">{row.latestDate ? row.latestDate.split(' ')[0] : ''}</td>
                  </tr>
                  {/* Expanded detail row — one section per engine × cited
                    * brand, plus a shared related-queries pool. Spans all 8
                    * columns. */}
                  {isExpanded && hasDetail && (
                    <tr className="citations-table__detail-row">
                      <td colSpan={8} className="citations-table__detail-cell">
                        <div className="citation-detail">
                          {detailCitations.map((c) => {
                            const engine = value(c.ai_engine);
                            const compId = value(c.competitor);
                            const competitor = compId ? competitorMap[compId] : null;
                            const entityLabel = competitor
                              ? (display(competitor.name) || value(competitor.name))
                              : brandLabel;
                            const citedTerms = competitor
                              ? [value(competitor.name), cleanDomain(value(competitor.domain))]
                              : [brandName, cleanDomain(brandDomain)];
                            const queryContext = value(c.query) || value(c.source_keyword);
                            const rawUrl = value(c.cited_url);
                            const url = rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
                            return (
                              <div key={value(c.id)} className="citation-detail__section">
                                <div className="citation-detail__label">
                                  What {ENGINE_LABELS[engine] || engine} said
                                  {multiEntity ? ` about ${entityLabel}` : ''}
                                  {url && row.urls.length > 1 && (
                                    <>
                                      {' '}·{' '}
                                      <ExternalLink href={url} style={{ color: BRAND_RED, fontWeight: 400 }}>
                                        {hostnameFromUrl(c.cited_url)}
                                      </ExternalLink>
                                    </>
                                  )}
                                </div>
                                {queryContext && (
                                  <div className="citation-detail__query-context">
                                    In response to: <span className="citation-detail__query-text">“{queryContext}”</span>
                                  </div>
                                )}
                                <blockquote className="citation-detail__excerpt">
                                  {highlightTerms(cleanExcerpt(value(c.response_excerpt)), citedTerms)}
                                </blockquote>
                                {/* Users
                                  * must be told when they are looking at
                                  * AI-generated content. THIS IS THE ONLY
                                  * PLACEMENT, deliberately: a banner at the top
                                  * of the view was removed (Calvin, 2026-09-04)
                                  * because the notice belongs against the quote
                                  * it describes, not floating above a table of
                                  * counts. Do not delete this one — it is the
                                  * whole of the app's compliance with §2, and
                                  * the excerpt above is verbatim model output. */}
                                <AiDisclaimer />
                              </div>
                            );
                          })}
                          {relatedList.length > 0 && (
                            <div className="citation-detail__section">
                              <div className="citation-detail__label">
                                Related questions people also ask
                              </div>
                              <div className="citation-detail__chips">
                                {relatedList.map((q, i) => (
                                  <span key={i} className="citation-detail__chip">
                                    {q}
                                  </span>
                                ))}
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
        {grouped.length === 0 && (
          <div className="empty-state">No citations match this filter</div>
        )}
      </section>
    </div>
  );
}
