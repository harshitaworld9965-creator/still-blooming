import { useState } from 'react';
import { useStore } from './store.jsx';
import { todayKey, haptic } from './lib.js';
import { Art, MenuIcon } from './components/ui.jsx';
import Today from './screens/Today.jsx';
import Garden from './screens/Garden.jsx';
import Sky from './screens/Sky.jsx';
import Journal from './screens/Journal.jsx';
import Report from './screens/Report.jsx';
import Menu from './screens/Menu.jsx';

const TABS = [
  { id: 'today', label: 'Today', art: 'i-today' },
  { id: 'garden', label: 'Garden', art: 'i-garden' },
  { id: 'sky', label: 'Sky', art: 'i-sky' },
  { id: 'journal', label: 'Journal', art: 'i-envelope' },
];

export default function App() {
  const { state } = useStore();
  const [tab, setTab] = useState('today');
  const [page, setPage] = useState(null); // 'menu' | 'report'

  const go = (p) => {
    setPage(p);
    window.scrollTo(0, 0);
  };

  // The app gets quieter when today is logged as up, and simpler when it's heavy.
  const todayMood = state.entries[todayKey()]?.mood;
  const mode = todayMood >= 2 ? 'quiet' : todayMood <= -2 ? 'gentle' : '';

  let view;
  if (page === 'menu') view = <Menu back={() => go(null)} />;
  else if (page === 'report') view = <Report back={() => go(null)} />;
  else if (tab === 'today') view = <Today mode={mode} />;
  else if (tab === 'garden') view = <Garden />;
  else if (tab === 'sky') view = <Sky go={go} />;
  else view = <Journal mode={mode} />;

  return (
    <div className={`app ${mode}`}>
      {!page && (
        <header className="topbar">
          <button className="icon-btn" onClick={() => go('menu')} aria-label="Menu">
            <MenuIcon />
          </button>
          <div className="brand">
            <Art name="i-garden" size={24} /> Still Blooming
          </div>
          <span className="icon-btn" aria-hidden="true" />
        </header>
      )}

      <main key={page || tab} className="view">{view}</main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${tab === t.id && !page ? 'active' : ''}`}
            onClick={() => {
              haptic(8);
              setTab(t.id);
              go(null);
            }}
          >
            <Art name={t.art} size={30} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
