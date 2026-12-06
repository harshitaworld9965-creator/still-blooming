import { useEffect, useState } from 'react';
import { moodLabel, lastNDays, todayKey } from './lib.js';

// Talks to our own /api/ai function (which talks to Gemini). Works on the deployed site only.

// Kept in sync with api/ai.js. If this matches, the AI is skipped and people to call are shown.
export const CRISIS = /suicid|kill (my ?self|me)|end (it all|my life)|want to die|wanna die|don'?t want to (live|be alive|be here)|self[- ]?harm|hurt my ?self|cut my ?self|marna (hai|chahti|chahta)|mar jaa?u|jeena nahi|khud ko (khatam|maar)/i;

export async function askAI(task, payload) {
  let r;
  try {
    r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, ...payload }),
    });
  } catch {
    throw new Error('You seem to be offline. Try again when you’re connected.');
  }
  if (r.status === 429) throw new Error('The pug needs a little rest. The free AI limit is used up for now. Try again later.');
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error === 'GEMINI_API_KEY is not set in Vercel' ? data.error : 'The pug couldn’t answer just now. Try again in a bit.');
  return data;
}

// Small cache on this device, so the same question doesn't use up the free limit twice.
export const cache = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(`sb-ai:${key}`)); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(`sb-ai:${key}`, JSON.stringify(value)); } catch { /* full */ }
  },
};

// Your log, written out as plain lines the AI can read. One line per day.
export function dataText(state, keys, allTags) {
  const label = Object.fromEntries(allTags.map((t) => [t.id, t.label]));
  return keys
    .map((k) => {
      const e = state.entries[k];
      const day = new Date(`${k}T12:00`).toLocaleDateString('en-IN', { weekday: 'short' });
      const moments = (state.events?.[k] || []).map((m) => {
        const tags = (m.tags || [m.tag]).map((t) => label[t] || t).join(' + ');
        const feel = m.feel && m.feel !== 'neutral' ? ` (${m.feel}${m.strength === 'lot' ? ' a lot' : ''})` : '';
        return `${tags}${feel}${m.note ? ` "${m.note}"` : ''}`;
      });
      const did = (state.done[k] || []).map((d) => d.text);
      if (!e && !moments.length && !did.length) return `${k} ${day}: not logged`;
      const parts = [
        e ? `mood ${e.mood > 0 ? '+' : ''}${e.mood} ${moodLabel(e.mood)}` : 'no check-in',
        e ? `slept ${e.sleep}h` : null,
        e?.energy ? `energy ${e.energy.toLowerCase()}` : null,
        moments.length ? `happened: ${moments.join('; ')}` : null,
        did.length ? `did: ${did.join('; ')}` : null,
        e?.note ? `note: "${e.note}"` : null,
      ].filter(Boolean);
      return `${k} ${day}: ${parts.join(', ')}`;
    })
    .join('\n');
}

// The pug's reply on Today. Starts with the simple built-in line,
// then swaps in an AI reply once you've checked in (at most a few times a day).
export function usePugReply(state, entry, fallback, allTags) {
  const today = todayKey();
  const sig = entry ? `${entry.mood}|${entry.sleep}|${entry.energy}|${entry.note || ''}` : null;
  const saved = cache.get(`reply-${today}`);
  const [text, setText] = useState(saved?.sig === sig ? saved.text : null);

  useEffect(() => {
    if (!entry) return;
    const now = cache.get(`reply-${today}`) || { count: 0 };
    if (now.sig === sig) { setText(now.text); return; }
    if (CRISIS.test(entry.note || '')) {
      setText('That sounds really heavy. Please call someone you trust, or Tele-MANAS on 14416. You don’t have to hold this alone.');
      return;
    }
    if ((now.count || 0) >= 4) return; // keep the daily limit for other things
    // Wait a moment so tapping through mood, energy and sleep only asks once.
    const t = setTimeout(async () => {
      try {
        const res = await askAI('reply', {
          name: state.name || '',
          today: dataText(state, [today], allTags),
          recent: dataText(state, lastNDays(4).slice(0, 3), allTags),
        });
        if (res.text) {
          cache.set(`reply-${today}`, { sig, text: res.text, count: (now.count || 0) + 1 });
          setText(res.text);
        }
      } catch {
        /* keep the built-in line */
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [sig]);

  return text || fallback;
}