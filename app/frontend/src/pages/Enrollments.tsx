import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Avatar, Modal, PageHeading, StatusBadge, statusLabels } from '../components/ui';
import { api } from '../services/api';
import {
  statuses,
  type Decision,
  type Enrollment,
  type EnrollmentSelection,
  type PageProps,
  type Workspace,
} from '../types';
import './Enrollments.css';

const enrollmentDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const messages: Record<Decision, string> = {
  approveEnrollment: 'Enrollment approved.',
  rejectEnrollment: 'Enrollment rejected.',
  completeEnrollment: 'Enrollment completed.',
};

interface DialogProps {
  data: Workspace;
  initial: EnrollmentSelection;
  onClose: () => void;
  onChange: PageProps['onChange'];
}

export function EnrollmentDialog({ data, initial, onClose, onChange }: DialogProps) {
  const [studentID, setStudentID] = useState(initial.studentID ?? '');
  const [programID, setProgramID] = useState(initial.programID ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activePrograms = data.programs.filter((program) => program.active);
  const program = activePrograms.find((item) => item.ID === programID);
  const existing = data.enrollments.find(
    (row) => row.student_ID === studentID && row.program_ID === programID,
  );
  const seatsFilled = data.enrollments.filter(
    (row) => row.program_ID === programID && row.status === 'APPROVED',
  ).length;
  const full = program && seatsFilled >= program.capacity;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !studentID || !program || existing) return;
    setError('');
    setBusy(true);
    try {
      await api.enroll(studentID, program.ID);
      onClose();
      await onChange('Enrollment submitted for approval.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the enrollment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="New enrollment" onClose={() => !busy && onClose()}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="wide">
            Student
            <select
              required
              disabled={busy}
              value={studentID}
              onChange={(event) => {
                setStudentID(event.target.value);
                setError('');
              }}
            >
              <option value="">
                {data.students.length ? 'Select a student' : 'No students available'}
              </option>
              {data.students.map((student) => (
                <option key={student.ID} value={student.ID}>
                  {student.firstName} {student.lastName}
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Program
            <select
              required
              disabled={busy}
              value={programID}
              onChange={(event) => {
                setProgramID(event.target.value);
                setError('');
              }}
            >
              <option value="">
                {activePrograms.length ? 'Select a program' : 'No active programs'}
              </option>
              {activePrograms.map((item) => (
                <option key={item.ID} value={item.ID}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted" role="status">
          {existing
            ? `This student already has an enrollment in this program (${existing.status.toLowerCase()}).`
            : full
              ? 'All seats are filled. A new request must wait for a seat before approval.'
              : 'New enrollments start as pending. Approval reserves a seat.'}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy || !studentID || !program || !!existing}>
            {busy ? 'Enrolling…' : 'Enroll student'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EnrollmentActions({ row, onChange }: { row: Enrollment; onChange: PageProps['onChange'] }) {
  const [confirmReject, setConfirmReject] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function decide(action: Decision) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.decide(action, row.ID);
      await onChange(messages[action]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this enrollment.');
    } finally {
      setBusy(false);
      setConfirmReject(false);
    }
  }

  if (row.status !== 'PENDING' && row.status !== 'APPROVED') return <span className="muted">—</span>;

  return (
    <>
      <div className="decision-buttons">
        {row.status === 'APPROVED' ? (
          <button className="button small" disabled={busy} onClick={() => decide('completeEnrollment')}>
            Complete
          </button>
        ) : confirmReject ? (
          <>
            <button
              className="button danger small"
              disabled={busy}
              onClick={() => decide('rejectEnrollment')}
            >
              Confirm rejection
            </button>
            <button className="button small" disabled={busy} onClick={() => setConfirmReject(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button className="button small" disabled={busy} onClick={() => decide('approveEnrollment')}>
              Approve
            </button>
            <button className="button small" disabled={busy} onClick={() => setConfirmReject(true)}>
              Reject
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export function EnrollmentTable({
  rows,
  onChange,
}: {
  rows: Enrollment[];
  onChange?: PageProps['onChange'];
}) {
  if (!rows.length) return <div className="empty">No enrollments to show.</div>;
  return (
    <div className="table-wrap">
      <table className={onChange ? 'enrollment-table editable' : 'enrollment-table'}>
        <thead>
          <tr>
            <th>Student</th>
            <th>Program</th>
            <th className="enrollment-date">Enrolled on</th>
            <th>Status</th>
            {onChange && <th className="enrollment-actions">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.ID}>
              <td>
                <div className="person">
                  <Avatar student={row.student} />
                  <span>
                    {row.student.firstName} {row.student.lastName}
                  </span>
                </div>
              </td>
              <td>{row.program.title}</td>
              <td className="enrollment-date muted">
                <time dateTime={row.enrolledAt}>{enrollmentDate.format(new Date(row.enrolledAt))}</time>
              </td>
              <td>
                <StatusBadge status={row.status} />
              </td>
              {onChange && (
                <td className="enrollment-actions">
                  <EnrollmentActions row={row} onChange={onChange} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Enrollments({ data, onChange, onEnroll }: PageProps) {
  const [status, setStatus] = useState(location.hash === '#enrollments/pending' ? 'PENDING' : '');
  const rows = data.enrollments.filter((row) => !status || row.status === status);
  return (
    <>
      <PageHeading
        title="Enrollments"
        description="Review requests and track students through their programs."
      >
        <button className="button primary" onClick={() => onEnroll({})}>
          <Plus size={17} /> New enrollment
        </button>
      </PageHeading>
      <section className="panel" aria-label="Enrollment records">
        <div className="toolbar enrollment-filter">
          <select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option value={value} key={value}>
                {statusLabels[value]}
              </option>
            ))}
          </select>
          <span className="muted" role="status">
            {rows.length} {rows.length === 1 ? 'enrollment' : 'enrollments'}
          </span>
        </div>
        <EnrollmentTable rows={rows} onChange={onChange} />
      </section>
    </>
  );
}
