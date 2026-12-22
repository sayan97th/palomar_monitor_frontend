import React, { useMemo } from 'react';
import { value } from '../utils/fields';
import './ScoreCompositionPanel.css';

const num = (field) => {
  if (field === null || field === undefined) return null;
  const raw = value(field);
  if (raw === '' || raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

const TIER_LABEL = { strong: 'Strong', ok: 'OK', weak: 'Weak' };

function Signal({ label, value: rawValue, score, tier, interpretation, unavailable, note }) {
  if (unavailable) {
    return (
      <div className="signal signal--unavailable">
        <div className="signal__row">
          <span className="signal__label">{label}</span>
          <span className="signal__tier signal__tier--no-data">Unavailable</span>
        </div>
        <p className="signal__interpretation">{note}</p>
      </div>
    );
  }
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <div className="signal">
      <div className="signal__row">
        <span className="signal__label">{label}</span>
        <span className={`signal__tier signal__tier--${tier}`}>{TIER_LABEL[tier]}</span>
      </div>
      <div className="signal__bar-row">
        <div className="signal__track">
          <div className={`signal__fill signal__fill--${tier}`} style={{ width: `${clamped}%` }} />
        </div>
        <span className="signal__value">{rawValue}</span>
      </div>
      <p className="signal__interpretation">{interpretation}</p>
    </div>
  );
}

function CompositionCard({ title, subtitle, signals, verdict, overallTier, accentColor = null }) {
  return (
    <div className={`composition-card composition-card--${overallTier}`}>
      {accentColor && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: accentColor, zIndex: 1 }} />}
      <div className="composition-card__header">
        <h3 className="composition-card__title">{title}</h3>
        <p className="composition-card__subtitle">{subtitle}</p>
      </div>
      {verdict && (
        <div className={`composition-card__verdict verdict--${overallTier}`}>
          {verdict}
        </div>
      )}
      <div className="composition-card__signals">
        {signals.map((s) => (
          <Signal
            key={s.label}
            label={s.label}
            value={s.value}
            score={s.score}
            tier={s.tier}
            interpretation={s.interpretation}
            unavailable={s.unavailable}
            note={s.note}
          />
        ))}
      </div>
    </div>
  );
}

// show: 'aio' | 'seo' | 'both'
export default function ScoreCompositionPanel({ citations = [], keywords = [], show, latestScore = null }) {
  const composition = useMemo(() => {
    const classify = (score, strongAt, weakAt, copy) => {
      if (score >= strongAt) return { tier: 'strong', interpretation: copy.strong };
      if (score < weakAt)    return { tier: 'weak',   interpretation: copy.weak };
      return                        { tier: 'ok',     interpretation: copy.ok };
    };

    // AIO signals describe YOUR footprint — competitor co-mention rows (the
    // scanner records those for share-of-voice) must not inflate them. The
    // server-side scorer applies the same brand-only filter.
    const brandCitations = citations.filter((c) => !value(c.competitor));
    const totalCitations = brandCitations.length;
    const totalKeywords = keywords.length;

    // AIO signals
    const volumeScore = Math.min(100, (totalCitations / 50) * 100);
    const volumeSignal = {
      label: 'Citation Volume',
      value: `${totalCitations} captured`,
      score: volumeScore,
      ...classify(volumeScore, 70, 30, {
        strong: `${totalCitations} citations is a mature footprint — AI engines are surfacing your brand consistently.`,
        ok:     `${totalCitations} citations is a moderate baseline — keep ingesting to reach a 35+ benchmark.`,
        weak:   `Only ${totalCitations} citations in the window — AI engines are rarely surfacing your brand.`,
      }),
    };

    const ENGINES = ['chatgpt', 'claude', 'google_aio', 'google_ai_mode'];
    const enginesPresent = new Set(
      brandCitations.map((c) => value(c.ai_engine)).filter((e) => ENGINES.includes(e))
    );
    const coverageScore = (enginesPresent.size / ENGINES.length) * 100;
    const coverageSignal = {
      label: 'Engine Coverage',
      value: `${enginesPresent.size} of ${ENGINES.length} engines`,
      score: coverageScore,
      ...classify(coverageScore, 67, 33, {
        strong: `Cited across ${enginesPresent.size} of ${ENGINES.length} engines — broad, resilient AI footprint.`,
        ok:     `Cited by ${enginesPresent.size} engines — workable, but the missing engines are blind spots.`,
        weak:   `Only ${enginesPresent.size} engine${enginesPresent.size === 1 ? '' : 's'} citing you — concentration risk.`,
      }),
    };

    const QUALITY_WEIGHTS = { direct: 1.0, paraphrase: 0.6, mention: 0.3 };
    let qualitySum = 0;
    let directCount = 0;
    brandCitations.forEach((c) => {
      const t = value(c.citation_type);
      if (t === 'direct') directCount++;
      qualitySum += QUALITY_WEIGHTS[t] || 0;
    });
    const qualityScore = totalCitations > 0 ? (qualitySum / totalCitations) * 100 : 0;
    const directPct = totalCitations > 0 ? Math.round((directCount / totalCitations) * 100) : 0;
    const qualitySignal = {
      label: 'Citation Quality',
      value: `${directPct}% direct citations`,
      score: qualityScore,
      ...classify(qualityScore, 70, 40, {
        strong: `${directPct}% direct citations — AI engines are crediting you with named, linked references.`,
        ok:     `${directPct}% direct, the rest paraphrases or mentions — push for more specific, citable content.`,
        weak:   `Only ${directPct}% direct citations — the AI is talking about you without crediting you.`,
      }),
    };

    const aioPresent = keywords.filter(
      (k) => value(k.aio_presence) === 'true' || value(k.aio_presence) === '1'
    ).length;
    const aioPresenceScore = totalKeywords > 0 ? (aioPresent / totalKeywords) * 100 : 0;
    const aioPresencePct = Math.round(aioPresenceScore);
    const aioPresenceSignal = {
      label: 'Keyword AIO Presence',
      value: `${aioPresent} of ${totalKeywords} keywords`,
      score: aioPresenceScore,
      ...classify(aioPresenceScore, 50, 25, {
        strong: `${aioPresencePct}% of tracked keywords appear in AI engines — strong AI surface area.`,
        ok:     `${aioPresencePct}% of keywords surface in AI — about half your queries miss AI visibility.`,
        weak:   `Only ${aioPresencePct}% of keywords appear in AI — most queries don't surface in AI engines yet.`,
      }),
    };

    // SEO signals
    const ranks = keywords
      .map((k) => Number(value(k.rank_position)))
      .filter((r) => Number.isFinite(r) && r > 0);

    const inTop10 = ranks.filter((r) => r <= 10).length;
    const top10Score = totalKeywords > 0 ? (inTop10 / totalKeywords) * 100 : 0;
    const top10Pct = Math.round(top10Score);
    const top10Signal = {
      label: 'Top 10 Rankings',
      value: `${inTop10} of ${totalKeywords} keywords`,
      score: top10Score,
      ...classify(top10Score, 40, 15, {
        strong: `${top10Pct}% of keywords on page 1 — strong organic visibility.`,
        ok:     `${top10Pct}% on page 1 — solid, but the rest are below the fold.`,
        weak:   `Only ${top10Pct}% on page 1 — most keywords aren't getting top visibility.`,
      }),
    };

    const inTop50 = ranks.filter((r) => r <= 50).length;
    const top50Score = totalKeywords > 0 ? (inTop50 / totalKeywords) * 100 : 0;
    const top50Pct = Math.round(top50Score);
    const top50Signal = {
      label: 'Top 50 Rankings',
      value: `${inTop50} of ${totalKeywords} keywords`,
      score: top50Score,
      ...classify(top50Score, 70, 40, {
        strong: `${top50Pct}% of keywords ranking in the top 50 — wide indexed footprint.`,
        ok:     `${top50Pct}% in the top 50 — moderate ranking depth.`,
        weak:   `Only ${top50Pct}% in the top 50 — many keywords aren't ranking at all.`,
      }),
    };

    const avgRank = ranks.length > 0
      ? Math.round(ranks.reduce((sum, r) => sum + r, 0) / ranks.length)
      : null;
    const avgPositionScore = avgRank !== null ? Math.max(0, 100 - avgRank) : 0;
    const avgPositionSignal = {
      label: 'Average Position',
      value: avgRank !== null ? `Rank #${avgRank}` : '—',
      score: avgPositionScore,
      ...classify(avgPositionScore, 80, 50, {
        strong: avgRank !== null ? `Average rank #${avgRank} — most keywords sit on page 1 or 2.` : 'No rank data yet.',
        ok:     avgRank !== null ? `Average rank #${avgRank} — middle of the pack. Push priority keywords up.` : 'Mixed signal.',
        weak:   avgRank !== null ? `Average rank #${avgRank} — page 5+ on average. Keywords are functionally invisible.` : 'Average rank is poor.',
      }),
    };

    const priorityKeywords = keywords.filter((k) => {
      const p = value(k.priority);
      return p === 'critical' || p === 'high';
    });
    const priorityInTop20 = priorityKeywords.filter((k) => {
      const r = Number(value(k.rank_position));
      return Number.isFinite(r) && r > 0 && r <= 20;
    }).length;
    const priorityScore = priorityKeywords.length > 0
      ? (priorityInTop20 / priorityKeywords.length) * 100
      : 0;
    const priorityPct = Math.round(priorityScore);
    const prioritySignal = {
      label: 'Priority Keywords in Top 20',
      value: `${priorityInTop20} of ${priorityKeywords.length} priority`,
      score: priorityScore,
      ...classify(priorityScore, 60, 30, {
        strong: `${priorityPct}% of priority keywords in top 20 — your highest-value queries are performing.`,
        ok:     `${priorityPct}% of priority keywords in top 20 — half your bets are paying off.`,
        weak:   `Only ${priorityPct}% of priority keywords in top 20 — your highest-leverage queries aren't ranking.`,
      }),
    };

    // Technical SEO signals — derived from scanner sub-scores stored on the latest score record
    const seoAuditScore  = num(latestScore?.seo_audit_score)  ?? null;
    const pageSpeedScore = num(latestScore?.page_speed_score) ?? null;
    const domainRating   = num(latestScore?.domain_rating)    ?? null;

    const seoAuditSignal = seoAuditScore !== null ? {
      label: 'On-Page SEO',
      value: `${seoAuditScore}/100`,
      score: seoAuditScore,
      ...classify(seoAuditScore, 80, 50, {
        strong: `${seoAuditScore}/100 — pages pass Google's on-page SEO checks: meta tags, canonical, link text, structured data.`,
        ok:     `${seoAuditScore}/100 — some on-page SEO issues detected. Check meta descriptions, canonical tags, and link text.`,
        weak:   `${seoAuditScore}/100 — significant on-page SEO gaps. Missing or broken meta tags, canonicals, or structured data.`,
      }),
    } : {
      label: 'On-Page SEO',
      unavailable: true,
      // On-Page SEO and Page Speed both come from the same Lighthouse run, so when
      // the run fails the captured reason (page_speed_note) explains this too. Prefer
      // it; fall back to a why-oriented generic for the rare SEO-only partial result.
      note: value(latestScore?.page_speed_note).trim()
        || "Lighthouse couldn't complete the on-page SEO audit this scan — usually the page is too large or slow to analyze, or the Site URL isn't a normal HTML page. Excluded from the SEO score, not estimated.",
    };

    const pageSpeedSignal = pageSpeedScore !== null ? {
      label: 'Page Speed',
      value: `${pageSpeedScore}/100`,
      score: pageSpeedScore,
      ...classify(pageSpeedScore, 75, 40, {
        strong: `${pageSpeedScore}/100 mobile performance — fast pages that Google's Core Web Vitals reward.`,
        ok:     `${pageSpeedScore}/100 mobile performance — acceptable speed, but improvements could lift rankings.`,
        weak:   `${pageSpeedScore}/100 mobile performance — slow load times are a direct ranking penalty.`,
      }),
    } : {
      label: 'Page Speed',
      unavailable: true,
      // Prefer the specific reason the scanner captured from Lighthouse (e.g.
      // "page too big, try a more specific URL"); fall back to a generic note.
      note: value(latestScore?.page_speed_note).trim()
        || "PageSpeed couldn't measure this site this scan — excluded from the SEO score, not estimated.",
    };

    const domainRatingSignal = domainRating !== null ? {
      label: 'Domain Authority',
      value: `${domainRating}/100`,
      score: domainRating,
      ...classify(domainRating, 60, 30, {
        strong: `${domainRating}/100 — strong backlink authority. Google trusts this domain.`,
        ok:     `${domainRating}/100 — moderate authority. More quality backlinks will improve ranking potential.`,
        weak:   `${domainRating}/100 — low backlink authority. Building quality links is a high-leverage investment.`,
      }),
    } : null;

    const aio = [volumeSignal, coverageSignal, qualitySignal, aioPresenceSignal];
    const seo = [
      top10Signal, top50Signal, avgPositionSignal, prioritySignal,
      seoAuditSignal,
      pageSpeedSignal,
      ...(domainRatingSignal ? [domainRatingSignal] : []),
    ];

    const summarize = (signals) => {
      // Unavailable signals (e.g. PageSpeed failed) aren't scored, so they don't
      // factor into the tier/verdict — we only rank the signals we measured.
      const real = signals.filter((s) => !s.unavailable);
      const sorted = [...real].sort((a, b) => a.score - b.score);
      const weakest = sorted[0];
      const strongest = sorted[sorted.length - 1];
      let overallTier: 'strong' | 'ok' | 'weak';
      if (real.some((s) => s.tier === 'weak')) overallTier = 'weak';
      else if (real.length && real.every((s) => s.tier === 'strong')) overallTier = 'strong';
      else overallTier = 'ok';
      let verdict: string | null = null;
      if (overallTier === 'strong') verdict = `Healthy across the board. Strongest signal: ${strongest.label}.`;
      else if (overallTier === 'weak') verdict = `Held back by ${weakest.label}. Strongest signal: ${strongest.label}.`;
      return { overallTier, verdict };
    };

    const aioSummary = summarize(aio);
    const seoSummary = summarize(seo);

    return {
      aio, seo,
      aioVerdict: aioSummary.verdict,
      seoVerdict: seoSummary.verdict,
      aioOverallTier: aioSummary.overallTier,
      seoOverallTier: seoSummary.overallTier,
    };
  }, [citations, keywords, latestScore]);

  return (
    <div className={`score-composition-panel score-composition-panel--${show}`}>
      {(show === 'aio' || show === 'both') && (
        <CompositionCard
          title="AIO Score Composition"
          subtitle="What's driving your visibility across AI engines"
          signals={composition.aio}
          verdict={composition.aioVerdict}
          overallTier={composition.aioOverallTier}
          accentColor="#dc7906"
        />
      )}
      {(show === 'seo' || show === 'both') && (
        <CompositionCard
          title="SEO Score Composition"
          subtitle="What's driving your traditional search rankings"
          signals={composition.seo}
          verdict={composition.seoVerdict}
          overallTier={composition.seoOverallTier}
          accentColor="#ecaa17"
        />
      )}
    </div>
  );
}
