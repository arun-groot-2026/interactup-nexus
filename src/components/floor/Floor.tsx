import { useEffect, useRef, useState } from 'react';
import { copy } from '../../data/copy';
import { LAST, progressFor, stepAt } from './crowd';
import { openRoom, type Room } from './room';
import './floor.css';

const { title, hint, arguments: points, end } = copy.floor;
const names: Record<string, string> = { for: 'For', against: 'Against' };

export default function Floor() {
  const track = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useRef<Room | null>(null);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);
  const [settled, setSettled] = useState(true);

  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setStill(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);

  useEffect(() => {
    const r = openRoom(canvas.current!, still, setSettled);
    room.current = r;
    if (still) return () => r.destroy();
    let queued = 0;
    const read = () => {
      queued = 0;
      const el = track.current!;
      setStep(stepAt(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - innerHeight)));
    };
    const onScroll = () => { queued ||= requestAnimationFrame(read); };
    read();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(queued); removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); r.destroy(); };
  }, [still]);

  useEffect(() => { room.current?.setStep(step); }, [step, still]);

  const go = (to: number) => {
    if (still) { setStep(to); return; }
    const el = track.current!;
    scrollTo({ top: scrollY + el.getBoundingClientRect().top + progressFor(to) * (el.offsetHeight - innerHeight), behavior: 'smooth' });
  };

  // The latest argument on each side stays up, so the visitor sees both.
  const latest = (side: string) => {
    for (let i = Math.min(step, points.length) - 1; i >= 0; i--) if (points[i].side === side) return i;
    return -1;
  };

  return (
    <section ref={track} className="floor rule-top" aria-labelledby="floor-title" data-step={step} data-settled={settled}>
      <div className="floor-stage">
        <h2 id="floor-title">{title}</h2>
        {(['for', 'against'] as const).map((side) => {
          const i = latest(side);
          return (
            <p key={side} aria-hidden="true" className={`floor-said floor-${side}`} data-now={step === i + 1} hidden={i < 0 || step === LAST}>
              {i >= 0 && points[i].text}
            </p>
          );
        })}
        <p className="floor-end" aria-hidden="true" hidden={step !== LAST}>{end}</p>
        <ol className="floor-list">
          {points.map((a, i) => <li key={a.text} data-now={step === i + 1}><strong>{names[a.side]}:</strong> {a.text}</li>)}
          <li className="floor-last" data-now={step === LAST}>{end}</li>
        </ol>
        <div className="floor-room" aria-hidden="true"><canvas ref={canvas} /></div>
        <div className="floor-steps" role="group" aria-label="Arguments">
          {points.map((a, i) => (
            <button key={a.text} type="button" className={`floor-${a.side}-key`} aria-current={step === i + 1 ? 'step' : undefined} onClick={() => go(i + 1)}>
              {i + 1}<span className="visually-hidden"> {names[a.side]}: {a.text}</span>
            </button>
          ))}
          <button type="button" aria-current={step === LAST ? 'step' : undefined} onClick={() => go(LAST)}>The end</button>
        </div>
        <p className="floor-hint quiet">{hint}</p>
      </div>
    </section>
  );
}
