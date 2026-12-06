import { useState } from 'react';
import { useStore } from '../store.jsx';
import { keyOf, addDays, lastNDays, haptic } from '../lib.js';
import { Art } from './ui.jsx';
import { askAI, dataText } from '../ai.js';
import { allTags } from '../screens/Happened.jsx';

// Monday of the current week, as YYYY-MM-DD. One letter per week.
const weekOf = (d = new Date()) => keyOf(addDays(d, -((d.getDay() + 6) % 7)));
const pretty = (k) => new Date(`${k}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function WeeklyLetter() {
  const { state, update } = useStore();
  const letters = state.pugLetters || {};
  const week = weekOf();
  const thisWeek = letters[week];
  const [open, setOpen] = useState(null); // week key being read
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const days = lastNDays(7);
  const logged = days.filter((k) => state.entries[k]).length;
  const past = Object.keys(letters).filter((k) => k !== week).sort().reverse();

  const write = async () => {
    setErr('');
    setBusy(true);
    try {
      const res = await askAI('letter', { name: state.name || '', log: dataText(state, days, allTags(state)) });
      if (res.text) {
        haptic(18);
        update((s) => ({ pugLetters: { ...(s.pugLetters || {}), [week]: { text: res.text, at: Date.now() } } }));
        setOpen(week);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card letter-card">
      <div className="ai-head">
        <Art name="i-envelope" size={40} />
        <b className="grow">A letter from the pug</b>
      </div>

      {thisWeek ? (
        open === week ? (
          <p className="letter-body">{thisWeek.text}</p>
        ) : (
          <button className="btn big light" onClick={() => { haptic(10); setOpen(week); }}>💌 Open this week’s letter</button>
        )
      ) : (
        <button className="btn big light" onClick={write} disabled={busy || logged < 3}>
          {busy ? 'The pug is writing…' : logged < 3 ? `Check in ${3 - logged} more day${3 - logged > 1 ? 's' : ''} this week for a letter` : '💌 Ask the pug for this week’s letter'}
        </button>
      )}
      {err && <p className="soft-note" style={{ marginTop: 8 }}>{err}</p>}

      {past.length > 0 && (
        <div className="past-letters">
          <div className="grp">Past letters</div>
          {past.map((k) => (
            <div key={k}>
              <button className="link" onClick={() => setOpen(open === k ? null : k)}>Week of {pretty(k)}</button>
              {open === k && <p className="letter-body">{letters[k].text}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}