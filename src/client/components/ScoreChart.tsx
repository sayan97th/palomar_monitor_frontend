import React from 'react';
import { value } from '../utils/fields';
import './ScoreChart.css';

const formatDate = (raw) => {
  if (!raw) return '';
  return raw.split(' ')[0]; // strip time component, keep YYYY-MM-DD
};

const RESET_REASON_LABELS = {
  persona_updated: 'persona updated',
  mode_changed: 'scan mode changed',
  // Changing the tracked brand rebuilds the persona and clears the frozen
  // question baseline, so scores either side of it measure different things.
  brand_changed: 'tracked brand changed',
};

export default function ScoreChart({ scoreHistory, scanMode = 'track', baselineReset = null }) {
  if (!scoreHistory || scoreHistory.length === 0) {
    return <div className="score-chart__empty">No data available</div>;
  }

  // Sort by date and pull overall scores
  const sortedData = [...scoreHistory].sort(
    (a, b) =>
      new Date(value(a.scan_date)).getTime() -
      new Date(value(b.scan_date)).getTime()
  );

  const points = sortedData.map((row) => ({
    score: parseInt(value(row.overall_score)) || 0,
    date: formatDate(value(row.scan_date)),
  }));

  const scores = points.map((p) => p.score);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const range = maxScore - minScore || 1;

  const positionFor = (index, score) => ({
    xPct: (index / (scores.length - 1 || 1)) * 100,
    yPct: 100 - ((score - minScore) / range) * 80,
  });

  // SVG path for the line (rendered with preserveAspectRatio="none" so it
  // stretches to fill the wide container). Points are NOT rendered in SVG —
  // they're HTML overlays so they stay perfectly round regardless of stretch.
  const pathData = points
    .map((p, i) => {
      const { xPct, yPct } = positionFor(i, p.score);
      return `${i === 0 ? 'M' : 'L'} ${xPct} ${yPct}`;
    })
    .join(' ');

  // Baseline-reset marker (persona or scan-mode change). The chart's x-axis is
  // index-based, not time-based, so the marker sits just before the first scan
  // that ran AFTER the reset — every point to its right is on the new baseline.
  // A reset with no scan after it yet renders as a text note instead.
  let resetMarkerX = null;
  let resetPending = false;
  if (baselineReset && baselineReset.date) {
    const resetTime = new Date(baselineReset.date).getTime();
    if (!isNaN(resetTime)) {
      const idx = sortedData.findIndex(
        (row) => new Date(value(row.scan_date)).getTime() >= resetTime
      );
      if (idx > 0) {
        resetMarkerX = ((idx - 0.5) / (scores.length - 1 || 1)) * 100;
      } else if (idx === -1) {
        resetPending = true;
      }
      // idx === 0 → the reset predates all visible history; nothing to mark.
    }
  }
  const resetReasonLabel =
    (baselineReset && RESET_REASON_LABELS[baselineReset.reason]) || 'settings changed';

  // X-axis labels — first, last, and middle if there are enough points
  const firstDate = points[0].date;
  const lastDate = points[points.length - 1].date;
  const showMiddleDate = points.length >= 5;
  const middleDate = showMiddleDate
    ? points[Math.floor(points.length / 2)].date
    : null;

  return (
    <div className="score-chart">
      <div className="score-chart__title">
        Overall Score Trend (Last 90 Days)
        {scanMode === 'explore' && (
          <span
            className="score-chart__mode-pill"
            title="Explore mode rephrases scan questions each week — score changes are directional, not precise week-over-week deltas."
          >
            Explore mode — trends are directional
          </span>
        )}
      </div>
      {resetPending && (
        <div className="score-chart__reset-note">
          Baseline reset on {baselineReset.date.split('T')[0]} ({resetReasonLabel}) — the next scan starts a new baseline.
        </div>
      )}
      <div className="score-chart__container">
        {/* Y-axis labels in the gutter created by container's padding-left */}
        <div className="score-chart__y-labels">
          <span className="score-chart__y-label">{maxScore}</span>
          <span className="score-chart__y-label">{minScore}</span>
        </div>

        {/* Plot area — SVG line beneath, HTML points on top */}
        <div className="score-chart__plot-area">
          <svg
            className="score-chart__svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            // Decorative: this is the drawn line and grid only. Every data
            // point is a separately focusable element below carrying its own
            // aria-label with the score and date, so the data is reachable.
            aria-hidden="true"
          >
            {/* Grid lines */}
            {[20, 40, 60, 80].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="100"
                y2={y}
                className="score-chart__grid"
              />
            ))}

            {/* Trend line */}
            <path d={pathData} className="score-chart__line" />

            {/* Baseline-reset marker — scans to the right ran against a new
             * persona/mode, so deltas across this line aren't comparable */}
            {resetMarkerX !== null && (
              <line
                x1={resetMarkerX}
                y1="0"
                x2={resetMarkerX}
                y2="100"
                className="score-chart__reset-line"
              />
            )}
          </svg>

          {resetMarkerX !== null && (
            <div
              className="score-chart__reset-label"
              style={{ left: `${resetMarkerX}%` }}
              title={`Baseline reset on ${baselineReset.date.split('T')[0]} (${resetReasonLabel}). Scores after this point aren't comparable to earlier scans.`}
            >
              Baseline reset
            </div>
          )}

          {/* Data points as HTML overlays — guaranteed-round circles
           * with hover tooltips showing score + date */}
          {points.map((p, i) => {
            const { xPct, yPct } = positionFor(i, p.score);
            return (
              <div
                key={i}
                className="score-chart__point-wrap"
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                tabIndex={0}
                aria-label={`Score ${p.score} on ${p.date}`}
              >
                <div className="score-chart__point" />
                <div className="score-chart__tooltip">
                  <div className="score-chart__tooltip-score">{p.score}</div>
                  <div className="score-chart__tooltip-date">{p.date}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* X-axis labels — under the plot area, aligned with its left edge */}
      <div className="score-chart__x-labels">
        <span>{firstDate}</span>
        {showMiddleDate && <span>{middleDate}</span>}
        <span>{lastDate}</span>
      </div>
    </div>
  );
}
