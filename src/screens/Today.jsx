import { useEffect, useRef, useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { MOODS, moodLabel, todayKey, flowerType, growth, recentShift, pugReply, haptic } from '../lib.js';
import { Scene, Pug, Art, Confetti, moodArt } from '../components/ui.jsx';
import { usePugReply } from '../ai.js';
import { allTags } from './Happened.jsx';

const ENERGY = ['Low', 'Okay', 'High'];

// Quick chips for things people often do. Anything typed is remembered too.
const QUICK = [
  { emoji: '💧', text: 'Drank water' },
  { emoji: '🍲', text: 'Ate a meal' },
  { emoji: '💊', text: 'Took my meds' },
  { emoji: '🚿', text: 'Showered' },
  { emoji: '🚶', text: 'Went outside' },
  { emoji: '🛏️', text: 'Got out of bed' },
  { emoji: '☎️', text: 'Talked to someone' },
  { emoji: '🧘', text: 'Rested' },
];

// Pick a friendly emoji for something typed.
const GUESS = [
  [/water|drink|chai|tea|coffee/i, '🍵'],
  [/eat|ate|meal|lunch|dinner|breakfast|food|cook/i, '🍲'],
  [/med|pill|tablet/i, '💊'],
  [/walk|outside|park|run|gym|exercise|yoga|stretch/i, '🚶'],
  [/call|talk|friend|mom|mum|dad|hubby|text/i, '☎️'],
  [/work|office|email|meeting|code|study/i, '💻'],
  [/clean|wash|laundry|dishes|tidy/i, '🧹'],
  [/read|book/i, '📖'],
  [/sleep|nap|rest/i, '😴'],
  [/shower|bath/i, '🚿'],
];
const guessEmoji = (t) => GUESS.find(([re]) => re.test(t))?.[1] || '🌱';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still awake';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Today({ mode }) {
  const { state, update } = useStore();
  const k = todayKey();
  const entry = state.entries[k];
  const done = state.done[k] || [];

  const [text, setText] = useState('');
  const [noteOpen, setNoteOpen] = useState(!!entry?.note);
  const [cheer, setCheer] = useState(0);
  const [burst, setBurst] = useState(0);
  const [toast, setToast] = useState(null);
  const inputRef = useRef(null);

  const celebrate = (title, sub) => {
    setCheer((c) => c + 1);
    if (mode !== 'quiet') setBurst((b) => b + 1);
    setToast({ title, sub, id: Math.random() });
    haptic(18);
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Mood / energy / sleep save the moment you tap.
  const setEntry = (patch) => {
    const first = !entry;
    update((s) => ({
      entries: {
        ...s.entries,
        [k]: { mood: 0, sleep: 7, energy: 'Okay', note: '', ...(s.entries[k] || {}), ...patch, at: Date.now() },
      },
    }));
    if (first) celebrate('Planted!', 'Today’s flower is in the garden.');
    else haptic(8);
  };

  const addDone = (t, emoji) => {
    const clean = t.trim();
    if (!clean) return;
    update((s) => ({
      done: { ...s.done, [k]: [...(s.done[k] || []), { id: newId(), text: clean, emoji: emoji || guessEmoji(clean), at: Date.now() }] },
    }));
    celebrate('Nicely done!', 'Your flower grew a little.');
  };
  const removeDone = (id) => {
    haptic(6);
    update((s) => ({ done: { ...s.done, [k]: (s.done[k] || []).filter((d) => d.id !== id) }, deleted: [...s.deleted, id] }));
  };

  // Chips: the defaults plus things typed recently, minus what's already done today.
  const recent = [];
  Object.keys(state.done).sort().reverse().forEach((day) => {
    (state.done[day] || []).forEach((d) => {
      if (!QUICK.some((q) => q.text === d.text) && !recent.some((r) => r.text === d.text)) recent.push(d);
    });
  });
  const chips = [...QUICK, ...recent.slice(0, 6)].filter((c) => !done.some((d) => d.text === c.text));

  const type = flowerType(entry, done.length);
  const grow = growth(state, k);
  const shift = recentShift(state.entries);
  const face = entry ? (entry.mood <= -2 ? 'sad' : entry.mood >= 2 ? 'calm' : 'happy') : 'happy';
  const name = state.name ? `, ${state.name}` : '';
  // The pug's reply: a built-in line first, then a personal AI reply once you've checked in.
  const aiBubble = usePugReply(state, entry, entry ? pugReply(entry) : null, allTags(state));
  const bubble = entry ? aiBubble : `${greeting()}${name}! How’s your sky today?`;
  
  return (
    <div className="screen">
      <Scene bg="today" height={400}>
        <div className="bubble">{bubble}</div>
        <div className="stage">
          <div className="today-flower" style={{ '--g': type === 'soil' || type === 'sprout' ? 0.8 : 0.7 + grow * 0.4 }}>
            <Art key={type} name={`i-${type}`} size={70} />
          </div>
          <Pug face={face} size={160} cheer={cheer} />
        </div>
      </Scene>

      <div className="content">
        {/* ---------- check-in, right on the page ---------- */}
        <section className="card checkin">
          <div className="checkin-row">
            <h2>Mood</h2>
            <span className="mood-now">{entry ? moodLabel(entry.mood) : 'Tap one'}</span>
          </div>
          <div className="moods" role="radiogroup" aria-label="Mood">
            {MOODS.map((m) => (
              <button
                key={m.v}
                role="radio"
                aria-checked={entry?.mood === m.v}
                aria-label={m.label}
                className={`mood ${entry?.mood === m.v ? 'on' : ''}`}
                onClick={() => setEntry({ mood: m.v })}
              >
                <Art name={moodArt(m.v)} size={34} />
              </button>
            ))}
          </div>
          <div className="mood-scale"><span>Heavy</span><span>Steady</span><span>Wired</span></div>

          <div className="field">
            <span className="field-label">Energy</span>
            <div className="chips">
              {ENERGY.map((e) => (
                <button key={e} className={`chip ${entry?.energy === e ? 'on' : ''}`} onClick={() => setEntry({ energy: e })}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Sleep</span>
            <div className="stepper">
              <button onClick={() => setEntry({ sleep: Math.max(0, (entry?.sleep ?? 7) - 0.5) })} aria-label="Less sleep">−</button>
              <output>{entry?.sleep ?? 7} h</output>
              <button onClick={() => setEntry({ sleep: Math.min(24, (entry?.sleep ?? 7) + 0.5) })} aria-label="More sleep">+</button>
            </div>
          </div>

          {noteOpen ? (
            <textarea
              rows={2}
              defaultValue={entry?.note || ''}
              onBlur={(e) => e.target.value.trim() !== (entry?.note || '') && setEntry({ note: e.target.value.trim() })}
              placeholder="Anything to remember about today?"
            />
          ) : (
            <button className="link" onClick={() => setNoteOpen(true)}>+ Add a note</button>
          )}
        </section>

        {shift && (
          <div className="card row-card">
            <Art name="pug-face" size={46} />
            <p className="grow">{shift.text}</p>
          </div>
        )}

        {/* ---------- done today ---------- */}
        <div className="sec-head">
          <h3>Done today</h3>
          <span className="rule" />
          <span className="count-pill">{done.length}</span>
        </div>

        <form
          className="add-done"
          onSubmit={(e) => {
            e.preventDefault();
            addDone(text);
            setText('');
            inputRef.current?.blur();
          }}
        >
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="I just…" enterKeyHint="done" />
          <button className="btn" disabled={!text.trim()}>Add</button>
        </form>

        {chips.length > 0 && (
          <div className="quick">
            {chips.map((c) => (
              <button key={c.text} className="quick-chip" onClick={() => addDone(c.text, c.emoji)}>
                <span>{c.emoji}</span> {c.text}
              </button>
            ))}
          </div>
        )}

        {done.length === 0 ? (
          <p className="empty center">Anything counts. Getting through today counts.</p>
        ) : (
          <div className="done-list">
            {[...done].reverse().map((d) => (
              <div key={d.id} className="done-item">
                <span className="goal-emoji">{d.emoji}</span>
                <span className="grow">
                  <b>{d.text}</b>
                  <small>{new Date(d.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small>
                </span>
                <span className="tick on" aria-hidden="true">✓</span>
                <button className="x" onClick={() => removeDone(d.id)} aria-label={`Remove ${d.text}`}>×</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Confetti burst={burst} />
      {toast && (
        <div className="toast" key={toast.id} role="status">
          <Art name="pug-face" size={38} />
          <div><b>{toast.title}</b><small>{toast.sub}</small></div>
        </div>
      )}
    </div>
  );
}
