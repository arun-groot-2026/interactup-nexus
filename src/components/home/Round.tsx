import { useCallback, useEffect, useRef, useState } from 'react';
import { copy } from '../../data/copy';
import { links } from '../../data/site';
import { to } from '../../lib/links';
import { measure, seconds, speechThreshold, tooFastToTime, type Sample, type SideResult } from './speech';
import './round.css';

type Side = 'for' | 'against';
type Mode = 'mic' | 'hold';
type Phase = 'choose' | 'asking' | 'calibrating' | 'first' | 'second' | 'result';
type Result = { order: [Side, Side]; sides: [SideResult, SideResult]; duration: number; mode: Mode };
type Run = {
  stream?: MediaStream;
  ctx?: AudioContext;
  read?: () => number;
  timer?: number;
  threshold: number;
  samples: [Sample[], Sample[]];
  levels: number[];
  usedHold: boolean;
  done: boolean;
};

const ASK_LIMIT = 10_000;
const CALIBRATION = 1000;
const TICK = 50;
const BELL_DEAF = 0.6;
const BELL_WORD = 1.8;

const other = (side: Side): Side => (side === 'for' ? 'against' : 'for');
const sideName = (side: Side) => (side === 'for' ? copy.home.chooseFor : copy.home.chooseAgainst);
const speakLine = (side: Side) => (side === 'for' ? copy.round.speakFor : copy.round.speakAgainst);

/** One way in for a visitor who is stuck. Tied to copy.home.motion: change them together. */
const prompts: Record<Side, string> = {
  for: 'Stuck? Talk about the friend who always says “I’ll get the next one”.',
  against: 'Stuck? Talk about the person who only ordered a lime soda.',
};

function ring(ctx: AudioContext) {
  [880, 1320].forEach((frequency, i) => {
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(i ? 0.08 : 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + 0.5);
  });
}

/** Stops the microphone and the audio engine. Safe to call twice. */
function shutDown(run: Run | null) {
  if (!run || run.done) return;
  run.done = true;
  window.clearInterval(run.timer);
  run.stream?.getTracks().forEach((t) => t.stop());
  if (run.ctx && run.ctx.state !== 'closed') void run.ctx.close().catch(() => {});
}

function draw(canvas: HTMLCanvasElement | null, samples: Sample[], levels: number[], duration: number) {
  if (!canvas) return;
  const ratio = window.devicePixelRatio || 1;
  const w = Math.round(canvas.clientWidth * ratio);
  const h = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  g.fillStyle = getComputedStyle(canvas).color;
  const line = 2 * ratio;
  samples.forEach(({ t, on }, i) => {
    const x = (t / duration) * w;
    const width = Math.max(ratio, (((samples[i + 1]?.t ?? t + TICK / 1000) - t) / duration) * w);
    const height = on ? Math.max(h * 0.2, h * levels[i]) : line;
    g.fillRect(x, (h - height) / 2, on ? width * 0.7 : width + 1, height);
  });
}

export default function Round() {
  const [phase, setPhase] = useState<Phase>('choose');
  const [first, setFirst] = useState<Side>('for');
  const [mode, setMode] = useState<Mode>('mic');
  const [lean, setLean] = useState<Side | null>(null);
  const [left, setLeft] = useState(30);
  const [bell, setBell] = useState(false);
  const [holding, setHolding] = useState(false);
  const [note, setNote] = useState('');
  const [said, setSaid] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  const run = useRef<Run | null>(null);
  const modeRef = useRef<Mode>('mic');
  const held = useRef(false);
  const skipAsk = useRef<(() => void) | null>(null);
  const noMic = useRef<HTMLInputElement>(null);
  const forButton = useRef<HTMLButtonElement>(null);
  const holdButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const trace0 = useRef<HTMLCanvasElement>(null);
  const trace1 = useRef<HTMLCanvasElement>(null);
  const cameBack = useRef(false);

  const hold = useCallback((on: boolean) => { held.current = on; setHolding(on); }, []);
  const pickMode = (m: Mode) => { modeRef.current = m; setMode(m); };

  useEffect(() => () => shutDown(run.current), []);

  const speaking = phase === 'first' || phase === 'second';
  useEffect(() => {
    if (phase === 'asking') panel.current?.focus();
    if (phase === 'first') (modeRef.current === 'hold' ? holdButton.current : panel.current)?.focus();
    if (phase === 'result') heading.current?.focus();
    if (phase === 'choose' && cameBack.current) forButton.current?.focus();
  }, [phase]);

  // The space bar works anywhere on the page while a hold-to-talk round is running.
  useEffect(() => {
    if (!speaking || mode !== 'hold') return;
    const elsewhere = (e: KeyboardEvent) => e.target instanceof Element && e.target !== holdButton.current && !!e.target.closest('a, button, input, select, textarea');
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || elsewhere(e)) return;
      e.preventDefault();
      if (!e.repeat) hold(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (!elsewhere(e)) e.preventDefault();
      hold(false);
    };
    const release = () => hold(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [speaking, mode, hold]);

  /** Resolves to null when the microphone is running, or to the reason it is not. */
  async function askForMic(r: Run): Promise<string | null> {
    const ctx = r.ctx;
    if (!navigator.mediaDevices?.getUserMedia || !ctx) return 'This browser gave us no microphone, so you keep time.';
    return new Promise((resolve) => {
      let settled = false;
      const settle = (why: string | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        skipAsk.current = null;
        resolve(why);
      };
      const timeout = window.setTimeout(() => settle('No answer from the microphone prompt, so you keep time.'), ASK_LIMIT);
      skipAsk.current = () => settle('No microphone this time, so you keep time.');
      navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false }, video: false }).then(
        async (stream) => {
          const drop = () => stream.getTracks().forEach((t) => t.stop());
          if (settled || r.done) return drop(); // allowed too late
          r.stream = stream;
          try {
            await ctx.resume();
            if (settled || r.done) return drop();
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            ctx.createMediaStreamSource(stream).connect(analyser);
            const wave = new Float32Array(analyser.fftSize);
            r.read = () => {
              analyser.getFloatTimeDomainData(wave);
              return Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
            };
            stream.getAudioTracks()[0]?.addEventListener('ended', () => {
              if (r.done) return;
              r.usedHold = true;
              pickMode('hold');
              setNote('The microphone went away, so you keep time from here.');
            });
            settle(null);
          } catch {
            drop();
            settle('The microphone did not start, so you keep time.');
          }
        },
        () => settle('The microphone is off or blocked, so you keep time.'),
      );
    });
  }

  async function start(side: Side) {
    shutDown(run.current);
    const r: Run = { threshold: 0.015, samples: [[], []], levels: [], usedHold: false, done: false };
    run.current = r;
    const asked = Number(new URLSearchParams(location.search).get('t')); // ?t=3 shortens a round for demos and tests
    const duration = asked >= 1 && asked <= 30 ? asked : 30;
    try { r.ctx = new AudioContext(); void r.ctx.resume().catch(() => {}); } catch { /* the round works without sound */ }
    setFirst(side);
    setLean(null);
    setLeft(Math.ceil(duration));
    setBell(false);
    setNote('');
    hold(false);
    cameBack.current = true;

    if (noMic.current?.checked) pickMode('hold');
    else {
      pickMode('mic');
      setPhase('asking');
      setSaid('Your browser is asking to use the microphone.');
      const problem = await askForMic(r);
      if (r.done) return;
      if (problem) { pickMode('hold'); setNote(problem); }
      else {
        setPhase('calibrating');
        setSaid(copy.round.calibrating);
        const noise: number[] = [];
        r.timer = window.setInterval(() => noise.push(r.read!()), TICK);
        await new Promise((ok) => window.setTimeout(ok, CALIBRATION));
        window.clearInterval(r.timer);
        if (r.done) return;
        r.threshold = speechThreshold(noise);
      }
    }
    speak(r, side, duration, 0);
  }

  function speak(r: Run, side: Side, duration: number, half: 0 | 1) {
    const now = half ? other(side) : side;
    const began = performance.now();
    r.levels = [];
    if (modeRef.current === 'hold') r.usedHold = true;
    hold(false); // a held key must be pressed again after the bell
    setLeft(Math.ceil(duration));
    setPhase(half ? 'second' : 'first');
    if (half) { setBell(true); if (r.ctx?.state === 'running') ring(r.ctx); }
    const how = modeRef.current === 'hold' && !half ? ' Hold the space bar or the button while you talk.' : '';
    setSaid(`${half ? `${copy.round.bell} ` : ''}${speakLine(now)} You have ${seconds(duration)}.${how}`);

    r.timer = window.setInterval(() => {
      const t = (performance.now() - began) / 1000;
      if (t >= duration) {
        window.clearInterval(r.timer);
        if (half) finish(r, side, duration); else speak(r, side, duration, 1);
        return;
      }
      const mic = modeRef.current === 'mic';
      const level = mic ? r.read!() : 0;
      const on = mic ? level > r.threshold && !(half && t < BELL_DEAF) : held.current;
      r.samples[half].push({ t, on });
      r.levels.push(mic ? Math.min(1, level / (r.threshold * 6)) : 0.6);
      draw((half ? trace1 : trace0).current, r.samples[half], r.levels, duration);
      setLeft(Math.ceil(duration - t));
      if (half && t > BELL_WORD) setBell(false);
    }, TICK);
  }

  function finish(r: Run, side: Side, duration: number) {
    shutDown(r);
    const options = r.usedHold ? { join: 0.1, min: 0.05 } : {};
    const sides: [SideResult, SideResult] = [
      measure(r.samples[0], duration, options),
      measure(r.samples[1], duration, { ...options, ignoreBefore: r.usedHold ? 0 : BELL_DEAF }),
    ];
    hold(false);
    setResult({ order: [side, other(side)], sides, duration, mode: r.usedHold ? 'hold' : 'mic' });
    setSaid('Round over. Your result is ready.');
    setPhase('result');
  }

  function stop() {
    shutDown(run.current);
    hold(false);
    setSaid('Round stopped. Pick a side to start again.');
    setPhase('choose');
  }

  function again() {
    setSaid('');
    setPhase('choose');
  }

  return (
    <div className="round-root">
      <p className="visually-hidden" role="status">{said}</p>
      {phase === 'choose' ? choose() : phase === 'result' && result ? <ResultView result={result} heading={heading} again={again} /> : playing()}
    </div>
  );

  function choose() {
    const half = (side: Side) => (
      <button
        type="button"
        ref={side === 'for' ? forButton : undefined}
        className={`half ${side}`}
        onClick={() => void start(side)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setLean(side)}
        onPointerLeave={() => setLean(null)}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setLean(side)}
        onBlur={() => setLean(null)}
      >
        <span className="word">{sideName(side)}</span>
      </button>
    );
    return (
      <section className="round choose" data-lean={lean ?? undefined} aria-labelledby="motion">
        <div className="split">
          <h1 id="motion">{copy.home.motion}</h1>
          <div className="halves" role="group" aria-label="Pick a side to start">{half('for')}{half('against')}</div>
        </div>
        <div className="brief">
          <div>
            <p className="lead">{copy.home.lead}</p>
            <p>{copy.home.explain}</p>
          </div>
          <div>
            <label className="nomic"><input type="checkbox" ref={noMic} defaultChecked={cameBack.current && mode === 'hold'} />{copy.home.noMic}</label>
            <p className="quiet">{copy.home.privacy}</p>
          </div>
        </div>
      </section>
    );
  }

  function playing() {
    const face = (side: Side, half: 0 | 1) => {
      const showing = half ? phase === 'second' : phase !== 'second';
      const line = phase === 'asking' ? 'Your browser is asking to use the microphone.'
        : phase === 'calibrating' ? copy.round.calibrating
        : half && bell ? copy.round.bell : speakLine(side);
      return (
        <div className={`face ${side} ${half ? 'back' : 'front'}`} aria-hidden={!showing}>
          <p className="now">{sideName(side)}</p>
          <p className="line">{line}</p>
          <p className="prompt">{prompts[side]}</p>
          <p className="count">{half && bell ? 'Bell' : left}</p>
          <canvas ref={half ? trace1 : trace0} aria-hidden="true" />
        </div>
      );
    };
    return (
      <section className="round playing" aria-labelledby="motion">
        <h1 id="motion">{copy.home.motion}</h1>
        <div className="stage" ref={panel} tabIndex={-1} role="group" aria-label="Your round">
          <div className={phase === 'second' ? 'card turned' : 'card'}>
            {face(first, 0)}
            {face(other(first), 1)}
          </div>
        </div>
        <div className="controls">
          {speaking && mode === 'hold' && (
            <button
              type="button"
              ref={holdButton}
              className="button hold"
              aria-pressed={holding}
              onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); hold(true); }}
              onPointerUp={() => hold(false)}
              onPointerCancel={() => hold(false)}
              onLostPointerCapture={() => hold(false)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); }}
              onClick={(e) => { if (e.detail === 0) hold(!held.current); }} // Enter, or a screen reader's press
            >
              {copy.round.holdHint}
            </button>
          )}
          {speaking && mode === 'mic' && <p className="listening"><span aria-hidden="true" />Listening, not recording</p>}
          {phase === 'asking' && <button type="button" className="button" onClick={() => skipAsk.current?.()}>Go without a microphone</button>}
          <button type="button" className="button plain" onClick={stop}>Stop</button>
          {note && speaking && <p className="note">{note}</p>}
        </div>
      </section>
    );
  }
}

function ResultView({ result, heading, again }: { result: Result; heading: React.RefObject<HTMLHeadingElement | null>; again: () => void }) {
  const { order, sides, duration, mode } = result;
  const silent = sides.every((s) => s.firstWord === null);
  const change = sides[1].firstWord;
  const pauses = sides.flatMap((s) => s.longestPause ?? []);
  const byHand = mode === 'hold';
  const headline = silent ? (byHand ? 'Nothing to time yet. Hold the button or the space bar while you talk.' : copy.round.resultNoSpeech)
    : change === null ? (byHand ? 'Nothing timed after the bell.' : 'We heard nothing after the bell.')
    : !byHand && tooFastToTime(sides[1].segments, BELL_DEAF) ? 'You changed sides too fast for us to time.'
    : change < 0.05 ? 'You changed sides on the bell.'
    : `You took ${seconds(change)} to change sides.`;
  const say = (s: SideResult) => (s.segments.length ? seconds(s.speaking) : byHand ? 'nothing timed' : 'nothing heard');
  return (
    <section className="round result" aria-labelledby="result-title">
      <h1>{copy.home.motion}</h1>
      <h2 id="result-title" ref={heading} tabIndex={-1} className={silent ? 'long' : undefined}>{headline}</h2>
      <figure>
        <div className="timeline" role="img" aria-label={`Timeline. ${sideName(order[0])}: ${say(sides[0])}. Bell. ${sideName(order[1])}: ${say(sides[1])}.`}>
          {sides.map((s, i) => (
            <div key={order[i]} className={order[i]}>
              {s.segments.map((p) => <span key={p.start} style={{ left: `${(p.start / duration) * 100}%`, width: `${((p.end - p.start) / duration) * 100}%` }} />)}
            </div>
          ))}
        </div>
        <figcaption><span>{sideName(order[0])}</span><span>Bell, then {sideName(order[1]).toLowerCase()}</span></figcaption>
      </figure>
      <div className="after">
        {!silent && (
          <div>
            {sides.every((s) => s.segments.length) && <p className="lead">{copy.round.resultTitle}</p>}
            <dl>
              {sides.map((s, i) => <div key={order[i]}><dt>Speaking {order[i]}</dt><dd>{say(s)}</dd></div>)}
              <div><dt>Longest pause</dt><dd>{Math.max(...pauses) < 0.3 ? 'none' : seconds(Math.max(...pauses))}</dd></div>
            </dl>
          </div>
        )}
        <div>
          <div className="next">
            <a className={silent ? 'button plain' : 'button'} href={links.community}>{copy.round.nextStep}</a>
            <button type="button" className={silent ? 'button' : 'button plain'} onClick={again}>{copy.round.again}</button>
          </div>
          <p><a className="more" href={to('/programmes/')}>See the programmes</a></p>
          <p className="quiet">{byHand ? 'Timed by you: these are the moments you held the button.' : 'Timed by your microphone. A noisy room skews these numbers.'}</p>
        </div>
      </div>
    </section>
  );
}
