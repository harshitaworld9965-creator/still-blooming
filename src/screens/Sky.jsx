import { useState } from 'react';
import { useStore } from '../store.jsx';
import { lastNDays, stats, recentShift, prettyDate } from '../lib.js';
import { Scene, Pug, Art } from '../components/ui.jsx';
import PastDaySheet from '../components/PastDaySheet.jsx';

const RANGES = [
  { n: 7, label: 'Week' },
  { n: 30, label: 'Month' },
  { n: 90, label: '3 Months' },
];

export function MoodChart({ keys, entries }) {
  const W = 340;
  const H = 130;
  const pad = 14;
  const n = keys.length;
  const x = (i) => pad + (n === 1 ? 0 : (i * (W - 2 * pad)) / (n - 1));
  const y = (m) => H / 2 - (m * (H / 2 - 14)) / 3;

  // Break the line where days weren't logged.
  const segments = [];
  let cur = [];
  keys.forEach((k, i) => {
    const e = entries[k];
    if (e) cur.push([x(i), y(e.mood)]);
    else if (cur.length) {
      segments.push(cur);
      cur = [];
    }
  });
  if (cur.length) segments.push(cur);

  const barW = Math.max(1.5, ((W - 2 * pad) / n) * 0.6);
  const SH = 54;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Mood over time">
        <defs>
          <clipPath id="chartclip"><rect width={W} height={H} rx="12" /></clipPath>
        </defs>
        <g clipPath="url(#chartclip)">
          <rect width={W} height={H / 2} fill="#FBEFC7" />
          <rect y={H / 2} width={W} height={H / 2} fill="#E9E0F3" />
        </g>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#4A3B6B" strokeDasharray="5 5" opacity=".5" />
        <text x="8" y="16" className="chart-label">Up</text>
        <text x="8" y={H / 2 - 5} className="chart-label">Steady</text>
        <text x="8" y={H - 7} className="chart-label">Low</text>
        {segments.map((s, i) =>
          s.length > 1 ? (
            <polyline key={i} points={s.map((p) => p.join(',')).join(' ')} fill="none" stroke="#4A3B6B" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          ) : null
        )}
        {n <= 31 && segments.flat().map(([px, py], i) => <circle key={i} cx={px} cy={py} r="3.6" fill="#4A3B6B" />)}
        {n > 31 && segments.filter((s) => s.length === 1).map(([[px, py]], i) => <circle key={i} cx={px} cy={py} r="2.5" fill="#4A3B6B" />)}
      </svg>

      <div className="sleep-head">Sleep <small className="soft-note">· lavender = under 5 h</small></div>
      <svg viewBox={`0 0 ${W} ${SH + 16}`} className="chart" role="img" aria-label="Sleep over time">
        {keys.map((k, i) => {
          const s = entries[k]?.sleep;
          if (typeof s !== 'number') return null;
          const h = Math.max(2, (Math.min(s, 12) / 12) * SH);
          return <rect key={k} x={x(i) - barW / 2} y={SH - h} width={barW} height={h} rx={Math.min(3, barW / 2)} fill={s < 5 ? '#B8A5D6' : '#7FA37A'} />;
        })}
        <text x={pad} y={SH + 14} className="chart-label" textAnchor="start">{prettyDate(keys[0])}</text>
        <text x={W - pad} y={SH + 14} className="chart-label" textAnchor="end">Today</text>
      </svg>

      <div className="sleep-head">Energy</div>
      <svg viewBox={`0 0 ${W} 64`} className="chart" role="img" aria-label="Energy over time">
        {[['High', 10], ['Okay', 32], ['Low', 54]].map(([l, yy]) => (
          <g key={l}>
            <line x1={pad + 26} x2={W - pad} y1={yy} y2={yy} stroke="#EDE6F6" strokeWidth="2" />
            <text x={0} y={yy + 3} className="chart-label">{l}</text>
          </g>
        ))}
        {(() => {
          const ey = { High: 10, Okay: 32, Low: 54 };
          const ex = (i) => pad + 26 + (n === 1 ? 0 : (i * (W - 2 * pad - 26)) / (n - 1));
          const pts = keys.map((k, i) => (entries[k]?.energy ? [ex(i), ey[entries[k].energy], entries[k].energy] : null));
          const fill = { High: '#F5D77A', Okay: '#7FA37A', Low: '#B8A5D6' };
          return pts.map((p, i) => p && <circle key={i} cx={p[0]} cy={p[1]} r={n > 31 ? 2.6 : 5} fill={fill[p[2]]} />);
        })()}
      </svg>
    </div>
  );
}

export default function Sky({ go }) {
  const { state } = useStore();
  const [range, setRange] = useState(30);
  const [adding, setAdding] = useState(false);
  const keys = lastNDays(range);
  const s = stats(state.entries, keys);
  const shift = recentShift(state.entries);

  let insight = shift?.text;
  if (!insight)
    insight = s.logged < 3
      ? 'Check in for a few days and your sky will start to take shape.'
      : 'Your sky has been fairly settled lately. Noticing that matters too.';

  return (
    <div className="screen">
      <Scene bg="sky" height={270}>
        <div className="stage"><Pug face="calm" size={130} /></div>
      </Scene>

      <div className="content">
        <div className="title-row">
          <h1 className="on-grass">Your sky</h1>
          <div className="chips">
            {RANGES.map((r) => (
              <button key={r.n} className={`chip light ${range === r.n ? 'on' : ''}`} onClick={() => setRange(r.n)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <section className="card">
          <MoodChart keys={keys} entries={state.entries} />
        </section>

        <button className="btn big light" onClick={() => setAdding(true)}>+ Add a past day</button>

        <div className="stat-row">
          <div className="card stat"><span>Steady days</span><b>{s.steady}</b></div>
          <div className="card stat"><span>Avg sleep</span><b>{s.avg == null ? '–' : `${s.avg.toFixed(1)}h`}</b></div>
          <div className="card stat"><span>Shifts noticed</span><b>{s.shifts}</b></div>
        </div>

        <div className="card row-card">
          <Art name="pug-face" size={46} />
          <p className="grow">{insight}</p>
        </div>

        <button className="btn big" onClick={() => go('report')}>Share with my doctor</button>
      </div>

      <PastDaySheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}