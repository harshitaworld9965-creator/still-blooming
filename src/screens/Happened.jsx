import { useMemo, useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { todayKey, keyOf, addDays, fromKey, prettyDate, lastNDays, haptic } from '../lib.js';
import { Scene, Pug, Art } from '../components/ui.jsx';

// Built-in tags. Your own ones are saved in state.tags.
export const TAGS = [
  { id: 'argument', emoji: '😣', label: 'Argument' },
  { id: 'travel', emoji: '✈️', label: 'Travel' },
  { id: 'late', emoji: '🌙', label: 'Late night' },
  { id: 'caffeine', emoji: '☕', label: 'Caffeine' },
  { id: 'alcohol', emoji: '🍷', label: 'Alcohol' },
  { id: 'period', emoji: '🩸', label: 'Period' },
  { id: 'work', emoji: '💼', label: 'Work stress' },
  { id: 'missedmeds', emoji: '💊', label: 'Missed meds' },
  { id: 'goodnews', emoji: '🎉', label: 'Good news' },
  { id: 'people', emoji: '🫂', label: 'Saw people' },
  { id: 'ill', emoji: '🤒', label: 'Felt ill' },
  { id: 'screens', emoji: '📱', label: 'Screens late' },
];

export const allTags = (state) => [...TAGS, ...(state.tags || [])];
export const tagsOn = (state, day) => [...new Set((state.events?.[day] || []).map((e) => e.tag))];

const WINDOW = 3; // days after a tag that we look at
const MIN_DAYS = 14; // check-ins needed before showing patterns
const MIN_TIMES = 3; // a tag must happen this often to be judged

// For each tag: how often a rainy (≤ -2) or bright (≥ 2) day followed within 3 days,
// compared with how often that happens on any day. Only reports clear differences.
function findPatterns(state) {
  const entries = state.entries;
  const logged = Object.keys(entries).sort();
  if (logged.length < MIN_DAYS) return { ready: false, need: MIN_DAYS - logged.length };

  const follows = (day, test) => {
    for (let i = 0; i <= WINDOW; i++) {
      const e = entries[keyOf(addDays(fromKey(day), i))];
      if (e && test(e.mood)) return true;
    }
    return false;
  };
  const low = (m) => m <= -2;
  const up = (m) => m >= 2;
  const base = {
    low: logged.filter((d) => follows(d, low)).length / logged.length,
    up: logged.filter((d) => follows(d, up)).length / logged.length,
  };

  const out = [];
  for (const t of allTags(state)) {
    const days = Object.keys(state.events || {}).filter((d) => tagsOn(state, d).includes(t.id));
    if (days.length < MIN_TIMES) continue;
    for (const [kind, test] of [['low', low], ['up', up]]) {
      const hits = days.filter((d) => follows(d, test)).length;
      const rate = hits / days.length;
      if (hits >= 2 && rate >= 0.5 && rate >= base[kind] + 0.25) {
        out.push({ tag: t, kind, hits, times: days.length, base: Math.round(base[kind] * 10) });
      }
    }
  }
  out.sort((a, b) => b.hits / b.times - a.hits / a.times);
  return { ready: true, list: out };
}

export default function Happened() {
  const { state, update } = useStore();
  const today = todayKey();
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const [emoji, setEmoji] = useState('✨');
  const [label, setLabel] = useState('');

  const on = tagsOn(state, day);
  const tags = allTags(state);

  const toggle = (id) => {
    haptic(on.includes(id) ? 6 : 14);
    update((s) => {
      const list = s.events?.[day] || [];
      const has = list.some((e) => e.tag === id);
      const next = has ? list.filter((e) => e.tag !== id) : [...list, { id: newId(), tag: id, at: Date.now() }];
      const removed = has ? list.filter((e) => e.tag === id).map((e) => e.id) : [];
      return { events: { ...(s.events || {}), [day]: next }, deleted: [...s.deleted, ...removed] };
    });
  };

  const addTag = () => {
    const clean = label.trim();
    if (!clean) return;
    const id = `c-${newId()}`;
    update((s) => ({ tags: [...(s.tags || []), { id, emoji, label: clean }] }));
    setLabel('');
    setAdding(false);
    toggle(id);
  };

  const patterns = useMemo(() => findPatterns(state), [state.entries, state.events, state.tags]);

  // Recent days with tags, newest first
  const recent = lastNDays(14).reverse().filter((d) => d !== day && tagsOn(state, d).length);
  const byId = Object.fromEntries(tags.map((t) => [t.id, t]));

  return (
    <div className="screen">
      <Scene bg="home" height={280} position="80% 100%">
        <div className="bubble">{day === today ? 'Did anything happen today?' : 'What happened that day?'}</div>
        <div className="stage"><Pug face="happy" size={130} /></div>
      </Scene>

      <div className="content">
        <div className="title-row">
          <h1 className="on-grass">What happened</h1>
          <input
            type="date"
            className="date-chip"
            value={day}
            max={today}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            aria-label="Pick a day"
          />
        </div>

        <section className="card">
          <p className="soft-note" style={{ marginBottom: 10 }}>
            {day === today ? 'Today' : prettyDate(day, { weekday: 'long', day: 'numeric', month: 'long' })} · tap everything that fits
          </p>
          <div className="tag-grid">
            {tags.map((t) => (
              <button key={t.id} className={`tag ${on.includes(t.id) ? 'on' : ''}`} onClick={() => toggle(t.id)} aria-pressed={on.includes(t.id)}>
                <span className="tag-emoji">{t.emoji}</span>
                <span>{t.label}</span>
              </button>
            ))}
            <button className="tag add" onClick={() => setAdding((a) => !a)}>
              <span className="tag-emoji">＋</span>
              <span>Your own</span>
            </button>
          </div>

          {adding && (
            <div className="add-tag">
              <div className="emoji-row">
                {['✨', '🏥', '👪', '💔', '🎂', '😴', '🍫', '🚬', '🧾', '🌧️', '🔥', '📚'].map((e) => (
                  <button key={e} className={`emoji ${emoji === e ? 'on' : ''}`} onClick={() => setEmoji(e)}>{e}</button>
                ))}
              </div>
              <div className="inline-form">
                <input value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTag()} placeholder="e.g. Family visit" />
                <button className="btn small" onClick={addTag} disabled={!label.trim()}>Add</button>
              </div>
            </div>
          )}
        </section>

        <h3 className="on-grass" style={{ marginTop: 6 }}>What tends to come before a shift</h3>
        {!patterns.ready ? (
          <div className="card row-card">
            <Art name="pug-face" size={46} />
            <p className="grow">
              Keep checking in and tagging. After {patterns.need} more day{patterns.need > 1 ? 's' : ''} of check-ins I’ll start looking for patterns.
            </p>
          </div>
        ) : patterns.list.length === 0 ? (
          <div className="card row-card">
            <Art name="pug-face" size={46} />
            <p className="grow">Nothing stands out yet. I’ll keep watching as you tag more days.</p>
          </div>
        ) : (
          patterns.list.map((p, i) => (
            <div key={i} className={`card pattern ${p.kind}`}>
              <span className="tag-emoji big">{p.tag.emoji}</span>
              <div className="grow">
                <b>{p.tag.label} → {p.kind === 'low' ? 'a rainy day' : 'a bright day'}</b>
                <p>
                  {p.hits} of {p.times} times, a {p.kind === 'low' ? 'rainy' : 'bright'} day came within {WINDOW} days.
                  Usually that’s about {p.base} in 10.
                </p>
              </div>
            </div>
          ))
        )}
        {patterns.ready && patterns.list.length > 0 && (
          <p className="soft-note center on-grass">These are things worth noticing, not proof of cause. Worth sharing with your doctor.</p>
        )}

        {recent.length > 0 && (
          <>
            <h3 className="on-grass" style={{ marginTop: 6 }}>Recently</h3>
            {recent.map((d) => (
              <button key={d} className="card recent-day" onClick={() => setDay(d)}>
                <b>{prettyDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
                <span>{tagsOn(state, d).map((id) => byId[id] ? `${byId[id].emoji} ${byId[id].label}` : '').filter(Boolean).join('  ·  ')}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}