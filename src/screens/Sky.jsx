import { useState } from 'react';
import { useStore } from '../store.jsx';
import { lastNDays, stats, recentShift } from '../lib.js';
import { Scene, Pug, Art } from '../components/ui.jsx';
import PastDaySheet from '../components/PastDaySheet.jsx';
import StoryChart, { tellStory } from '../components/StoryChart.jsx';
import { allTags, tagsOn } from './Happened.jsx';
import SkyAI from '../components/SkyAI.jsx';

const RANGES = [
  { n: 7, label: 'Week', period: 'This week' },
  { n: 30, label: 'Month', period: 'This month' },
  { n: 90, label: '3 Months', period: 'These three months' },
];

// The Report page still imports MoodChart from here.
export function MoodChart({ keys, entries }) {
  return <StoryChart keys={keys} entries={entries} interactive={false} />;
}

export default function Sky({ go }) {
  const { state } = useStore();
  const [range, setRange] = useState(30);
  const [adding, setAdding] = useState(false);
  const keys = lastNDays(range);
  const s = stats(state.entries, keys);
  const shift = recentShift(state.entries);

  // "What happened" tags per day, as readable text for the chart's day card.
  const tagInfo = Object.fromEntries(allTags(state).map((t) => [t.id, `${t.emoji} ${t.label}`]));
  const happened = Object.fromEntries(keys.map((k) => [k, tagsOn(state, k).map((id) => tagInfo[id]).filter(Boolean)]));

  const period = RANGES.find((r) => r.n === range).period;
  const story = tellStory(keys, state.entries, period);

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

        <div className="card row-card story-card">
          <Art name="pug-face" size={46} />
          <p className="grow">{story}</p>
        </div>

        <section className="card">
          <StoryChart keys={keys} entries={state.entries} done={state.done} journal={state.journal} happened={happened} />
        </section>
        <SkyAI keys={keys} period={period} />
        <button className="btn big light" onClick={() => setAdding(true)}>+ Add a past day</button>

        <div className="stat-row">
          <div className="card stat"><span>Steady days</span><b>{s.steady}</b></div>
          <div className="card stat"><span>Avg sleep</span><b>{s.avg == null ? '–' : `${s.avg.toFixed(1)}h`}</b></div>
          <div className="card stat"><span>Shifts noticed</span><b>{s.shifts}</b></div>
        </div>

        {shift && (
          <div className="card row-card notice">
            <Art name="pug-face" size={46} />
            <p className="grow">{shift.text}</p>
          </div>
        )}

        <button className="btn big" onClick={() => go('report')}>Share with my doctor</button>
      </div>

      <PastDaySheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}