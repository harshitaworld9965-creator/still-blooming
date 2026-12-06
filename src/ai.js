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
  if (!r.ok) throw new Error(data.error === 'GEMINI_API_KEY is not set in Vercel' ? data.error : 'The pug couldn’t read that just now. Try again, or add it by hand.');
  return data;
}