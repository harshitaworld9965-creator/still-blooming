import { useRef, useState } from 'react';
import { supabase, TABLE } from '../sync.js';
import { useStore, normalise, DEFAULT_STATE } from '../store.jsx';
import { download, todayKey } from '../lib.js';
import { Chevron } from '../components/ui.jsx';

export default function Menu({ back }) {
  const { state, update, setState, user, sync, syncNow } = useStore();
  const [msg, setMsg] = useState('');
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const file = useRef(null);

  const addPerson = () => {
    if (!pName.trim() || !pPhone.trim()) return;
    update((s) => ({ people: [...s.people, { name: pName.trim(), phone: pPhone.trim() }] }));
    setPName('');
    setPPhone('');
  };

  const exportData = () => {
    download(`still-blooming-backup-${todayKey()}.json`, JSON.stringify(state, null, 2), 'application/json');
    setMsg('Backup downloaded. Keep it somewhere safe.');
  };
  const importData = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.entries) throw new Error('not a backup');
      setState(normalise(data));
      setMsg('Backup restored.');
    } catch {
      setMsg('That file didn’t look like a Still Blooming backup.');
    }
    e.target.value = '';
  };
  const wipe = async () => {
    const where = user ? 'on every device and in your account' : 'on this device';
    if (!window.confirm(`Delete everything in Still Blooming ${where}? This can’t be undone.`)) return;
    if (user) {
      const { error } = await supabase.from(TABLE).delete().eq('user_id', user.id);
      if (error) { setMsg('Couldn’t reach your account, so nothing was deleted. Try again when you’re online.'); return; }
    }
    setState({ ...DEFAULT_STATE, updatedAt: Date.now() });
    setMsg('Everything was cleared.');
  };

  return (
    <div className="screen page">
      <div className="page-head">
        <button className="back" onClick={back}><Chevron dir="left" /> Back</button>
        <h1>Menu</h1>
      </div>

      <SyncCard user={user} sync={sync} syncNow={syncNow} />

      <section className="card">
        <h2>Your name</h2>
        <input value={state.name} onChange={(e) => update(() => ({ name: e.target.value }))} placeholder="What should the pug call you?" />
      </section>

      <section className="card">
        <h2>My people</h2>
        <p className="soft-note">One tap to call someone you trust.</p>
        {state.people.map((p, i) => (
          <div className="person" key={i}>
            <a className="btn big light call" href={`tel:${p.phone.replace(/\s/g, '')}`}>📞 {p.name}</a>
            <button className="x" onClick={() => update((s) => ({ people: s.people.filter((_, j) => j !== i) }))} aria-label={`Remove ${p.name}`}>×</button>
          </div>
        ))}
        <a className="btn big light call" href="tel:14416">📞 Tele-MANAS 14416 (free, 24/7)</a>
        <div className="inline-form">
          <input value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Name" />
          <input value={pPhone} onChange={(e) => setPPhone(e.target.value)} placeholder="Phone" inputMode="tel" />
          <button className="btn small" onClick={addPerson} disabled={!pName.trim() || !pPhone.trim()}>Add</button>
        </div>
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p>A backup file you can keep, as well as sync.</p>
        <button className="btn big" onClick={exportData}>Download backup</button>
        <button className="btn big light" onClick={() => file.current?.click()}>Restore from backup</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={importData} />
        {msg && <p className="soft-note">{msg}</p>}
      </section>

      <section className="card">
        <h2>Start over</h2>
        <button className="btn big danger" onClick={wipe}>Delete all my data</button>
      </section>

    </div>
  );
}

function ago(t) {
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function SyncCard({ user, sync, syncNow }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (!supabase) {
    return (
      <section className="card">
        <h2>Sync across devices</h2>
        <p>Sync isn’t switched on yet. Add your Supabase details (see README → “Turn on sync”), then sign in here.</p>
      </section>
    );
  }

  if (user) {
    const label = {
      syncing: 'Syncing…',
      synced: `Synced ${ago(sync.at)}`,
      error: 'Couldn’t sync. Will try again.',
      offline: 'Offline. Will sync when you’re back online.',
    }[sync.status] || '';
    return (
      <section className="card">
        <h2>Sync across devices</h2>
        <p>Signed in as <b>{user.email}</b></p>
        <p className={`sync-status ${sync.status}`}>● {label}</p>
        <button className="btn big light" onClick={syncNow}>Sync now</button>
        <button className="link" onClick={() => supabase.auth.signOut()}>Sign out</button>
        <p className="soft-note">Signing out keeps everything on this device.</p>
      </section>
    );
  }

  const go = async (kind) => {
    setBusy(true);
    setMsg('');
    try {
      const fn = kind === 'in' ? supabase.auth.signInWithPassword : supabase.auth.signUp;
      const { data, error } = await fn.call(supabase.auth, { email: email.trim(), password });
      if (error) setMsg(error.message);
      else if (kind === 'up' && !data.session) setMsg('Check your email to confirm, then sign in here.');
    } catch {
      setMsg('Couldn’t reach the server. Check your internet and try again.');
    }
    setBusy(false);
  };

  return (
    <section className="card">
      <h2>Sync across devices</h2>
      <p>Sign in with the same account on your phone, tablet and laptop to keep them all in step.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (6+ characters)" />
      </div>
      <button className="btn big" disabled={busy || !email || password.length < 6} onClick={() => go('in')}>Sign in</button>
      <button className="btn big light" disabled={busy || !email || password.length < 6} onClick={() => go('up')}>Create account</button>
      {msg && <p className="soft-note" style={{ marginTop: 8 }}>{msg}</p>}
    </section>
  );
}
