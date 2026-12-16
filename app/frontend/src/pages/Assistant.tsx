import { useState, type FormEvent } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { PageHeading, Tags } from '../components/ui';
import { api } from '../services/api';
import type { PageProps, Recommendation } from '../types';
import './Assistant.css';

export default function Assistant({ data, onEnroll }: PageProps) {
  const [profileMode, setProfileMode] = useState(true);
  const [studentID, setStudentID] = useState('');
  const [skills, setSkills] = useState('');
  const [results, setResults] = useState<Recommendation[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const student = data.students.find((s) => s.ID === studentID);

  function reset() {
    setResults(undefined);
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    reset();
    setBusy(true);
    try {
      setResults(await api.recommend(profileMode ? { studentID } : { skills }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to compare skills.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Program Assistant"
        description="Compare your skills with the requirements of active programs."
      />
      <div className="assistant">
        <form className="panel compare" onSubmit={submit}>
          <h2>Find a program</h2>
          <div className="switcher">
            {['Student profile', 'Enter skills'].map((mode, i) => (
              <button
                key={mode}
                type="button"
                aria-pressed={profileMode === (i === 0)}
                disabled={busy}
                onClick={() => {
                  setProfileMode(i === 0);
                  reset();
                }}
              >
                {mode}
              </button>
            ))}
          </div>
          {profileMode ? (
            <>
              <label>
                Student
                <select
                  required
                  disabled={busy}
                  value={studentID}
                  onChange={(e) => {
                    setStudentID(e.target.value);
                    reset();
                  }}
                >
                  <option value="">Select a student</option>
                  {data.students.map((s) => (
                    <option key={s.ID} value={s.ID}>
                      {s.firstName} {s.lastName}
                    </option>
                  ))}
                </select>
              </label>
              {student &&
                (student.skills ? (
                  <Tags value={student.skills} />
                ) : (
                  <span className="muted">No skills listed</span>
                ))}
            </>
          ) : (
            <label>
              Skills (comma-separated)
              <input
                value={skills}
                maxLength={1000}
                placeholder="Python, C++, SQL"
                disabled={busy}
                onChange={(e) => {
                  setSkills(e.target.value);
                  reset();
                }}
              />
            </label>
          )}
          <button className="button primary" disabled={busy || (profileMode && !student)}>
            {busy ? 'Comparing…' : 'Find programs'}
            <ArrowRight size={16} />
          </button>
          {error && (
            <span role="alert" className="error">
              {error}
            </span>
          )}
          <div className="method">
            <h3>How coverage works</h3>
            <p>
              Each required skill counts equally. Matching two of three gives 67% coverage. Programs
              without prerequisites show 100%.
            </p>
            <p>
              Matching runs locally using exact tags. It ignores case and repeated skills. It does not
              assess proficiency or eligibility.
            </p>
          </div>
        </form>
        <section className="matches" aria-label="Recommendations" aria-live="polite">
          {!results ? (
            <div className="panel empty">
              <Compass size={39} strokeWidth={1.6} />
              <h2>{busy ? 'Comparing skills…' : 'Explore your options'}</h2>
              <p>
                {profileMode ? 'Select a student' : 'Enter a list of skills'} to see matches and skills
                to learn.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="panel empty">No active programs to compare.</div>
          ) : (
            results.map((result) => {
              const enrolled =
                profileMode &&
                data.enrollments.some(
                  (row) => row.student_ID === studentID && row.program_ID === result.programID,
                );
              return (
                <article className="panel match" key={result.programID}>
                  <header>
                    <h2>{result.title}</h2>
                    <strong>{result.score}% coverage</strong>
                  </header>
                  <p>{result.explanation}</p>
                  <div className="skill-comparison">
                    <div>
                      <h3>Matched skills</h3>
                      {result.matchedSkills.length ? (
                        <Tags value={result.matchedSkills.join(',')} />
                      ) : (
                        'None'
                      )}
                    </div>
                    <div>
                      <h3>Missing skills</h3>
                      {result.missingSkills.length ? (
                        <Tags value={result.missingSkills.join(',')} />
                      ) : (
                        'None'
                      )}
                    </div>
                  </div>
                  {profileMode &&
                    (enrolled ? (
                      <span className="muted">Enrollment on file</span>
                    ) : (
                      <button
                        className="button small"
                        onClick={() => onEnroll({ studentID, programID: result.programID })}
                      >
                        New enrollment
                      </button>
                    ))}
                </article>
              );
            })
          )}
        </section>
      </div>
    </>
  );
}
