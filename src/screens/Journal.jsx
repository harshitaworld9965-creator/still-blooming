import { useMemo, useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { todayKey, keyOf, haptic } from '../lib.js';
import { Scene, Pug, Art, Confetti, moodArt } from '../components/ui.jsx';

// Everyday prompts, and softer ones for heavy days.
const PROMPTS = [
  'What’s one small thing that went okay today?',
  'What are you carrying today that you’d like to put down?',
  'Who or what made you feel a little safer this week?',
  'What does your body need right now?',
  'Describe your sky today in three words.',
  'What’s something you’re looking forward to, even a tiny thing?',
  'What would you tell a friend who had the day you had?',
  'What helped the last time things felt like this?',
  'What’s one thing you did today just for you?',
  'What are you proud of, even if nobody saw it?',
  'What’s been on your mind the most today?',
  'If today had a soundtrack, what would it be?',
  'What do you want to remember about this week?',
  'What’s one kind thing you could do for tomorrow-you?',
];
const GENTLE = [
  'You don’t have to explain. Just one word for how today feels.',
  'What’s one thing that would make the next hour a little easier?',
  'Is there anything you need to let out? You can write it messy.',
  'What’s one small comfort within reach right now?',
];
const UP = [
  'What’s filling your head right now? Put it here so it can rest.',
  'Is there anything you want to do quickly that could wait until tomorrow?',
  'How did you sleep, and how do you want tonight to go?',
];

export default function Journal({ mode }) {
  const { state, update } = useStore();
  const todayMood = state.entries[todayKey()]?.mood;
  const pool = mode === 'gentle' ? GENTLE : mode === 'quiet' ? UP : PROMPTS;
  const dayNum = Math.floor(Date.now() / 86400000);

  const [shift, setShift] = useState(0);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(null);
  const [cheer, setCheer] = useState(0);
  const [burst, setBurst] = useState(0);
  const [saved, setSaved] = useState(false);
  const [free, setFree] = useState(false);

  const prompt = free ? null : pool[(dayNum + shift) % pool.length];

  const save = () => {
    if (!text.trim()) return;
    update((s) => ({
      journal: [{ id: newId(), text: text.trim(), prompt, created: Date.now(), mood: todayMood ?? null }, ...s.journal],
    }));
    setText('');
    setCheer((c) => c + 1);
    if (mode !== 'quiet') setBurst((b) => b + 1);
    setSaved(true);
    haptic(18);
    setTimeout(() => setSaved(false), 2400);
  };

  const remove = (id) => {
    if (window.confirm('Delete this entry? This can’t be undone.')) {
      update((s) => ({ journal: s.journal.filter((j) => j.id !== id), deleted: [...s.deleted, id] }));
      setOpen(null);
    }
  };

  // Group past entries by month.
  const groups = useMemo(() => {
    const out = [];
    for (const j of state.journal) {
      const d = new Date(j.created);
      const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      if (!out.length || out[out.length - 1].label !== label) out.push({ label, items: [] });
      out[out.length - 1].items.push(j);
    }
    return out;
  }, [state.journal]);

  const today = todayKey();
  const dateLabel = (ts) => {
    const k = keyOf(new Date(ts));
    const time = new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    if (k === today) return `Today, ${time}`;
    return new Date(ts).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + `, ${time}`;
  };

  return (
    <div className="screen">
      <Scene bg="home" height={300} position="80% 100%">
        <div className="bubble">{saved ? 'Thank you for telling me. It’s kept safe here.' : 'Want to write something down?'}</div>
        <div className="stage"><Pug face={saved ? 'happy' : 'calm'} size={140} cheer={cheer} /></div>
      </Scene>

      <div className="content">
        <section className="card prompt-card">
          <div className="prompt-head">
            <Art name="pug-face" size={44} />
            <p className="grow">{prompt ?? 'Write whatever you like.'}</p>
          </div>
          <textarea
            className="write"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={prompt ? 'Start anywhere…' : 'Dear diary…'}
          />
          <div className="prompt-actions">
            {free ? (
              <button className="shuffle" onClick={() => { haptic(8); setFree(false); }}>Use a prompt</button>
            ) : (
              <div>
                <button className="shuffle" onClick={() => { haptic(8); setShift((n) => n + 1); }}>↻ Another prompt</button>
                <button className="shuffle" onClick={() => { haptic(8); setFree(true); }}> · Free write</button>
              </div>
            )}
            <button className="btn" onClick={save} disabled={!text.trim()}>Save</button>
          </div>
        </section>

        {state.journal.length === 0 && (
          <p className="soft-note center on-grass">Your entries will gather here. Only you can see them.</p>
        )}

        {groups.map((g) => (
          <div key={g.label} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 className="month-label">{g.label}</h3>
            {g.items.map((j, i) => {
              const isOpen = open === j.id;
              return (
                <div key={j.id} className={`card entry ${isOpen ? 'open' : ''} ${i === 0 && saved ? 'saved-pop' : ''}`}>
                  <button className="entry" onClick={() => { haptic(6); setOpen(isOpen ? null : j.id); }} aria-expanded={isOpen}>
                    <div className="entry-top">
                      {typeof j.mood === 'number' && <Art name={moodArt(j.mood)} size={28} />}
                      <span className="entry-date grow">{dateLabel(j.created)}</span>
                    </div>
                    {j.prompt && <p className="entry-prompt">{j.prompt}</p>}
                    <p className="entry-text">{j.text}</p>
                  </button>
                  {isOpen && (
                    <div className="entry-foot">
                      <button className="link" onClick={() => remove(j.id)}>Delete</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <Confetti burst={burst} />
    </div>
  );
}
