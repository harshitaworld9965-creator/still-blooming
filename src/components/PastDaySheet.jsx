import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { MOODS, moodLabel, todayKey, haptic } from '../lib.js';
import { Sheet, Art, moodArt } from './ui.jsx';

const ENERGY = ['Low', 'Okay', 'High'];

// A bottom sheet to add or fix mood, energy and sleep for any past day.
export default function PastDaySheet({ open, onClose }) {
  const { state, update } = useStore();
  const today = todayKey();

  const [day, setDay] = useState(today);
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState('Okay');
  const [sleep, setSleep] = useState(7);

  // When the date changes, load whatever is already saved for that day.
  useEffect(() => {
    const e = state.entries[day];
    setMood(e?.mood ?? 0);
    setEnergy(e?.energy ?? 'Okay');
    setSleep(e?.sleep ?? 7);
  }, [day, open]);

  const existing = state.entries[day];

  const save = () => {
    update((s) => ({
      entries: {
        ...s.entries,
        [day]: { note: '', ...(s.entries[day] || {}), mood, energy, sleep, at: Date.now() },
      },
    }));
    haptic(18);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Add a past day">
      <div className="field">
        <span className="field-label">Date</span>
        <input
          type="date"
          className="date-input"
          value={day}
          max={today}
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
      </div>
      {existing && <p className="soft-note">This day already has a check-in. Saving will update it.</p>}

      <div className="checkin-row" style={{ marginTop: 12 }}>
        <span className="field-label">Mood</span>
        <span className="mood-now">{moodLabel(mood)}</span>
      </div>
      <div className="moods" role="radiogroup" aria-label="Mood">
        {MOODS.map((m) => (
          <button
            key={m.v}
            role="radio"
            aria-checked={mood === m.v}
            aria-label={m.label}
            className={`mood ${mood === m.v ? 'on' : ''}`}
            onClick={() => { haptic(8); setMood(m.v); }}
          >
            <Art name={moodArt(m.v)} size={34} />
          </button>
        ))}
      </div>

      <div className="field">
        <span className="field-label">Energy</span>
        <div className="chips">
          {ENERGY.map((e) => (
            <button key={e} className={`chip ${energy === e ? 'on' : ''}`} onClick={() => setEnergy(e)}>{e}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Sleep</span>
        <div className="stepper">
          <button onClick={() => setSleep((s) => Math.max(0, s - 0.5))} aria-label="Less sleep">−</button>
          <output>{sleep} h</output>
          <button onClick={() => setSleep((s) => Math.min(14, s + 0.5))} aria-label="More sleep">+</button>
        </div>
      </div>

      <button className="btn big" onClick={save}>{existing ? 'Update this day' : 'Save this day'}</button>
    </Sheet>
  );
}