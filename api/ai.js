// Vercel serverless function: the only place that talks to Gemini.
// Your key lives in Vercel → Settings → Environment Variables as GEMINI_API_KEY,
// so it never ends up inside the app where someone could copy it.

const MODEL = 'gemini-flash-latest'; // Google's alias that always points to the newest Flash model
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// Same check as the app: if someone writes about wanting to die or hurt themselves,
// we don't send it to the AI at all. The app shows real people to call instead.
export const CRISIS = /suicid|kill (my ?self|me)|end (it all|my life)|want to die|wanna die|don'?t want to (live|be alive|be here)|self[- ]?harm|hurt my ?self|cut my ?self|marna (hai|chahti|chahta)|mar jaa?u|jeena nahi|khud ko (khatam|maar)/i;

const RULES = `You are the pug companion inside "Still Blooming", a personal mood app for someone living with bipolar disorder.
Hard rules: never diagnose, never give medical or medication advice, never suggest changing treatment, never act as a therapist.
Be warm, plain and specific. Short sentences. Speak to the person as "you". No lists, no headings, at most one emoji.
The person may write in English, Hindi or Hinglish. Understand all of them; reply in simple English.`;

const SCALE = `Mood scale: -3 Heavy, -2 Rainy, -1 Grey, 0 Steady, +1 Bright, +2 Buzzing, +3 Wired.
Rainy/Heavy days are the low side; Buzzing/Wired days are the up side. Very short sleep together with rising mood can be an early sign of going up; very long sleep often comes with low days.`;

function momentPrompt(text, tags) {
  return `${RULES}

Turn this short note about something that happened into structured data for the app.

Available tags (use only these ids):
${tags.map((t) => `- ${t.id}: ${t.label}`).join('\n')}

Return JSON only, in exactly this shape:
{
  "moments": [
    {
      "tags": ["tag ids that fit this moment"],
      "feel": "drained" | "neutral" | "lifted",
      "strength": "little" | "lot",
      "note": "a short neutral summary in the person's own words, max 60 characters",
      "time": "HH:MM in 24h ONLY if the note states a clock time (like 'at 4' or '3am'), otherwise null. Never guess."
    }
  ],
  "newTag": { "label": "short label", "emoji": "one emoji" } or null
}

Split the note into separate moments only if it clearly describes different events.
"Stayed up till 3" or "slept at 3am" means the late tag. Use newTag only if something important fits none of the tags.

The note: """${text}"""`;
}

const explainPrompt = (log, period) => `${RULES}
${SCALE}

Here is the person's log for ${period}, one line per day:
${log}

Explain their sky in 4 to 6 short sentences. Point out concrete patterns that link mood, sleep, energy and what happened, using dates.
Mention one thing that seemed to help or went well. If something looks like the start of a shift, say so gently, without alarm.
If there is very little data, say that briefly and stop.`;

const askPrompt = (log, question) => `${RULES}
${SCALE}

Here is the person's log, one line per day:
${log}

Their question: """${question}"""

Answer using only this log, with dates where useful, in at most 5 short sentences.
If the log can't answer it, say so kindly. If they ask for medical or medication advice, say that's one for their doctor.`;

const replyPrompt = (name, today, recent) => `${RULES}
${SCALE}

Today's check-in${name ? ` from ${name}` : ''}:
${today}

The days just before:
${recent}

Write ONE or two short sentences (max 30 words) that respond warmly to today specifically.
On heavy days be soft and ask nothing of them. On up days (+2, +3) or after short sleep, gently nudge toward slowing down and resting, without lecturing.`;

const letterPrompt = (name, log) => `${RULES}
${SCALE}

Here is the past week from ${name || 'the person'}'s log, one line per day:
${log}

Write a short letter (90 to 130 words) from the pug to ${name || 'them'} about this week.
Notice what was hard and what helped, with specifics from the log. End with one small, kind thought for next week.
Start with "Dear ${name || 'you'}," and sign off "— your pug".`;

async function callGemini(prompt, key, json) {
  const r = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: json
        ? { temperature: 0.2, responseMimeType: 'application/json' }
        : { temperature: 0.7 },
    }),
  });
  if (r.status === 429) return { status: 429 };
  if (!r.ok) return { status: 502, detail: (await r.text()).slice(0, 300) };
  const data = await r.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  return { status: 200, text };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY is not set in Vercel' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const { task } = body;
  const cut = (s, n) => String(s || '').slice(0, n);

  // Anything the person typed directly is checked first.
  if (CRISIS.test(`${body.text || ''} ${body.question || ''}`)) return res.status(200).json({ crisis: true });

  let prompt;
  let json = false;
  if (task === 'moment') {
    if (!String(body.text || '').trim()) return res.status(400).json({ error: 'Nothing to read' });
    prompt = momentPrompt(cut(body.text, 1000), (body.tags || []).slice(0, 60));
    json = true;
  } else if (task === 'explain') {
    prompt = explainPrompt(cut(body.log, 20000), cut(body.period, 40));
  } else if (task === 'ask') {
    if (!String(body.question || '').trim()) return res.status(400).json({ error: 'No question' });
    prompt = askPrompt(cut(body.log, 20000), cut(body.question, 400));
  } else if (task === 'reply') {
    prompt = replyPrompt(cut(body.name, 40), cut(body.today, 1500), cut(body.recent, 3000));
  } else if (task === 'letter') {
    prompt = letterPrompt(cut(body.name, 40), cut(body.log, 6000));
  } else {
    return res.status(400).json({ error: 'Unknown task' });
  }

  const out = await callGemini(prompt, key, json);
  if (out.status === 429) return res.status(429).json({ error: 'rest' });
  if (out.status !== 200) return res.status(502).json({ error: 'AI error', detail: out.detail });

  if (!json) return res.status(200).json({ text: out.text });
  try {
    return res.status(200).json(JSON.parse(out.text));
  } catch {
    return res.status(502).json({ error: 'Could not read the AI reply' });
  }
}