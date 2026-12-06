import { useEffect, useMemo, useRef, useState } from 'react';
import { haptic } from '../lib.js';

// Every illustration is one of Harshita's own images in src/assets.
const files = import.meta.glob('../assets/*.webp', { eager: true, import: 'default' });
export const A = (name) => files[`../assets/${name}.webp`];

export const Art = ({ name, size = 32, className = '', alt = '' }) => (
  <img className={`art ${className}`} src={A(name)} alt={alt} style={{ width: size, height: size }} draggable="false" />
);

export const moodArt = (v) => `i-m${v}`;

/* ---------------- Pug ---------------- */
// face: happy | calm | sad.  cheer: change this number to make him jump.
export function Pug({ face = 'happy', size = 190, cheer = 0, pose = 'sit', onTap }) {
  const [blink, setBlink] = useState(false);
  const [hearts, setHearts] = useState([]);
  const [jump, setJump] = useState(false);
  const first = useRef(true);

  // Blink now and then (only when his eyes are open).
  useEffect(() => {
    if (face !== 'happy' || pose !== 'sit') return;
    let t1, t2;
    const loop = () => {
      t1 = setTimeout(() => {
        setBlink(true);
        t2 = setTimeout(() => { setBlink(false); loop(); }, 170);
      }, 2600 + Math.random() * 3200);
    };
    loop();
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [face, pose]);

  const pop = () => {
    setJump(true);
    setTimeout(() => setJump(false), 700);
    const id = Math.random();
    setHearts((h) => [...h, { id, x: 35 + Math.random() * 30 }]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1400);
  };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    pop();
  }, [cheer]);

  const src = pose === 'walk' ? A('pug-walk') : A(`pug-${blink ? 'calm' : face}`);

  return (
    <button
      className={`pug-wrap ${jump ? 'jump' : ''}`}
      style={{ width: size }}
      onClick={() => { haptic(); pop(); onTap?.(); }}
      aria-label="The pug"
    >
      <span className="pug-shadow" />
      <img className="pug-img" src={src} alt="" draggable="false" />
      {hearts.map((h) => (
        <span key={h.id} className="heart" style={{ left: `${h.x}%` }}>♥</span>
      ))}
    </button>
  );
}

/* ---------------- Scene ---------------- */
export function Scene({ bg = 'today', height, position = '50% 100%', children }) {
  return (
    <div className="scene" style={{ height }}>
      <img className="scene-bg" src={A(`bg-${bg}`)} alt="" style={{ objectPosition: position }} draggable="false" />
      <div className="scene-fade" />
      <div className="scene-content">{children}</div>
    </div>
  );
}

/* ---------------- Bottom sheet ---------------- */
export function Sheet({ open, onClose, title, children }) {
  const [show, setShow] = useState(open);
  useEffect(() => {
    if (open) setShow(true);
    else {
      const t = setTimeout(() => setShow(false), 260);
      return () => clearTimeout(t);
    }
  }, [open]);
  if (!show) return null;
  return (
    <div className={`sheet-wrap ${open ? 'in' : 'out'}`}>
      <div className="sheet-dim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Confetti ---------------- */
const COLORS = ['#F5D77A', '#B8A5D6', '#FFF3E0', '#E3B77E', '#F2A0A0', '#9cc79a'];
export function Confetti({ burst }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        i,
        left: 4 + Math.random() * 92,
        delay: Math.random() * 0.25,
        dur: 1.1 + Math.random() * 0.8,
        rot: Math.random() * 360,
        c: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 6,
      })),
    [burst]
  );
  if (!burst) return null;
  return (
    <div className="confetti" key={burst} aria-hidden="true">
      {pieces.map((p) => (
        <i
          key={p.i}
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.w * 1.6,
            background: p.c,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            transform: `rotate(${p.rot}deg)`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- Small bits ---------------- */
export const Check = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5 l5 5 l9 -11" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Chevron = ({ dir = 'right', size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: dir === 'left' ? 'scaleX(-1)' : 'none' }} aria-hidden="true">
    <path d="M9 5 l7 7 l-7 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const MenuIcon = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M6 9 h20 M6 16 h20 M6 23 h20" stroke="#FFF3E0" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
);
