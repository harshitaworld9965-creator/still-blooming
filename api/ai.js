// Vercel serverless function: the only place that talks to Gemini.
// Your key lives in Vercel → Settings → Environment Variables as GEMINI_API_KEY,
// so it never ends up inside the app where someone could copy it.

const MODEL = 'gemini-flash-latest'; // Google's alias that always points to the newest Flash model
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// Same check as the app: if someone writes about wanting to die or hurt themselves,
// we don't send it to the AI at all. The app shows real people to call instead.
export const CRISIS = /suicid|kill (my ?self|me)|end (it all|my life)|want to die|wanna die|don'?t want to (live|be alive|be here)|self[- ]?harm|hurt my ?self|cut my ?self|marna (hai|chahti|chahta)|mar jaa?u|jeena nahi|khud ko (khatam|maar)/i;

const RULES = `You are a small helper inside "Still Blooming", a personal mood app for someone living with bipolar disorder.
Hard rules: never diagnose, never give medical or medication advice, never act as a therapist. Be warm, brief and plain.
The person may write in English, Hindi or Hinglish. Understand all of them.`;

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
      "time": "HH:MM in 24h if a time is mentioned or clearly implied, otherwise null"
    }
  ],
  "newTag": { "label": "short label", "emoji": "one emoji" } or null
}

Split the note into separate moments only if it clearly describes different events.
"Stayed up till 3" or "slept at 3am" means the late tag. Use newTag only if something important fits none of the tags.

The note: """${text}"""`;
}

async function callGemini(prompt, key) {
  const r = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    }),
  });
  if (r.status === 429) return { status: 429 };
  if (!r.ok) return { status: 502, detail: (await r.text()).slice(0, 300) };
  const data = await r.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  return { status: 200, text };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY is not set in Vercel' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const { task, text = '', tags = [] } = body;

  if (CRISIS.test(text)) return res.status(200).json({ crisis: true });

  if (task === 'moment') {
    if (!text.trim()) return res.status(400).json({ error: 'Nothing to read' });
    const out = await callGemini(momentPrompt(text.slice(0, 1000), tags.slice(0, 60)), key);
    if (out.status === 429) return res.status(429).json({ error: 'rest' });
    if (out.status !== 200) return res.status(502).json({ error: 'AI error', detail: out.detail });
    try {
      return res.status(200).json(JSON.parse(out.text));
    } catch {
      return res.status(502).json({ error: 'Could not read the AI reply' });
    }
  }

  return res.status(400).json({ error: 'Unknown task' });
}