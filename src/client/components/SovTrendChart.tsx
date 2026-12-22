import React, { useMemo } from 'react';
import { value, display } from '../utils/fields';
import { CHART_BRAND, CHART_COMPETITORS, INK } from '../theme';

const BRAND_COLOR = CHART_BRAND;              // Red — your brand
const COMPETITOR_COLORS = CHART_COMPETITORS;  // Sunset spectrum — competitors

const W = 760;
const H = 220;
const PAD = { top: 20, right: 24, bottom: 40, left: 44 };
const INNER_W = W - PAD.left - PAD.right;
const INNER_H = H - PAD.top - PAD.bottom;

function formatAxisDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface SovPoint {
  date: string;
  pct: number;
}

interface SovSeries {
  key: string;
  label: string;
  color: string;
  isUs: boolean;
  points: SovPoint[];
}

export default function SovTrendChart({ citations, competitors, scoreHistory }) {
  const series: SovSeries[] = useMemo(() => {
    if (!citations || citations.length === 0) return [];

    // Build a sorted list of unique scan dates from citations' captured_date
    const scanDates: string[] = citations
      .map((c: any) => {
        const raw = value(c.captured_date) || '';
        return raw.split(' ')[0]; // YYYY-MM-DD
      })
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort();

    if (scanDates.length === 0) return [];

    // Build brand list: us + competitors
    const brands: Array<{ key: string; label: string; color: string; isUs: boolean }> = [
      { key: 'us', label: 'Your brand', color: BRAND_COLOR, isUs: true },
      ...(competitors || []).map((c: any, i: number) => ({
        key: value(c.id),
        label: display(c.name) || value(c.name) || 'Competitor',
        color: COMPETITOR_COLORS[i % COMPETITOR_COLORS.length],
        isUs: false,
      })),
    ];

    // For each scan date, compute SoV % per brand
    return brands.map((brand) => {
      const points: SovPoint[] = scanDates.map((date) => {
        const dayCitations = citations.filter((c: any) => {
          const raw = value(c.captured_date) || '';
          return raw.split(' ')[0] === date || raw.startsWith(date);
        });

        const total = dayCitations.length;
        if (total === 0) return { date, pct: 0 };

        const count = brand.isUs
          ? dayCitations.filter((c: any) => !value(c.competitor)).length
          : dayCitations.filter((c: any) => value(c.competitor) === brand.key).length;

        return { date, pct: Math.round((count / total) * 100) };
      });

      return { ...brand, points };
    }).filter((s) => s.points.some((p) => p.pct > 0));
  }, [citations, competitors, scoreHistory]);

  const dates = useMemo(() => {
    if (series.length === 0) return [];
    return series[0].points.map((p) => p.date);
  }, [series]);

  if (series.length === 0 || dates.length < 2) {
    return (
      <div className="sov-trend__empty">
        Not enough scan history to show a trend. Run more scans to see Share of Voice over time.
      </div>
    );
  }

  // X scale
  const xScale = (i: number) => (i / (dates.length - 1)) * INNER_W;

  // Y scale: 0–100%
  const yScale = (pct: number) => INNER_H - (pct / 100) * INNER_H;

  // Y axis ticks
  const yTicks = [0, 25, 50, 75, 100];

  // X axis: show up to 6 evenly spaced labels
  const xLabelIndices = useMemo(() => {
    if (dates.length <= 6) return dates.map((_, i) => i);
    const step = Math.floor(dates.length / 5);
    const indices = [];
    for (let i = 0; i < dates.length; i += step) indices.push(i);
    if (indices[indices.length - 1] !== dates.length - 1) indices.push(dates.length - 1);
    return indices;
  }, [dates]);

  const buildPath = (points: SovPoint[]) => {
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(p.pct).toFixed(1)}`)
      .join(' ');
  };

  return (
    <div className="sov-trend">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="sov-trend__svg"
        aria-label="Share of Voice trend chart"
      >
        <g transform={`translate(${PAD.left},${PAD.top})`}>
          {/* Horizontal grid lines + Y labels */}
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={0} y1={yScale(tick)}
                x2={INNER_W} y2={yScale(tick)}
                stroke={INK.grid}
                strokeWidth={0.75}
              />
              <text
                x={-6} y={yScale(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={7}
                fill={INK.muted}
                fontFamily="inherit"
              >
                {tick}%
              </text>
            </g>
          ))}

          {/* Vertical grid lines + X labels */}
          {xLabelIndices.map((i) => (
            <g key={i}>
              <line
                x1={xScale(i)} y1={0}
                x2={xScale(i)} y2={INNER_H}
                stroke={INK.grid}
                strokeWidth={0.75}
                strokeDasharray="3,3"
              />
              <text
                x={xScale(i)}
                y={INNER_H + 14}
                textAnchor="middle"
                fontSize={7}
                fill={INK.muted}
                fontFamily="inherit"
              >
                {formatAxisDate(dates[i])}
              </text>
            </g>
          ))}

          {/* Lines */}
          {series.map((s) => (
            <path
              key={s.key}
              d={buildPath(s.points)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.isUs ? 2.5 : 1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.9}
            />
          ))}

          {/* Dots — only on last point to keep it clean */}
          {series.map((s) => {
            const last = s.points[s.points.length - 1];
            return (
              <circle
                key={s.key}
                cx={xScale(s.points.length - 1)}
                cy={yScale(last.pct)}
                r={s.isUs ? 4 : 3}
                fill={s.color}
              />
            );
          })}
        </g>
      </svg>

      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '10px 0px', flexWrap: 'wrap', paddingLeft: '4px' }}>
        {series.map((s) => (
          <div key={s.key} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '7px', flex: '1 1 160px', paddingRight: '16px' }}>
            <span style={{ display: 'inline-block', width: s.isUs ? '20px' : '16px', height: s.isUs ? '3px' : '2px', background: s.color, borderRadius: '2px', flexShrink: 0 }} />
            <span style={{ fontSize: '0.95rem', color: 'var(--snx-color-text-primary)', fontWeight: 500 }}>{s.label}</span>
            <span style={{ fontSize: '0.95rem', color: s.color, fontWeight: 700 }}>{s.points[s.points.length - 1].pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
