import { useId, useMemo, useRef, useState } from 'react';
import { MOODS, keyOf, fromKey, prettyDate } from '../lib.js';

const W = 340;
const PAD = 10;
const MOOD_H = 130;
const MID = 65; // the "steady" line (wave stays between 18 and 112, labels sit outside it)
const SLEEP_H = 64;
const ENERGY_LV = { Low: 0, Okay: 1, High: 2 };
const SHORT = 5; // nights under this are "short"
const LONG = 10; // nights over this are "long"

const label = (v) => MOODS.find((m) => m.v === v)?.label ?? '';

// Runs of 3+ logged days in a row that are low (≤ -2) or up (≥ 2).
function findSpells(keys, entries) {
  const out = [];
  let cur = null;
  keys.forEach((k, i) => {
    const m = entries[k]?.mood;
    const kind = m == null ? null : m <= -2 ? 'rainy' : m >= 2 ? 'bright' : null;
    if (kind && cur && cur.kind === kind) cur.end = i;
    else {
      if (cur && cur.end - cur.start >= 2) out.push(cur);
      cur = kind ? { kind, start: i, end: i } : null;
    }
  });
  if (cur && cur.end - cur.start >= 2) out.push(cur);
  return out;
}

// A few plain sentences about the period, written from the data.
export function tellStory(keys, entries, period) {
  const logged = keys.filter((k) => entries[k]);
  if (logged.length < 3) return 'Check in for a few more days and I’ll tell you the story of your sky.';

  const day = (i) => fromKey(keys[i]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const parts = [];

  // How it started
  const first = logged.slice(0, 3).map((k) => entries[k].mood);
  const avg = first.reduce((a, b) => a + b, 0) / first.length;
  parts.push(`${period} started ${avg <= -1.5 ? 'heavy' : avg <= -0.5 ? 'a bit grey' : avg >= 1.5 ? 'bright and fast' : avg >= 0.5 ? 'a little bright' : 'fairly steady'}.`);

  // Spells
  const spells = findSpells(keys, entries);
  spells.forEach((s) => {
    const len = s.end - s.start + 1;
    parts.push(`${s.kind === 'rainy' ? 'A rainy spell' : 'A bright spell'} lasted ${len} days from ${day(s.start)}.`);
    if (s.kind === 'bright') {
      const around = keys.slice(Math.max(0, s.start - 3), s.end + 1).filter((k) => entries[k]?.sleep < SHORT).length;
      if (around) parts.push(`Your sleep dropped under ${SHORT} hours ${around} time${around > 1 ? 's' : ''} around it.`);
    }
    if (s.kind === 'rainy') {
      const long = keys.slice(s.start, s.end + 1).filter((k) => entries[k]?.sleep > LONG).length;
      if (long) parts.push(`You slept over ${LONG} hours on ${long} of those days. Your body was asking for rest.`);
    }
  });

  // Longest steady stretch
  let best = 0;
  let run = 0;
  keys.forEach((k) => {
    const m = entries[k]?.mood;
    run = m != null && Math.abs(m) <= 1 ? run + 1 : 0;
    best = Math.max(best, run);
  });
  if (best >= 3) parts.push(`Your longest steady stretch was ${best} days.`);

  // Sleep overall
  const short = logged.filter((k) => entries[k].sleep < SHORT).length;
  const long = logged.filter((k) => entries[k].sleep > LONG).length;
  if (!spells.length && (short || long)) {
    const bits = [];
    if (short) bits.push(`${short} short night${short > 1 ? 's' : ''}`);
    if (long) bits.push(`${long} long one${long > 1 ? 's' : ''}`);
    parts.push(`Sleep-wise: ${bits.join(' and ')}.`);
  }

  // Where it is now
  const last = entries[logged[logged.length - 1]].mood;
  parts.push(`Lately it’s been ${label(last).toLowerCase()}.`);
  return parts.join(' ');
}

export default function StoryChart({ keys, entries, done = {}, journal = [], happened = {}, interactive = true }) {
  const uid = useId().replace(/:/g, '');
  const wrap = useRef(null);
  const [sel, setSel] = useState(null);

  const n = keys.length;
  const x = (i) => PAD + (n === 1 ? 0 : (i * (W - 2 * PAD)) / (n - 1));
  const step = n > 1 ? (W - 2 * PAD) / (n - 1) : 20;
  const y = (m) => MID - (m * 47) / 3;

  // Journal entries by day
  const notes = useMemo(() => {
    const by = {};
    journal.forEach((j) => {
      const k = keyOf(new Date(j.created));
      (by[k] = by[k] || []).push(j);
    });
    return by;
  }, [journal]);

  // Smooth wave through logged days; a gap of unlogged days breaks it.
  const segments = [];
  let cur = [];
  keys.forEach((k, i) => {
    const e = entries[k];
    if (e) cur.push([x(i), y(e.mood)]);
    else if (cur.length) { segments.push(cur); cur = []; }
  });
  if (cur.length) segments.push(cur);
  const curve = (pts) => {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2;
      d += ` C${mx},${pts[i - 1][1]} ${mx},${pts[i][1]} ${pts[i][0]},${pts[i][1]}`;
    }
    return d;
  };

  const spells = findSpells(keys, entries);
  const sleeps = keys.map((k) => entries[k]?.sleep).filter((s) => typeof s === 'number');
  const maxSleep = Math.max(12, ...sleeps);
    const usual = sleeps.length >= 3 ? [...sleeps].sort((a, b) => a - b)[Math.floor(sleeps.length / 2)] : null;
  const sh = (s) => (Math.min(s, maxSleep) / maxSleep) * (SLEEP_H - 6);
  const barW = Math.max(1.5, Math.min(9, step * 0.62));
  const batW = Math.max(2, Math.min(9, step * 0.7));

  const pick = (clientX) => {
    const b = wrap.current.getBoundingClientRect();
    const vx = ((clientX - b.left) / b.width) * W;
    setSel(Math.max(0, Math.min(n - 1, Math.round((vx - PAD) / step))));
  };
  const handlers = interactive
    ? {
        onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e.clientX); },
        onPointerMove: (e) => { if (e.buttons || e.pointerType === 'mouse') pick(e.clientX); },
      }
    : {};

  const marker = (h) => sel != null && <line x1={x(sel)} x2={x(sel)} y1="0" y2={h} stroke="#4A3B6B" strokeWidth="2" opacity=".3" />;

  // If you switch from Month to Week, a day picked on the longer chart may not exist any more.
  const k = sel != null && sel < n ? keys[sel] : null;
    const e = k ? entries[k] : null;
  const did = k ? done[k] || [] : [];
    const wrote = k ? notes[k] || [] : [];
  const tagsThatDay = k ? happened[k] || [] : [];

  return (
    <div className="story-chart">
      <div className="sc-plots" ref={wrap} {...handlers}>
        <div className="sc-head">Mood <span>above the line is up, below is low</span></div>
        <svg viewBox={`0 0 ${W} ${MOOD_H}`} className="chart" role="img" aria-label="Mood over time">
          <defs>
            <clipPath id={`up${uid}`}><rect width={W} height={MID} /></clipPath>
            <clipPath id={`dn${uid}`}><rect y={MID} width={W} height={MOOD_H} /></clipPath>
          </defs>
          <rect width={W} height={MOOD_H} rx="12" fill="#FAF6EE" />
          {spells.map((s, i) => (
            <g key={i}>
              <rect x={x(s.start) - step / 2} y="0" width={x(s.end) - x(s.start) + step} height={MOOD_H} fill={s.kind === 'rainy' ? '#B8A5D6' : '#F5D77A'} opacity=".22" />
            </g>
          ))}
          {segments.map((pts, i) => {
            if (pts.length === 1) return <circle key={i} cx={pts[0][0]} cy={pts[0][1]} r="3.5" fill="#4A3B6B" />;
            const d = curve(pts);
            const area = `${d} L${pts[pts.length - 1][0]},${MID} L${pts[0][0]},${MID} Z`;
            return (
              <g key={i}>
                <path d={area} fill="#F5D77A" clipPath={`url(#up${uid})`} />
                <path d={area} fill="#B8A5D6" clipPath={`url(#dn${uid})`} />
                <path d={d} fill="none" stroke="#4A3B6B" strokeWidth="1.8" strokeLinecap="round" />
              </g>
            );
          })}
          <line x1="0" x2={W} y1={MID} y2={MID} stroke="#4A3B6B" strokeDasharray="5 5" opacity=".45" />
          <text x="4" y={MID - 4} className="chart-label">Steady</text>
          {keys.map((kk, i) => notes[kk] && entries[kk] && (
            <text key={kk} x={x(i) - 5} y={y(entries[kk].mood) + (entries[kk].mood >= 0 ? -7 : 15)} fontSize="11" fill="#4A3B6B">✉</text>
          ))}
          {spells.map((s, i) => {
            const text = `${s.kind === 'rainy' ? 'Rainy spell' : 'Bright spell'} · ${s.end - s.start + 1}d`;
            const w = text.length * 5.4 + 8;
            const lx = Math.min(Math.max(2, x(s.start) - step / 2), W - w - 2);
            const ly = s.kind === 'rainy' ? MOOD_H - 15 : 1;
            return (
              <g key={`l${i}`}>
                <rect x={lx} y={ly} width={w} height="14" rx="7" fill="#FFFCF7" opacity=".92" />
                <text x={lx + 4} y={ly + 10.5} className="chart-label" fill={s.kind === 'rainy' ? '#6b5a8e' : '#8a6512'}>{text}</text>
              </g>
            );
          })}
          {marker(MOOD_H)}
          {sel != null && e && <circle cx={x(sel)} cy={y(e.mood)} r="5" fill="#4A3B6B" stroke="#fff" strokeWidth="2" />}
        </svg>

        <div className="sc-head">
          Sleep <span>{usual != null && <>– – usual {usual}h</>}<i className="sw short" /> &lt;{SHORT}h <i className="sw long" /> &gt;{LONG}h</span>
        </div>
        <svg viewBox={`0 0 ${W} ${SLEEP_H}`} className="chart" role="img" aria-label="Sleep over time">
          {keys.map((kk, i) => {
            const s = entries[kk]?.sleep;
            if (typeof s !== 'number') return null;
            const h = Math.max(2, sh(s));
                        const fill = s < SHORT ? '#B8A5D6' : s > LONG ? '#6b5a8e' : '#7FA37A';
            if (s === 0) {
              // A night with no sleep: small mark plus a "0" so it can't be missed.
              return (
                <g key={kk}>
                  <rect x={x(i) - barW / 2} y={SLEEP_H - 3} width={barW} height="3" rx="1.5" fill="#B8A5D6" />
                  <text x={x(i)} y={SLEEP_H - 6} className="chart-label" textAnchor="middle" fill="#6b5a8e">0</text>
                </g>
              );
            }
            return <rect key={kk} x={x(i) - barW / 2} y={SLEEP_H - h} width={barW} height={h} rx={Math.min(2.5, barW / 2)} fill={fill} />;
          })}
          {usual != null && (
            <line x1="0" x2={W} y1={SLEEP_H - sh(usual)} y2={SLEEP_H - sh(usual)} stroke="#4A3B6B" strokeDasharray="3 3" opacity=".45" />
          )}
          {marker(SLEEP_H)}
        </svg>

        <div className="sc-head">Energy</div>
        <svg viewBox={`0 0 ${W} 26`} className="chart" role="img" aria-label="Energy over time">
          {keys.map((kk, i) => {
            const lv = ENERGY_LV[entries[kk]?.energy];
            if (lv == null) return null;
            const h = [5, 10, 16][lv];
            return (
              <g key={kk}>
                <rect x={x(i) - batW / 2} y="4" width={batW} height="19" rx="2" fill="none" stroke="#b5b0a6" strokeWidth="1" />
                <rect x={x(i) - batW / 2 + 1.5} y={22 - h} width={Math.max(1, batW - 3)} height={h - 0.5} rx="1" fill={['#B8A5D6', '#7FA37A', '#F5D77A'][lv]} />
              </g>
            );
          })}
          {marker(26)}
        </svg>

        <div className="sc-axis">
          <span>{prettyDate(keys[0])}</span>
          <span>{prettyDate(keys[Math.floor((n - 1) / 2)])}</span>
          <span>Today</span>
        </div>
      </div>

      {interactive && (
        <div className="sc-day" aria-live="polite">
                    {k == null ?  (
            <span className="soft-note">Tap or slide across the chart to see any day.</span>
          ) : (
            <>
              <b>{prettyDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
              {e ? (
                <p>{label(e.mood)} · slept {e.sleep} h · {e.energy?.toLowerCase()} energy</p>
              ) : (
                <p>No check-in this day.</p>
              )}
                            {tagsThatDay.length > 0 && <p className="sc-did">Happened: {tagsThatDay.join(', ')}</p>}
              {did.length > 0 && <p className="sc-did">Did: {did.map((d) => `${d.emoji} ${d.text}`).join(', ')}</p>}
              {e?.note && <p className="sc-quote">“{e.note}”</p>}
              {wrote.map((j) => <p key={j.id} className="sc-quote">✉ “{j.text.length > 140 ? j.text.slice(0, 140) + '…' : j.text}”</p>)}
            </>
          )}
        </div>
      )}
    </div>
  );
}