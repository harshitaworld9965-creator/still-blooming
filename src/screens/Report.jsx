import { useStore } from '../store.jsx';
import { lastNDays, stats, moodLabel, prettyDate, download } from '../lib.js';
import { MoodChart } from './Sky.jsx';
import { Chevron } from '../components/ui.jsx';

export default function Report({ back }) {
  const { state } = useStore();
  const keys = lastNDays(30);
  const s = stats(state.entries, keys);
  const rows = keys.filter((k) => state.entries[k]);

  const csv = () => {
    const lines = [['Date', 'Mood (-3 to +3)', 'Mood label', 'Sleep (h)', 'Energy', 'Note']];
    rows.forEach((k) => {
      const e = state.entries[k];
      lines.push([k, e.mood, moodLabel(e.mood), e.sleep, e.energy, (e.note || '').replace(/"/g, '""')]);
    });
    download('still-blooming-30-days.csv', lines.map((l) => l.map((c) => `"${c}"`).join(',')).join('\n'), 'text/csv');
  };

  return (
    <div className="screen page report">
      <div className="page-head no-print">
        <button className="back" onClick={back}><Chevron dir="left" /> Sky</button>
        <h1>For my doctor</h1>
        <p className="soft-note on-grass">A clean summary of the last 30 days. Print it, save it as a PDF, or download the data.</p>
      </div>

      <section className="card print-sheet">
        <h2>Mood & sleep summary</h2>
        <p className="soft-note">
          {state.name ? `${state.name} · ` : ''}{prettyDate(keys[0], { day: 'numeric', month: 'long' })} to {prettyDate(keys[29], { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <p className="soft-note">Mood scale: −3 Heavy, −2 Rainy, −1 Grey, 0 Steady, +1 Bright, +2 Buzzing, +3 Wired.</p>
        <MoodChart keys={keys} entries={state.entries} />
        <div className="stat-row">
          <div className="stat"><span>Days logged</span><b>{s.logged}</b></div>
          <div className="stat"><span>Steady days</span><b>{s.steady}</b></div>
          <div className="stat"><span>Avg sleep</span><b>{s.avg == null ? '–' : `${s.avg.toFixed(1)}h`}</b></div>
          <div className="stat"><span>Shifts (3+ days)</span><b>{s.shifts}</b></div>
        </div>
        <table className="report-table">
          <thead>
            <tr><th>Date</th><th>Mood</th><th>Sleep</th><th>Energy</th><th>Note</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan="5">No check-ins yet.</td></tr>}
            {rows.map((k) => {
              const e = state.entries[k];
              return (
                <tr key={k}>
                  <td>{prettyDate(k)}</td>
                  <td>{e.mood > 0 ? `+${e.mood}` : e.mood} {moodLabel(e.mood)}</td>
                  <td>{e.sleep}h</td>
                  <td>{e.energy}</td>
                  <td>{e.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="no-print">
        <button className="btn big" onClick={() => window.print()}>Print or save as PDF</button>
        <button className="btn big light" onClick={csv}>Download as spreadsheet (CSV)</button>
      </div>
    </div>
  );
}
