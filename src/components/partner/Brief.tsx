import { useEffect, useId, useRef, useState } from 'react';
import { copy } from '../../data/copy';
import { cities, immersion, projectTracks } from '../../data/site';
import { whatsapp } from '../../lib/links';
import { collegeMessage, companyMessage, limits, months, openMessage, readStudents, routeFrom, wellFormed, type College, type Company, type Route } from './message';
import './brief.css';

const t = copy.partner;
const wantOptions = [
  { id: 'chapter', label: 'A chapter on campus' },
  { id: 'immersion', label: 'A Delhi immersion' },
  { id: 'competition', label: 'A competition' },
] as const;

const full = (max: number) => `This line holds ${max} characters. Add the rest in your message.`;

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
  const empty = !message.trim();
  const over = message.length - limits.message;
  const sendable = !empty && over <= 0;
  const held = empty
    ? 'The message is empty. Write something, or go back to your answers.'
    : over > 0
      ? `This is ${over.toLocaleString('en-IN')} characters over the ${limits.message.toLocaleString('en-IN')} limit. Shorten it to open WhatsApp. Nothing you typed has been cut.`
      : over === 0 ? `You have reached the ${limits.message.toLocaleString('en-IN')} character limit.` : '';
  useEffect(() => setCopied(''), [message]);

  const { count: students, problem } = readStudents(college.students);
  const studentNote = problem || (college.want === 'immersion' && students !== null && students < immersion.minStudents
      ? `Immersions are for ${immersion.minStudents} students or more.`
      : '');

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
            <input type="radio" name={`${id}route`} aria-describedby={route ? undefined : `${id}${r}`} checked={route === r} onChange={() => setRoute(r)} />
            <span>{r === 'college' ? t.collegeTab : t.companyTab}</span>
          </label>
        ))}
      </fieldset>

      {!route && <>
        <div className="brief-asks">
          <p id={`${id}college`}>We ask what you want, your city, how many students and which month.</p>
          <p id={`${id}company`}>We ask what kind of project, which cities, when, and what it should achieve.</p>
        </div>
        <div className="brief-skip">
          <div><p>Or skip the questions and start with this:</p><p>“{openMessage}”</p></div>
          <div><p><a href={whatsapp(openMessage)} target="_blank" rel="noopener noreferrer">{t.send}<span className="visually-hidden"> (opens a new tab)</span></a></p>
          <p>{t.sendNote}</p></div>
        </div>
      </>}

      {route && <div className="brief-body">
        <fieldset className="brief-form" disabled={!ready}>
          <legend className="visually-hidden">Your answers</legend>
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
              <p role="status">{college.city.length >= limits.city && full(limits.city)}</p>
            </div>
            <div className="field">
              <label htmlFor={`${id}students`}>About how many students?</label>
              <input id={`${id}students`} className="short" type="text" inputMode="numeric" autoComplete="off" aria-describedby={`${id}note`} value={college.students} onChange={(e) => setCollege({ ...college, students: e.target.value })} />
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
              <p role="status">{company.goal.length >= limits.goal && full(limits.goal)}</p>
            </div>
          </>}
        </fieldset>

        <div className="brief-message">
          <label htmlFor={`${id}message`}>Your message. Change anything.</label>
          <textarea ref={box} id={`${id}message`} rows={7} aria-describedby={`${id}held`} autoComplete="off" readOnly={!ready} value={message} onChange={(e) => setEdited(e.target.value)} />
          <p id={`${id}held`} role="status">{held}</p>
          <div role="status">
            {edited !== null && <p>You changed the message, so your answers no longer update it.</p>}
          </div>
          {edited !== null && <button type="button" className="brief-link" onClick={() => { setEdited(null); box.current?.focus(); }}>Drop my changes and use my answers</button>}
          <div className="brief-actions">
            {sendable
              ? <a className="button" href={whatsapp(wellFormed(message))} target="_blank" rel="noopener noreferrer">{t.send}<span className="visually-hidden"> (opens a new tab)</span></a>
              : <a className="button" role="link" aria-disabled="true">{t.send}</a>}
            <button type="button" className="brief-link" disabled={!ready || empty} onClick={copyMessage}>Copy the message</button>
          </div>
          <p role="status">{copied}</p>
          <p>{t.sendNote}</p>
        </div>
      </div>}
    </div>
  );
}
