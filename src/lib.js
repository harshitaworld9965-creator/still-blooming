// Dates ---------------------------------------------------------------
export const keyOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayKey = () => keyOf(new Date());
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const lastNDays = (n) => {
  const out = [];
  const t = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(keyOf(addDays(t, -i)));
  return out;
};
export const prettyDate = (k, opts = { day: 'numeric', month: 'short' }) =>
  fromKey(k).toLocaleDateString('en-IN', opts);

// Moods ---------------------------------------------------------------
export const MOODS = [
  { v: -3, label: 'Heavy' },
  { v: -2, label: 'Rainy' },
  { v: -1, label: 'Grey' },
  { v: 0, label: 'Steady' },
  { v: 1, label: 'Bright' },
  { v: 2, label: 'Buzzing' },
  { v: 3, label: 'Wired' },
];
export const moodLabel = (v) => MOODS.find((m) => m.v === v)?.label ?? '';

// -3/-2 low, -1..1 steady range, 2/3 up
// How grown a day's flower is: 0..1 from the things done that day.
export const growth = (state, k) => {
  const n = (state.done[k] || []).length;
  return Math.min(1, n / 5);
};

export const haptic = (ms = 12) => {
  try { navigator.vibrate?.(ms); } catch { /* not supported */ }
};

export const flowerType = (entry, ticks = 0) => {
  if (!entry) return ticks > 0 ? 'sprout' : 'soil';
  if (entry.mood <= -2) return 'bell';
  if (entry.mood >= 2) return 'sun';
  return 'leafy';
};

// Gentle pattern noticing -----------------------------------------------
export function recentShift(entries) {
  const last3 = lastNDays(4).map((k) => entries[k]).filter(Boolean).slice(-3);
  const up = last3.filter((e) => e.mood >= 2).length;
  const down = last3.filter((e) => e.mood <= -2).length;
  const lastTwo = lastNDays(2).map((k) => entries[k]);
  const lowSleep = lastTwo.every((e) => e && typeof e.sleep === 'number' && e.sleep < 5);

  if (up >= 2 && lowSleep)
    return { kind: 'up', text: 'Your sky’s been bright and your sleep short. Worth checking in with yourself, gently.' };
  if (up >= 2)
    return { kind: 'up', text: 'Lots of sunflowers lately. Let’s keep things slow and protect your sleep.' };
  if (down >= 2)
    return { kind: 'down', text: 'It’s been a heavy few days. You don’t have to carry it fast. Small steps count.' };
  if (lowSleep)
    return { kind: 'sleep', text: 'You’ve slept under 5 hours two nights running. Be extra kind to your evening.' };
  return null;
}

export function stats(entries, keys) {
  const logged = keys.map((k) => entries[k]).filter(Boolean);
  const steady = logged.filter((e) => Math.abs(e.mood) <= 1).length;
  const sleeps = logged.map((e) => e.sleep).filter((n) => typeof n === 'number');
  const avg = sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null;
  // A "shift" = 3+ logged days in a row at Rainy/Heavy or Buzzing/Wired.
  let shifts = 0;
  let run = 0;
  for (const k of keys) {
    const e = entries[k];
    if (e && Math.abs(e.mood) >= 2) {
      run++;
      if (run === 3) shifts++;
    } else run = 0;
  }
  return { logged: logged.length, steady, avg, shifts };
}

export function pugReply(entry) {
  const sleepNote = entry.sleep < 5 ? ' And try to rest early tonight.' : '';
  if (entry.mood <= -2) return 'I’m right here. We don’t have to do anything big today.' + sleepNote;
  if (entry.mood === -1) return 'A grey day is still a day. I’m glad you checked in.' + sleepNote;
  if (entry.mood === 0) return 'Steady. That’s a lovely thing to notice.' + sleepNote;
  if (entry.mood === 1) return 'A little sun today. Enjoy it gently.' + sleepNote;
  return 'Lots of energy today. Let’s keep things slow and kind, and protect your sleep.';
}

export function download(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
