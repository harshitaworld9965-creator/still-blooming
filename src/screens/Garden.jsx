import { useState } from 'react';
import { useStore } from '../store.jsx';
import { keyOf, flowerType, growth, moodLabel, prettyDate, haptic } from '../lib.js';
import { Scene, Pug, Art, Chevron, moodArt } from '../components/ui.jsx';
import WeeklyLetter from '../components/WeeklyLetter.jsx';

export default function Garden() {
  const { state } = useStore();
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(null);

  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const todayK = keyOf(now);
  const isCurrent = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const days = Array.from({ length: daysIn }, (_, i) => keyOf(new Date(month.getFullYear(), month.getMonth(), i + 1)));

  const shiftMonth = (n) => {
    haptic(8);
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
    setSelected(null);
  };

  const title = month.toLocaleDateString('en-IN', {
    month: 'long',
    ...(month.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
  const entry = selected ? state.entries[selected] : null;
  const ticks = selected ? (state.done[selected] || []).length : 0;

  return (
    <div className="screen">
      <Scene bg="home" height={230} position="80% 100%" />

      <div className="content">
        <div className="month-nav">
          <button className="round-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month"><Chevron dir="left" /></button>
          <h1>{title}</h1>
          <button className="round-btn" onClick={() => shiftMonth(1)} disabled={isCurrent} aria-label="Next month"><Chevron /></button>
        </div>
        <div className="bed" key={month.getTime()}>
          {days.map((d, i) => {
            const future = d > todayK;
            const n = (state.done[d] || []).length;
            const type = flowerType(state.entries[d], n);
            const scale = type === 'soil' ? 0.7 : type === 'sprout' ? 0.75 : 0.7 + growth(state, d) * 0.35;
            return (
              <button
                key={d}
                className={`plot ${selected === d ? 'sel' : ''} ${d === todayK ? 'now' : ''}`}
                disabled={future}
                onClick={() => { haptic(8); setSelected(d); }}
                aria-label={`${prettyDate(d)}: ${state.entries[d] ? moodLabel(state.entries[d].mood) : 'nothing planted'}`}
              >
                {future && <span className="seed" />}
                {!future && (
                  <span className="plant-wrap" style={{ '--s': scale, animationDelay: `${i * 18}ms` }}>
                    <Art name={`i-${type}`} size={40} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="walk-lane">
          <div className="walker"><Pug pose="walk" size={70} /></div>
        </div>

        <div className="card row-card detail" key={selected || 'none'}>
          {selected ? (
            <>
              {entry && <Art name={moodArt(entry.mood)} size={44} />}
              <div className="grow">
                <b>{prettyDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
                {entry ? (
                  <p>
                    {moodLabel(entry.mood)} · slept {entry.sleep} h · energy {entry.energy?.toLowerCase()}
                    {ticks > 0 && <> · {ticks} thing{ticks > 1 ? 's' : ''} done</>}
                    {entry.note && <><br /><i>“{entry.note}”</i></>}
                  </p>
                ) : null}
                {(state.done[selected] || []).length > 0 && (
                  <p className="done-mini">{state.done[selected].map((d) => `${d.emoji} ${d.text}`).join('  ·  ')}</p>
                )}
                {entry ? null : ticks > 0 ? (
                  <p>{ticks} thing{ticks > 1 ? 's' : ''} done, no check-in.</p>
                ) : (
                  <p>Nothing planted this day, and that’s okay.</p>
                )}
              </div>
            </>
          ) : (
            <>
              <Art name="pug-face" size={46} />
              <p className="grow">Tap any flower to see that day.</p>
            </>
          )}
        </div>

        <div className="legend">
          <span><Art name="i-bell" size={30} /> Low</span>
          <span><Art name="i-leafy" size={30} /> Steady</span>
          <span><Art name="i-sun" size={30} /> Up</span>
        </div>
        <p className="soft-note center on-grass">Nothing here ever wilts.</p>
                <WeeklyLetter />
      </div>
    </div>
  );
}
