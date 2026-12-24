import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { copy } from '../../data/copy';
import { LAST, progressFor, stepAt } from './crowd';
import { openRoom, type Room } from './room';
import './floor.css';

const { title, hint, arguments: points, end } = copy.floor;
const names: Record<string, string> = { for: 'For', against: 'Against' };
/** Where the buttons do the work, asking people to scroll would be wrong. */
const openHint = 'Open an argument, and see who moves. The crowd is drawn, not live votes.';

export default function Floor() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const room = useRef<Room | null>(null);
  /** The last progress through the pinned section, or null when the visitor is elsewhere on the page. */
  const place = useRef<number | null>(null);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);
  const [tight, setTight] = useState(false);
  const [settled, setSettled] = useState(true);
  // False until the layout is chosen. Reading the scroll position before that would land on a wrong argument.
  const [ready, setReady] = useState(false);
  // Open means not pinned: every argument is listed and the buttons move the crowd.
  const open = still || tight;
  const wasOpen = useRef(open);

  useLayoutEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setStill(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);

  // Large text or a short screen can leave the pinned stage no height for the crowd. Measure it as if pinned.
  useLayoutEffect(() => {
    const el = track.current!, st = stage.current!;
    const measure = () => {
      const was = el.classList.contains('floor-open');
      el.classList.remove('floor-open');
      const space = canvas.current!.getBoundingClientRect();
      const needed = space.width < 700 && innerHeight > innerWidth ? 230 : 120;
      const short = space.height < needed || st.scrollHeight > st.clientHeight + 1;
      el.classList.toggle('floor-open', was);
      setTight(short);
    };
    measure();
    setReady(true);
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    sizes.observe(el.querySelector('h2')!);
    addEventListener('resize', measure);
    return () => { sizes.disconnect(); removeEventListener('resize', measure); };
  }, []);

  // Changing layout changes the height of the section. Stay on the argument the visitor was reading.
  useLayoutEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (place.current === null || step === 0) return;
    const el = track.current!;
    const top = scrollY + el.getBoundingClientRect().top;
    // In the open layout the buttons and the crowd are what the visitor was looking at.
    const keys = el.querySelector('.floor-steps')!.getBoundingClientRect().top - el.getBoundingClientRect().top;
    scrollTo({ top: open ? top + keys - 16 : top + progressFor(step) * (el.offsetHeight - stage.current!.offsetHeight), behavior: 'instant' });
  }, [open, step]);

  useEffect(() => {
    const r = openRoom(canvas.current!, ground.current!, still, setSettled);
    room.current = r;
    return () => r.destroy();
  }, [still]);

  useEffect(() => {
    if (!ready) return;
    const el = track.current!;
    let queued = 0, size = '', hold = 0;
    const read = () => {
      queued = 0;
      // The layout has already changed and this reader belongs to the old one.
      if (el.classList.contains('floor-open') !== open) return;
      const box = el.getBoundingClientRect();
      if (open) { place.current = box.top < innerHeight / 2 && box.bottom > innerHeight / 2 ? 0 : null; return; }
      const range = Math.max(1, el.offsetHeight - stage.current!.offsetHeight);
      const now = `${innerWidth} ${range}`;
      if (size && size !== now) hold = performance.now() + 300;
      size = now;
      // The screen turned: go back to the same point instead of reading a new one from the old scroll offset.
      if (performance.now() < hold) {
        if (place.current !== null) scrollTo({ top: scrollY + box.top + place.current * range, behavior: 'instant' });
        return;
      }
      const progress = -box.top / range;
      place.current = progress >= 0 && progress <= 1 ? progress : null;
      setStep(stepAt(progress));
    };
    const onScroll = () => { queued ||= requestAnimationFrame(read); };
    read();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(queued); removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [open, ready]);

  useEffect(() => { room.current?.setStep(step); }, [step, still]);

  const go = (to: number) => {
    if (open) { setStep(to); return; }
    const el = track.current!;
    scrollTo({ top: scrollY + el.getBoundingClientRect().top + progressFor(to) * (el.offsetHeight - stage.current!.offsetHeight), behavior: 'smooth' });
  };

  // The latest argument on each side stays up, so the visitor sees both. The rest keep their space, so nothing jumps.
  const isUp = (i: number) => step < LAST && i < step && !points.slice(i + 1, step).some((a) => a.side === points[i].side);

  return (
    <section ref={track} className={`floor rule-top${open ? ' floor-open' : ''}`} aria-labelledby="floor-title" data-step={step} data-settled={settled}>
      <div ref={stage} className="floor-stage">
        <div className="floor-head">
          <h2 id="floor-title">{title}</h2>
          <p className="floor-motion">{copy.home.motion}</p>
        </div>
        {points.map((a, i) => (
          <p key={a.text} aria-hidden="true" className={`floor-said floor-${a.side}`} data-now={step === i + 1} hidden={!isUp(i)}>{a.text}</p>
        ))}
        <p className="floor-end" aria-hidden="true" hidden={step !== LAST}>{end}</p>
        <div className="floor-list">
          <ol>{points.map((a, i) => <li key={a.text} data-now={step === i + 1}><strong>{names[a.side]}:</strong> {a.text}</li>)}</ol>
          <p data-now={step === LAST}>{end}</p>
        </div>
        <div className="floor-room" aria-hidden="true"><canvas ref={ground} /><canvas ref={canvas} className="floor-crowd" /></div>
        <div className="floor-steps" role="group" aria-label="Arguments">
          {points.map((a, i) => (
            <button key={a.text} type="button" className={`floor-${a.side}-key`} aria-current={step === i + 1 ? 'step' : undefined} onClick={() => go(i + 1)}>
              {i + 1}<span className="visually-hidden"> {names[a.side]}: {a.text}</span>
            </button>
          ))}
          <button type="button" aria-current={step === LAST ? 'step' : undefined} onClick={() => go(LAST)}>The end</button>
        </div>
        <p className="floor-hint quiet">{open ? openHint : hint}</p>
      </div>
    </section>
  );
}
