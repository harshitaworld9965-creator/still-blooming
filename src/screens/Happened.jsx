import { useMemo, useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { todayKey, keyOf, addDays, fromKey, prettyDate, lastNDays, haptic } from '../lib.js';
import { Scene, Pug, Art, Sheet } from '../components/ui.jsx';
import { askAI, CRISIS } from '../ai.js';

// Built-in tags, grouped. Your own ones are saved in state.tags (group "Yours").
export const GROUPS = [
  { name: 'People', tags: [
    { id: 'argument', emoji: '😣', label: 'Argument' },
    { id: 'people', emoji: '🫂', label: 'Saw people' },
    { id: 'alone', emoji: '💔', label: 'Felt alone' },
  ] },
  { name: 'Body', tags: [
    { id: 'period', emoji: '🩸', label: 'Period' },
    { id: 'ill', emoji: '🤒', label: 'Felt ill' },
    { id: 'missedmeds', emoji: '💊', label: 'Missed meds' },
  ] },
  { name: 'Sleep and screens', tags: [
    { id: 'late', emoji: '🌙', label: 'Late night' },
    { id: 'screens', emoji: '📱', label: 'Screens late' },
    { id: 'caffeine', emoji: '☕', label: 'Caffeine' },
    { id: 'alcohol', emoji: '🍷', label: 'Alcohol' },
  ] },
  { name: 'Work and money', tags: [
    { id: 'work', emoji: '💼', label: 'Work stress' },
    { id: 'spend', emoji: '💸', label: 'Big spend' },
  ] },
  { name: 'Good stuff', tags: [
    { id: 'goodnews', emoji: '🎉', label: 'Good news' },
    { id: 'travel', emoji: '✈️', label: 'Travel' },
  ] },
];
export const TAGS = GROUPS.flatMap((g) => g.tags);
export const allTags = (state) => [...TAGS, ...(state.tags || [])];

// A day's moments. Older versions saved one tag per item ({ tag }); newer ones save { tags: [...] }.
const momentsOn = (state, day) => (state.events?.[day] || []).map((e) => (e.tags ? e : { ...e, tags: [e.tag] }));
export const tagsOn = (state, day) => [...new Set(momentsOn(state, day).flatMap((m) => m.tags))];

const FEELS = [
  { id: 'drained', label: 'Drained' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'lifted', label: 'Lifted' },
];
const timeOf = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const atTime = (day, hhmm) => {
  const d = fromKey(day);
  const [h, m] = (hhmm || '').split(':').map(Number);
  if (Number.isFinite(h)) d.setHours(h, Number.isFinite(m) ? m : 0);
  else d.setHours(new Date().getHours(), new Date().getMinutes());
  return d.getTime();
};

// For each rainy/bright spell start, which tags happened in the 3 days before (and on) it.
function beforeShifts(state) {
  const out = { low: { n: 0, counts: {} }, up: { n: 0, counts: {} } };
  const kindOf = (m) => (m == null ? null : m <= -2 ? 'low' : m >= 2 ? 'up' : null);
  for (const day of Object.keys(state.entries).sort()) {
    const kind = kindOf(state.entries[day]?.mood);
    if (!kind) continue;
    const prev = state.entries[keyOf(addDays(fromKey(day), -1))];
    if (kindOf(prev?.mood) === kind) continue; // only the start of a spell
    out[kind].n++;
    const seen = new Set();
    for (let i = 0; i <= 3; i++) tagsOn(state, keyOf(addDays(fromKey(day), -i))).forEach((t) => seen.add(t));
    seen.forEach((t) => (out[kind].counts[t] = (out[kind].counts[t] || 0) + 1));
  }
  for (const k of ['low', 'up']) {
    out[k].top = Object.entries(out[k].counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }
  return out;
}

/* ---------- add / edit a moment ---------- */
function MomentSheet({ open, onClose, day, draft, onSave, onDelete }) {
  const { state, update } = useStore();
  const [tags, setTags] = useState([]);
  const [feel, setFeel] = useState('neutral');
  const [strength, setStrength] = useState('little');
  const [note, setNote] = useState('');
  const [time, setTime] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newEmoji, setNewEmoji] = useState('✨');
  const [lastDraft, setLastDraft] = useState(null);

  // Load the draft each time the sheet opens with a new one.
  if (open && draft !== lastDraft) {
    setLastDraft(draft);
    setTags(draft?.tags || []);
    setFeel(draft?.feel || 'neutral');
    setStrength(draft?.strength || 'little');
    setNote(draft?.note || '');
    const t = draft?.at ? new Date(draft.at) : new Date();
    setTime(`${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`);
  }

  const flip = (id) => { haptic(8); setTags((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id])); };
  const addOwn = () => {
    const label = newLabel.trim();
    if (!label) return;
    const id = `c-${newId()}`;
    update((s) => ({ tags: [...(s.tags || []), { id, emoji: newEmoji, label }] }));
    setTags((t) => [...t, id]);
    setNewLabel('');
  };

  const groups = [...GROUPS, ...(state.tags?.length ? [{ name: 'Yours', tags: state.tags }] : [])];

  return (
    <Sheet open={open} onClose={onClose} title={draft?.id ? 'Edit moment' : 'What happened?'}>
      {groups.map((g) => (
        <div key={g.name}>
          <div className="grp">{g.name}</div>
          <div className="chips">
            {g.tags.map((t) => (
              <button key={t.id} className={`chip ${tags.includes(t.id) ? 'on' : ''}`} onClick={() => flip(t.id)}>
                {t.emoji} {t.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="inline-form">
        <select value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)} className="emoji-select" aria-label="Emoji">
          {['✨', '🏥', '👪', '🎂', '😴', '🍫', '🚬', '🧾', '🌧️', '🔥', '📚', '🎵'].map((e) => <option key={e}>{e}</option>)}
        </select>
        <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addOwn()} placeholder="Add your own tag" />
        <button className="btn small" onClick={addOwn} disabled={!newLabel.trim()}>Add</button>
      </div>

      <div className="grp">How did it feel?</div>
      <div className="seg">
        {FEELS.map((f) => (
          <button key={f.id} className={`${feel === f.id ? 'on' : ''} ${f.id}`} onClick={() => setFeel(f.id)}>{f.label}</button>
        ))}
      </div>
      {feel !== 'neutral' && (
        <div className="seg two">
          <button className={strength === 'little' ? 'on' : ''} onClick={() => setStrength('little')}>A little</button>
          <button className={strength === 'lot' ? 'on' : ''} onClick={() => setStrength('lot')}>A lot</button>
        </div>
      )}

      <div className="row2">
        <div style={{ flex: 1 }}>
          <div className="grp">Note (optional)</div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Work call went badly" />
        </div>
        <div>
          <div className="grp">Time</div>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="time-input" />
        </div>
      </div>

      <button
        className="btn big"
        disabled={!tags.length}
        onClick={() => onSave({ id: draft?.id || newId(), tags, feel, strength: feel === 'neutral' ? null : strength, note: note.trim(), at: atTime(day, time) })}
      >
        {tags.length ? (draft?.id ? 'Save changes' : 'Add moment') : 'Pick at least one tag'}
      </button>
      {draft?.id && <button className="link" style={{ display: 'block', margin: '8px auto 0' }} onClick={() => onDelete(draft.id)}>Delete this moment</button>}
    </Sheet>
  );
}

/* ---------- the screen ---------- */
export default function Happened() {
  const { state, update } = useStore();
  const today = todayKey();
  const [day, setDay] = useState(today);
  const [sheet, setSheet] = useState(null); // null | draft object
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [crisis, setCrisis] = useState(false);
  const [queue, setQueue] = useState([]); // extra moments from one AI note

  const tags = allTags(state);
  const byId = Object.fromEntries(tags.map((t) => [t.id, t]));
  const moments = momentsOn(state, day).sort((a, b) => (a.at || 0) - (b.at || 0));

  const save = (m) => {
    haptic(16);
    update((s) => {
      const list = momentsOn(s, day).filter((x) => x.id !== m.id);
      return { events: { ...(s.events || {}), [day]: [...list, m] } };
    });
    if (queue.length) {
      const [next, ...rest] = queue;
      setQueue(rest);
      setSheet(next);
    } else setSheet(null);
  };
  const remove = (id) => {
    update((s) => ({ events: { ...(s.events || {}), [day]: momentsOn(s, day).filter((x) => x.id !== id) }, deleted: [...s.deleted, id] }));
    setSheet(null);
  };

  // AI: turn a typed note into moments, then open each one to check before saving.
  const sortIt = async () => {
    setErr('');
    if (CRISIS.test(text)) { setCrisis(true); return; }
    setBusy(true);
    try {
      const res = await askAI('moment', { text, tags: tags.map((t) => ({ id: t.id, label: t.label })) });
      if (res.crisis) { setCrisis(true); return; }
      let extra = [];
      if (res.newTag?.label) {
        const id = `c-${newId()}`;
        update((s) => ({ tags: [...(s.tags || []), { id, emoji: res.newTag.emoji || '✨', label: res.newTag.label }] }));
        extra = [id];
      }
      const known = new Set(tags.map((t) => t.id));
      const drafts = (res.moments || []).map((m, i) => ({
        tags: [...(m.tags || []).filter((t) => known.has(t)), ...(i === 0 ? extra : [])],
        feel: ['drained', 'neutral', 'lifted'].includes(m.feel) ? m.feel : 'neutral',
        strength: m.strength === 'lot' ? 'lot' : 'little',
        note: m.note || '',
        at: atTime(day, m.time),
      }));
      if (!drafts.length) throw new Error('The pug couldn’t find a moment in that. Try adding it by hand.');
      setText('');
      setQueue(drafts.slice(1));
      setSheet(drafts[0]);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  // This week
  const week = lastNDays(7).flatMap((d) => momentsOn(state, d));
  const drained = week.filter((m) => m.feel === 'drained').length;
  const lifted = week.filter((m) => m.feel === 'lifted').length;
  const counts = {};
  week.forEach((m) => m.tags.forEach((t) => (counts[t] = (counts[t] || 0) + 1)));
  const topWeek = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const shifts = useMemo(() => beforeShifts(state), [state.entries, state.events]);

  return (
    <div className="screen">
      <Scene bg="home" height={290} position="80% 100%">
        <div className="bubble">{day === today ? 'Tell me what happened. I’ll sort it out.' : 'What happened that day?'}</div>
        <div className="stage"><Pug face="happy" size={110} /></div>
      </Scene>

      <div className="content">
        <div className="title-row">
          <h1 className="on-grass">Moments</h1>
          <input type="date" className="date-chip" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Pick a day" />
        </div>

        {/* AI quick add */}
        <section className="card ai-box">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => { setText(e.target.value); setCrisis(false); }}
            placeholder="Just type it… e.g. fought with mom, stayed up till 3"
          />
          <div className="ai-actions">
            <button className="link" onClick={() => setSheet({})}>+ Add by hand</button>
            <button className="btn" onClick={sortIt} disabled={!text.trim() || busy}>{busy ? 'Reading…' : '✨ Sort it out'}</button>
          </div>
          {err && <p className="soft-note" style={{ marginTop: 8 }}>{err}</p>}
        </section>

        {crisis && (
          <section className="card crisis-box">
            <b>That sounds really hard. You don’t have to hold it alone.</b>
            <p>Please reach someone now.</p>
            {(state.people || []).map((p, i) => (
              <a key={i} className="btn big light call" href={`tel:${p.phone.replace(/\s/g, '')}`}>📞 {p.name}</a>
            ))}
            <a className="btn big call" href="tel:14416">📞 Tele-MANAS 14416 (free, 24/7)</a>
            <p className="soft-note">If you’re in danger right now, call 112.</p>
          </section>
        )}

        {/* The day's timeline */}
        <h3 className="on-grass">{day === today ? 'Today' : prettyDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        {moments.length === 0 ? (
          <p className="empty">Nothing logged yet.</p>
        ) : (
          <div className="card timeline">
            {moments.map((m) => (
              <button key={m.id} className="moment" onClick={() => setSheet(m)}>
                <span className={`m-emoji ${m.feel || 'neutral'}`}>{byId[m.tags[0]]?.emoji || '✨'}</span>
                <span className="grow">
                  <b>{m.tags.map((t) => byId[t]?.label).filter(Boolean).join(' · ')}{m.at ? ` · ${timeOf(m.at)}` : ''}</b>
                  {m.note && <small>{m.note}</small>}
                  {m.feel && m.feel !== 'neutral' && (
                    <span className={`pill ${m.feel}`}>{m.feel === 'drained' ? 'drained me' : 'lifted me'}{m.strength === 'lot' ? ' a lot' : m.strength === 'little' ? ' a little' : ''}</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* This week */}
        {week.length > 0 && (
          <>
            <h3 className="on-grass">This week</h3>
            <div className="card">
              <p>{lifted} thing{lifted === 1 ? '' : 's'} lifted you, {drained} drained you.</p>
              <div className="chips" style={{ marginTop: 8 }}>
                {topWeek.map(([id, n]) => byId[id] && <span key={id} className="chip">{byId[id].emoji} {byId[id].label} ×{n}</span>)}
              </div>
            </div>
          </>
        )}

        {/* Before shifts */}
        <h3 className="on-grass">What came before your shifts</h3>
        <div className="cols2">
          {[['low', 'Before rainy spells'], ['up', 'Before bright spells']].map(([k, title]) => (
            <div key={k} className={`card shift-col ${k}`}>
              <b>{title}</b>
              <small>{shifts[k].n} spell{shifts[k].n === 1 ? '' : 's'} so far</small>
              {shifts[k].top.length === 0 ? (
                <p className="soft-note" style={{ marginTop: 6 }}>Nothing yet</p>
              ) : (
                <div className="bubbles">
                  {shifts[k].top.map(([id, n]) => byId[id] && (
                    <span key={id} className="bubble-tag" style={{ fontSize: `${Math.min(1.5, 0.85 + n * 0.15)}rem` }}>
                      {byId[id].emoji}<small>×{n}</small>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="soft-note center on-grass">Things worth noticing, not proof of cause. Worth sharing with your doctor.</p>
      </div>

      <MomentSheet
        open={sheet !== null}
        onClose={() => { setSheet(null); setQueue([]); }}
        day={day}
        draft={sheet}
        onSave={save}
        onDelete={remove}
      />
    </div>
  );
}