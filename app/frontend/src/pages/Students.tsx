import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Avatar, Modal, PageHeading, StatusBadge, Tags } from '../components/ui';
import { api } from '../services/api';
import type { PageProps, Student, StudentInput } from '../types';
import './Students.css';

type Dialog = { kind: 'create' } | { kind: 'edit' | 'profile' | 'delete'; student: Student };

function fullName(student: Student) {
  return `${student.firstName} ${student.lastName}`;
}

export default function Students({ data, onChange, onEnroll }: PageProps) {
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = dialog && dialog.kind !== 'create' ? dialog.student : undefined;
  const history = data.enrollments.filter((row) => row.student_ID === selected?.ID);
  const search = query.trim().toLowerCase();
  const students = data.students.filter((student) =>
    [fullName(student), student.skills, student.email].some((field) =>
      field?.toLowerCase().includes(search),
    ),
  );

  function close() {
    if (busy) return;
    setError('');
    setDialog(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !dialog) return;
    setBusy(true);
    setError('');
    try {
      let message: string;
      if (dialog.kind === 'delete') {
        await api.deleteStudent(dialog.student.ID);
        message = 'Student deleted.';
      } else {
        const form = new FormData(event.currentTarget);
        const value = (key: keyof StudentInput) => String(form.get(key) ?? '').trim();
        const input: StudentInput = {
          firstName: value('firstName'),
          lastName: value('lastName'),
          email: value('email'),
          university: value('university'),
          degree: value('degree'),
          skills: value('skills'),
        };
        if (dialog.kind === 'edit') {
          await api.updateStudent(dialog.student.ID, input);
          message = 'Student updated.';
        } else {
          await api.createStudent(input);
          message = 'Student created.';
        }
        setQuery('');
      }
      setDialog(null);
      await onChange(message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your changes.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading title="Students" description="Manage student profiles, skills and program history.">
        <button className="button primary" onClick={() => setDialog({ kind: 'create' })}>
          <Plus size={17} /> Add student
        </button>
      </PageHeading>

      <section className="panel student-list" aria-label="Student directory">
        <div className="toolbar">
          <div className="student-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search students"
              placeholder="Search by name, email or skill"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <span className="muted" role="status">
            {students.length} {students.length === 1 ? 'student' : 'students'}
          </span>
        </div>
        {students.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th className="student-education">Education</th>
                  <th className="student-skills">Skills</th>
                  <th className="student-controls">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.ID}>
                    <td>
                      <div className="person">
                        <Avatar student={student} />
                        <div>
                          <button
                            className="student-name"
                            title="View profile and program history"
                            onClick={() => setDialog({ kind: 'profile', student })}
                          >
                            {fullName(student)}
                          </button>
                          <span className="muted student-secondary">{student.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="student-education">
                      {student.university || '—'}
                      <span className="muted student-secondary">{student.degree}</span>
                    </td>
                    <td className="student-skills">
                      {student.skills ? <Tags value={student.skills} /> : '—'}
                    </td>
                    <td className="student-controls">
                      <button
                        className="icon-button"
                        aria-label={`Edit ${fullName(student)}`}
                        title="Edit student"
                        onClick={() => setDialog({ kind: 'edit', student })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Delete ${fullName(student)}`}
                        title="Delete student"
                        onClick={() => setDialog({ kind: 'delete', student })}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            {search ? 'No students match this search.' : 'Add a student to start your directory.'}
          </div>
        )}
      </section>

      {dialog?.kind === 'profile' && selected && (
        <Modal title={fullName(selected)} onClose={close}>
          <div className="student-profile">
            <p className="muted">{selected.email}</p>
            <p>
              {[selected.university, selected.degree].filter(Boolean).join(' · ') ||
                'No education listed'}
            </p>
            {selected.skills ? <Tags value={selected.skills} /> : <p>No skills listed</p>}
            <h3>Program history</h3>
            {history.length ? (
              <ul>
                {history.map((row) => (
                  <li key={row.ID}>
                    {row.program.title}
                    <StatusBadge status={row.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No enrollments yet.</p>
            )}
          </div>
          <div className="actions">
            <button className="button" onClick={() => setDialog({ kind: 'edit', student: selected })}>
              Edit profile
            </button>
            <button
              className="button primary"
              onClick={() => {
                close();
                onEnroll({ studentID: selected.ID });
              }}
            >
              New enrollment
            </button>
          </div>
        </Modal>
      )}

      {dialog?.kind === 'delete' && selected && (
        <Modal title="Delete student" onClose={close}>
          {history.length ? (
            <>
              <p>
                {fullName(selected)} has enrollment history. Their profile must be kept to preserve these
                records.
              </p>
              <div className="actions">
                <button className="button" onClick={close}>
                  Close
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={submit}>
              <p>Delete {fullName(selected)} from the student directory? This cannot be undone.</p>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="actions">
                <button type="button" className="button" onClick={close} disabled={busy}>
                  Cancel
                </button>
                <button className="button danger" disabled={busy}>
                  {busy ? 'Deleting…' : 'Delete student'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <Modal title={selected ? 'Edit student' : 'Add student'} onClose={close}>
          <form onSubmit={submit}>
            <div className="form-grid">
              <label>
                First name
                <input
                  name="firstName"
                  required
                  pattern=".*\S.*"
                  maxLength={80}
                  defaultValue={selected?.firstName}
                />
              </label>
              <label>
                Last name
                <input
                  name="lastName"
                  required
                  pattern=".*\S.*"
                  maxLength={80}
                  defaultValue={selected?.lastName}
                />
              </label>
              <label className="wide">
                Email
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  defaultValue={selected?.email}
                />
              </label>
              <label>
                University
                <input name="university" maxLength={160} defaultValue={selected?.university ?? ''} />
              </label>
              <label>
                Degree
                <input name="degree" maxLength={120} defaultValue={selected?.degree ?? ''} />
              </label>
              <label className="wide">
                Skills
                <input
                  name="skills"
                  maxLength={1000}
                  placeholder="Separate skills with commas"
                  defaultValue={selected?.skills ?? ''}
                />
              </label>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button type="button" className="button" disabled={busy} onClick={close}>
                Cancel
              </button>
              <button className="button primary" disabled={busy}>
                {busy ? 'Saving…' : selected ? 'Save changes' : 'Create student'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
