import { useEffect, useId, useState } from 'react';
import { immersion } from '../../data/site';
import { estimate, readStudents, rupees } from './message';
import './brief.css';

const dayChoices = Array.from({ length: immersion.maxDays - immersion.minDays + 1 }, (_, i) => immersion.minDays + i);

export default function Estimate() {
  const id = useId();
  const [text, setText] = useState(String(immersion.minStudents));
  const [days, setDays] = useState(immersion.minDays);
  const [ready, setReady] = useState(false); // typing before the script is live would be lost
  useEffect(() => setReady(true), []);
  const { count: students, problem } = readStudents(text, immersion.minStudents);
  const total = estimate(students, days);
  return (
    <div className="estimate">
      <h3>Work out a starting price</h3>
      <div className="field">
        <label htmlFor={`${id}s`}>Students, {immersion.minStudents} or more</label>
        <input id={`${id}s`} className="short" type="text" disabled={!ready} inputMode="numeric" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <fieldset className="field brief-options days" disabled={!ready}>
        <legend>Days</legend>
        {dayChoices.map((d) => (
          <label key={d}>
            <input type="radio" name={`${id}d`} checked={days === d} onChange={() => setDays(d)} />
            <span>{d}</span>
          </label>
        ))}
      </fieldset>
      <output htmlFor={`${id}s`}>
        {total === null || students === null
          ? <span>{problem || `Immersions are for ${immersion.minStudents} students or more.`}</span>
          : <>
            <strong>{rupees(total)}</strong>
            <span>{students.toLocaleString('en-IN')} students for {days} days at {rupees(immersion.ratePerStudentPerDay)} a day each</span>
          </>}
      </output>
      <p>This is a starting estimate, not a quote. InteractUp confirms the price once it knows your plan.</p>
    </div>
  );
}
