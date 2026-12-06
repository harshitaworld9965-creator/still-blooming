import { createClient } from '@supabase/supabase-js';

// Set these in a .env file (and in Vercel → Settings → Environment Variables).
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
// - done items and journal entries: everything from both, minus anything deleted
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

  const done = {};
  const days = new Set([...Object.keys(local.done || {}), ...Object.keys(remote.done || {})]);
  for (const day of days) {
    const byId = new Map();
    for (const d of [...(remote.done?.[day] || []), ...(local.done?.[day] || [])]) if (!gone.has(d.id)) byId.set(d.id, d);
    const list = [...byId.values()].sort((a, b) => (a.at || 0) - (b.at || 0));
    if (list.length) done[day] = list;
  }

  const byId = new Map();
  for (const j of [...(remote.journal || []), ...(local.journal || [])]) if (!gone.has(j.id)) byId.set(j.id, j);
  const journal = [...byId.values()].sort((a, b) => b.created - a.created);

  const newer = (local.updatedAt || 0) >= (remote.updatedAt || 0) ? local : remote;
  return { ...newer, entries, done, journal, deleted };
}
