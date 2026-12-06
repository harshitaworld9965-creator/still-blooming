import { useState } from 'react';
import { useStore } from '../store.jsx';
import { todayKey } from '../lib.js';
import { Art } from './ui.jsx';
import { askAI, cache, dataText, CRISIS } from '../ai.js';
import { allTags } from '../screens/Happened.jsx';

// "Explain my sky" and "Ask your sky", shown on the Sky screen.
export default function SkyAI({ keys, period }) {
  const { state } = useStore();
  const tags = allTags(state);
  const cacheKey = `explain-${todayKey()}-${keys.length}`;

  const [explain, setExplain] = useState(() => cache.get(cacheKey)?.text || '');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState(null); // { q, text } or { crisis: true }

  const logged = keys.filter((k) => state.entries[k]).length;

  const runExplain = async () => {
    setErr('');
    setBusy('explain');
    try {
      const res = await askAI('explain', { log: dataText(state, keys, tags), period });
      if (res.text) {
        setExplain(res.text);
        cache.set(cacheKey, { text: res.text });
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  };

  const runAsk = async () => {
    setErr('');
    if (CRISIS.test(q)) { setAnswer({ crisis: true }); return; }
    setBusy('ask');
    try {
      // Questions look at the last 90 days, whatever range the chart shows.
      const all = Array.from({ length: 90 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (89 - i));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      });
      const res = await askAI('ask', { log: dataText(state, all, tags), question: q });
      setAnswer(res.crisis ? { crisis: true } : { q, text: res.text });
      setQ('');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <section className="card ai-card">
        <div className="ai-head">
          <Art name="pug-face" size={40} />
          <b className="grow">Explain my sky</b>
          {explain && (
            <button className="link" onClick={runExplain} disabled={!!busy}>{busy === 'explain' ? '…' : 'Refresh'}</button>
          )}
        </div>
        {explain ? (
          <p className="ai-text">{explain}</p>
        ) : (
          <button className="btn big light" onClick={runExplain} disabled={!!busy || logged < 2}>
            {busy === 'explain' ? 'Reading your sky…' : logged < 2 ? 'Check in for a couple of days first' : `✨ Explain ${period.toLowerCase()}`}
          </button>
        )}
      </section>

      <section className="card ai-card">
        <div className="ai-head">
          <span className="ai-q">?</span>
          <b className="grow">Ask your sky</b>
        </div>
        {answer?.crisis ? (
          <div className="crisis-box plain">
            <b>That sounds really hard. Please reach someone now.</b>
            {(state.people || []).map((p, i) => (
              <a key={i} className="btn big light call" href={`tel:${p.phone.replace(/\s/g, '')}`}>📞 {p.name}</a>
            ))}
            <a className="btn big call" href="tel:14416">📞 Tele-MANAS 14416 (free, 24/7)</a>
            <p className="soft-note">If you’re in danger right now, call 112.</p>
          </div>
        ) : answer ? (
          <div className="ai-answer">
            <small>“{answer.q}”</small>
            <p className="ai-text">{answer.text}</p>
          </div>
        ) : (
          <div className="chips ai-suggest">
            {['What usually comes before my bright spells?', 'How was my sleep before my last low patch?', 'What has helped on my better days?'].map((s) => (
              <button key={s} className="chip" onClick={() => setQ(s)}>{s}</button>
            ))}
          </div>
        )}
        <div className="inline-form">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && q.trim() && runAsk()} placeholder="Ask anything about your days…" />
          <button className="btn small" onClick={runAsk} disabled={!q.trim() || !!busy}>{busy === 'ask' ? '…' : 'Ask'}</button>
        </div>
      </section>
      {err && <p className="soft-note center on-grass">{err}</p>}
    </>
  );
}