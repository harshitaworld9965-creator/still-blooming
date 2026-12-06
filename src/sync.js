import { createClient } from '@supabase/supabase-js';

// Your Supabase project. The publishable key is meant to be public; your data is protected by the database rules.
const url = 'https://qchzxdtyvetmpkcnnkmv.supabase.co';
const key = 'sb_publishable_eskM9c3qzxiM9lXsp-M25w_-t0Enr4L';

export const supabase = url && key ? createClient(url, key) : null;
export const TABLE = 'still_blooming';

// JSON with sorted keys, so two copies of the same data always compare equal.
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

// Combine this device's data with the copy in the cloud, without losing either.
// - check-ins: the most recently edited version of each day wins
// - done items, "what happened" tags and journal entries: everything from both, minus anything deleted
// - your own tags: every one from both sides
// - name, people and other settings: whichever side changed last
export function merge(local, remote) {
  if (!remote) return local;
  const deleted = [...new Set([...(local.deleted || []), ...(remote.deleted || [])])];
  const gone = new Set(deleted);

  const entries = { ...(remote.entries || {}) };
  for (const [day, e] of Object.entries(local.entries || {})) {
    const r = entries[day];
    if (!r || (e.at || 0) >= (r.at || 0)) entries[day] = e;
  }

  // Lists kept per day (done items, "what happened" tags): keep everything from both sides.
  const perDay = (key) => {
    const out = {};
    const days = new Set([...Object.keys(local[key] || {}), ...Object.keys(remote[key] || {})]);
    for (const day of days) {
      const byId = new Map();
      for (const d of [...(remote[key]?.[day] || []), ...(local[key]?.[day] || [])]) if (!gone.has(d.id)) byId.set(d.id, d);
      const list = [...byId.values()].sort((a, b) => (a.at || 0) - (b.at || 0));
      if (list.length) out[day] = list;
    }
    return out;
  };
  const done = perDay('done');
  const events = perDay('events');

  // Your own tags: keep every one from both sides.
  const tagMap = new Map();
  for (const t of [...(remote.tags || []), ...(local.tags || [])]) tagMap.set(t.id, t);
  const tags = [...tagMap.values()];

  const byId = new Map();
  for (const j of [...(remote.journal || []), ...(local.journal || [])]) if (!gone.has(j.id)) byId.set(j.id, j);
  const journal = [...byId.values()].sort((a, b) => b.created - a.created);

   // The pug's weekly letters: keep every week from both sides.
  const pugLetters = { ...(remote.pugLetters || {}), ...(local.pugLetters || {}) };

  const newer = (local.updatedAt || 0) >= (remote.updatedAt || 0) ? local : remote;
  return { ...newer, entries, done, events, tags, journal, pugLetters, deleted };
}