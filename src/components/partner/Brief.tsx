import { useEffect, useId, useRef, useState } from 'react';
import { copy } from '../../data/copy';
import { cities, immersion, projectTracks } from '../../data/site';
import { whatsapp } from '../../lib/links';
import { collegeMessage, companyMessage, limits, months, openMessage, parseCount, routeFrom, wellFormed, type College, type Company, type Route } from './message';
import './brief.css';

const t = copy.partner;
const wantOptions = [
  { id: 'chapter', label: 'A chapter on campus' },
  { id: 'immersion', label: 'A Delhi immersion' },
  { id: 'competition', label: 'A competition' },
] as const;

function Month({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} autoComplete="off" onChange={(e) => onChange(e.target.value)}>
        <option value="">Not sure yet</option>
        {months.map((m) => <option key={m}>{m}</option>)}
      </select>
    </div>
  );
}

export default function Brief() {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<Route | null>(null);
  const [college, setCollege] = useState<College>({ want: '', city: '', students: '', month: '' });
  const [company, setCompany] = useState<Company>({ track: '', cities: [], month: '', goal: '' });
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    setRoute(routeFrom(window.location.search));
    setReady(true);
  }, []);
  // The page below shows only the half that matches the choice.
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('[data-partner]');
    if (page) page.dataset.partner = route ?? '';
  }, [route]);

  const built = route === 'college' ? collegeMessage(college) : route === 'company' ? companyMessage(company) : openMessage;
  const message = edited ?? built;
  useEffect(() => setCopied(''), [message]);

  const students = parseCount(college.students);
  const studentNote = college.students.trim() && students === null
    ? 'Use digits, like 60.'
    : college.want === 'immersion' && students !== null && students < immersion.minStudents
      ? `Immersions are for ${immersion.minStudents} students or more.`
      : '';

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied('Copied.');
      return;
    } catch { /* blocked or missing: fall through to selecting the text */ }
    box.current?.focus();
    box.current?.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch { /* not supported */ }
    setCopied(done ? 'Copied.' : 'Your browser blocked copying. The message is selected, so you can copy it yourself.');
  }

  return (
    <div className="brief">
      <fieldset className="brief-sides" disabled={!ready}>
        <legend className="visually-hidden">Who are you?</legend>
        {(['college', 'company'] as const).map((r) => (
          <label key={r}>
            <input type="radio" name={`${id}route`} checked={route === r} onChange={() => setRoute(r)} />
            <span>{r === 'college' ? t.collegeTab : t.companyTab}</span>
          </label>
        ))}
      </fieldset>

      <div className="brief-body">
        <fieldset className="brief-form" disabled={!ready}>
          <legend className="visually-hidden">Your answers</legend>
          {!route && <p>Pick a side to get your four questions. Every one is optional.</p>}

          {route === 'college' && <>
            <fieldset className="field brief-options">
              <legend>What do you want?</legend>
              {wantOptions.map((w) => (
                <label key={w.id}>
                  <input type="radio" name={`${id}want`} checked={college.want === w.id} onChange={() => setCollege({ ...college, want: w.id })} />
                  <span>{w.label}</span>
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label htmlFor={`${id}city`}>Which city is your college in?</label>
              <input id={`${id}city`} type="text" autoComplete="off" maxLength={limits.city} value={college.city} onChange={(e) => setCollege({ ...college, city: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`${id}students`}>About how many students?</label>
              <input id={`${id}students`} className="short" type="text" inputMode="numeric" autoComplete="off" maxLength={limits.students} aria-describedby={`${id}note`} value={college.students} onChange={(e) => setCollege({ ...college, students: e.target.value })} />
              <p id={`${id}note`} role="status">{studentNote}</p>
            </div>
            <Month label="Roughly which month?" value={college.month} onChange={(month) => setCollege({ ...college, month })} />
          </>}

          {route === 'company' && <>
            <div className="field">
              <label htmlFor={`${id}track`}>What kind of project?</label>
              <select id={`${id}track`} autoComplete="off" value={company.track} onChange={(e) => setCompany({ ...company, track: e.target.value })}>
                <option value="">Not sure yet</option>
                {projectTracks.map((p) => <option key={p.name}>{p.name}</option>)}
              </select>
            </div>
            <fieldset className="field brief-options">
              <legend>Which cities?</legend>
              {cities.map((c) => (
                <label key={c}>
                  <input type="checkbox" checked={company.cities.includes(c)} onChange={(e) => setCompany({ ...company, cities: cities.filter((x) => (x === c ? e.target.checked : company.cities.includes(x))) })} />
                  <span>{c}</span>
                </label>
              ))}
            </fieldset>
            <Month label="When would it start?" value={company.month} onChange={(month) => setCompany({ ...company, month })} />
            <div className="field">
              <label htmlFor={`${id}goal`}>What should it achieve? One line is enough.</label>
              <input id={`${id}goal`} type="text" autoComplete="off" maxLength={limits.goal} value={company.goal} onChange={(e) => setCompany({ ...company, goal: e.target.value })} />
            </div>
          </>}
        </fieldset>

        <div className="brief-message">
          <label htmlFor={`${id}message`}>Your message. Change anything.</label>
          <textarea ref={box} id={`${id}message`} rows={7} maxLength={limits.message} autoComplete="off" readOnly={!ready} value={message} onChange={(e) => setEdited(e.target.value)} />
          <div role="status">
            {edited !== null && <p>You changed the message, so your answers no longer update it.</p>}
          </div>
          {edited !== null && <button type="button" className="brief-link" onClick={() => { setEdited(null); box.current?.focus(); }}>Drop my changes and use my answers</button>}
          <div className="brief-actions">
            <a className="button" href={whatsapp(wellFormed(message))} target="_blank" rel="noopener noreferrer">{t.send}<span className="visually-hidden"> (opens a new tab)</span></a>
            <button type="button" className="brief-link" disabled={!ready} onClick={copyMessage}>Copy the message</button>
          </div>
          <p role="status">{copied}</p>
          <p>{t.sendNote}</p>
        </div>
      </div>
    </div>
  );
}
