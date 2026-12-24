import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { obstacles, programmes, type Obstacle } from '../../data/site';
import { rank, readObstacle, summary, withObstacle } from './order';
import './finder.css';

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const small = '(max-width: 899px)';
const strengthText = { strong: 'Best match. ', partial: 'Can also help. ', rest: '' };

export default function Finder({ all }: { all: string }) {
  const [chosen, setChosen] = useState<Obstacle | null>(null);
  const [animate, setAnimate] = useState(false);
  const reduced = useReducedMotion();
  // Small screens fold the picker to the chosen line so the sorted list is in view. CSS ignores this when wide.
  const [folded, setFolded] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const byPointer = useRef(false);
  const list = useRef<HTMLUListElement>(null);
  const lastChange = useRef(-Infinity);
  const ranked = rank(programmes, chosen);

  // The server renders the full list. A shared ?for= link is applied before the first client paint.
  useBeforePaint(() => {
    const read = () => {
      const obstacle = readObstacle(location.search);
      setChosen(obstacle);
      setFolded(obstacle !== null);
    };
    read();
    addEventListener('popstate', read);
    const frame = requestAnimationFrame(() => {
      setAnimate(true);
      // Sorting changes the list height, so a link with both ?for= and #pitch has to land again.
      if (readObstacle(location.search) && location.hash === '#pitch') {
        document.getElementById('pitch')?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return () => {
      removeEventListener('popstate', read);
      cancelAnimationFrame(frame);
    };
  }, []);

  function fold() {
    setFolded(true);
    requestAnimationFrame(() => {
      if (!matchMedia(small).matches) return;
      change.current?.focus({ preventScroll: true });
      const el = picker.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  function unfold() {
    setFolded(false);
    requestAnimationFrame(() => picker.current?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true }));
  }

  function choose(next: Obstacle | null) {
    setChosen(next);
    // Arrow keys select as they move, so only a tap or click folds the picker. Enter folds it from the keyboard.
    if (next && byPointer.current) fold();
    // Arrow keys pass through every option, so quick changes share one history entry.
    const quick = performance.now() - lastChange.current < 800;
    lastChange.current = performance.now();
    history[quick ? 'replaceState' : 'pushState'](null, '', withObstacle(location.href, next));
    // Someone who chose from far down the list would otherwise miss the matches above them.
    requestAnimationFrame(() => {
      const el = list.current;
      if (matchMedia(small).matches) return;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  const option = (id: Obstacle | null, label: string) => (
    <label key={id ?? 'all'} className={id ? 'option' : 'option option-all'}>
      <input type="radio" name="for" value={id ?? ''} checked={chosen === id} onChange={() => choose(id)} />
      <span>{label}</span>
    </label>
  );

  return (
    <div className="finder">
      <div className={chosen && folded ? 'picker folded' : 'picker'} ref={picker}>
        {chosen && folded && (
          <button type="button" className="picked" ref={change} onClick={unfold}>
            <span>{obstacles.find((o) => o.id === chosen)?.label}</span>
            <span className="visually-hidden">. </span>
            <span className="change">Change</span>
          </button>
        )}
        <fieldset
          aria-labelledby="programmes-title"
          onPointerDown={() => { byPointer.current = true; }}
          onClick={(e) => {
            // Tapping the option that is already chosen fires no change event, but still means "show me".
            const tapped = e.target instanceof HTMLInputElement && e.target.value === chosen;
            if (tapped && byPointer.current) fold();
          }}
          onKeyDown={(e) => {
            byPointer.current = false;
            if (e.key === 'Enter' && chosen) fold();
          }}
        >
          {obstacles.map((o) => option(o.id, o.label))}
          {option(null, all)}
        </fieldset>
        <p className="finder-status" role="status">{summary(ranked)}</p>
      </div>
      <div className="results">
        <h2 className="visually-hidden">All programmes</h2>
        <ul ref={list} className={chosen ? 'programme-list sorted' : 'programme-list'}>
          {ranked.map(({ programme: p, strength }) => (
            <motion.li
              key={p.id}
              layout={reduced ? false : 'position'}
              transition={{ layout: animate ? { duration: 0.55, ease: [0.3, 0, 0.1, 1] } : { duration: 0 } }}
              className="programme"
              data-strength={strength ?? undefined}
            >
              <h3>
                {strength && strengthText[strength] && <span className="visually-hidden">{strengthText[strength]}</span>}
                {p.name}
              </h3>
              <p className={p.cost.startsWith('Paid') ? 'cost paid' : 'cost'}>{p.cost}</p>
              <div className="about">
                <p>{p.what}</p>
                {p.detail && <p className="detail">{p.detail}</p>}
              </div>
              {p.action && (
                <a href={p.action.href}>
                  {p.action.label}
                  <span className="visually-hidden">: {p.name}</span>
                </a>
              )}
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}
