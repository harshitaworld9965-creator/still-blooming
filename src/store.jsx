import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase, TABLE, merge, stable } from './sync.js';

// Saved in this browser's localStorage, and synced to Supabase when you're signed in.
const KEY = 'still-blooming-v1';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const g = (id, emoji, text, section, tiny = false) => ({ id, emoji, text, section, tiny });

export const DEFAULT_STATE = {
  name: '',
  entries: {}, // { 'YYYY-MM-DD': { mood: -3..3, sleep, energy, note } }
  done: {}, // { 'YYYY-MM-DD': [{ id, text, emoji, at }] }
  goals: [
    g('g1', '🛏️', 'Get out of bed', 'start', true),
    g('g2', '🪥', 'Brush teeth', 'start'),
    g('g3', '🍳', 'Eat breakfast', 'start', true),
    g('g4', '💊', 'Take my meds', 'start'),
    g('g5', '💧', 'Drink water', 'any', true),
    g('g6', '🚶', 'Step outside for a minute', 'any'),
    g('g7', '🍲', 'Eat a proper meal', 'any'),
    g('g8', '📵', 'Screens off by 10:30', 'wind'),
    g('g9', '🌙', 'In bed by 11', 'wind'),
  ],
  people: [], // { name, phone }
  journal: [], // { id, text, prompt, created }
  deleted: [], // ids of removed done items / journal entries, so sync doesn't bring them back
  updatedAt: 0,
};

export function normalise(data) {
  const d = data && typeof data === 'object' ? data : {};
  return {
    ...DEFAULT_STATE,
    ...d,
    goals: Array.isArray(d.goals) ? d.goals : DEFAULT_STATE.goals,
    done: Object.fromEntries(
      Object.entries(d.done || {}).map(([day, list]) => [
        day,
        (list || []).map((x) => {
          if (typeof x === 'object') return x;
          // older versions stored goal ids; give them a fixed id so every device agrees
          const g = (d.goals || DEFAULT_STATE.goals).find((g) => g.id === x);
          return { id: `${day}-${x}`, text: g ? g.text : 'Something good', emoji: g ? g.emoji : '🌱', at: 0 };
        }),
      ])
    ),
    journal: Array.isArray(d.journal) ? d.journal : [],
    people: d.people || d.plan?.people || [],
    deleted: Array.isArray(d.deleted) ? d.deleted : [],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalise(JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const [user, setUser] = useState(null);
  const [sync, setSync] = useState({ status: supabase ? 'signed-out' : 'off', at: null });
  const stateRef = useRef(state);
  stateRef.current = state;
  const busy = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state]);

  // update(s => ({ someKey: newValue })) merges the returned keys into state.
  const update = useCallback((fn) => setState((s) => ({ ...s, ...fn(s), updatedAt: Date.now() })), []);

  // ---- cloud sync ----
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // Fetch the cloud copy, merge it with this device, save the result both places.
  const syncNow = useCallback(async () => {
    if (!supabase || !user) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    setSync((s) => ({ ...s, status: 'syncing' }));
    try {
      const { data, error } = await supabase.from(TABLE).select('data').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const remote = data?.data ? normalise(data.data) : null;
      const local = stateRef.current;
      const merged = merge(local, remote);
      if (!remote || stable(merged) !== stable(remote)) {
        const { error: e2 } = await supabase.from(TABLE).upsert({ user_id: user.id, data: merged, updated_at: new Date().toISOString() });
        if (e2) throw e2;
      }
      // Only replace local data if nothing changed on this device while we were syncing.
      if (stateRef.current === local && stable(merged) !== stable(local)) setState(merged);
      else if (stateRef.current !== local) again.current = true;
      setSync({ status: 'synced', at: Date.now() });
    } catch (err) {
      console.warn('sync failed', err);
      setSync((s) => ({ ...s, status: navigator.onLine ? 'error' : 'offline' }));
    } finally {
      busy.current = false;
      if (again.current) { again.current = false; setTimeout(syncNow, 400); }
    }
  }, [user]);

  // Sync when signing in, a little after every change, when the app comes back to the front, and every minute.
  useEffect(() => {
    if (!supabase) return;
    if (!user) { setSync({ status: 'signed-out', at: null }); return; }
    syncNow();
    const wake = () => document.visibilityState === 'visible' && syncNow();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', syncNow);
    const t = setInterval(() => document.visibilityState === 'visible' && syncNow(), 60000);
    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', syncNow);
      clearInterval(t);
    };
  }, [user, syncNow]);

  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    if (!user) return;
    const t = setTimeout(syncNow, 1200);
    return () => clearTimeout(t);
  }, [state, user, syncNow]);

  return <Ctx.Provider value={{ state, update, setState, user, sync, syncNow }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
