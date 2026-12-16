import { useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, ChartColumn, Cloud, CodeXml, PenTool } from 'lucide-react';
import { Modal, PageHeading, Tags } from '../components/ui';
import type { PageProps, Program } from '../types';
import './Programs.css';

const categoryIcons = new Map([
  ['Data & AI', ChartColumn],
  ['Cloud', Cloud],
  ['Engineering', CodeXml],
  ['Design', PenTool],
]);

const formatDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function ProgramInfo({ program, approved }: { program: Program; approved: number }) {
  const Icon = categoryIcons.get(program.category) ?? BookOpen;
  const status = !program.active ? 'Inactive' : approved >= program.capacity ? 'Full' : 'Active';

  return (
    <>
      <div className="program-row">
        <span className="program-category">
          <span className="program-icon">
            <Icon size={19} aria-hidden="true" />
          </span>
          {program.category}
        </span>
        <span className="program-status" data-status={status}>
          {status}
        </span>
      </div>
      <h2>{program.title}</h2>
      <div className="program-date">
        <CalendarDays size={15} aria-hidden="true" />
        {program.startDate ? (
          <time dateTime={program.startDate}>
            Starts {formatDate.format(new Date(program.startDate))}
          </time>
        ) : (
          'Start date to be announced'
        )}
      </div>
      <div className="program-skills">
        <h3>Required skills</h3>
        {program.requiredSkills ? (
          <Tags value={program.requiredSkills} />
        ) : (
          <span className="muted">None</span>
        )}
      </div>
      <div className="program-capacity">
        <div className="program-row">
          <span>Seats filled</span>
          <strong>
            {approved} / {program.capacity}
          </strong>
        </div>
        <progress
          aria-label={`Seats filled for ${program.title}`}
          value={approved}
          max={program.capacity}
        />
      </div>
    </>
  );
}

export default function Programs({ data, onEnroll }: PageProps) {
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [detailID, setDetailID] = useState<string>();
  const categories = [...new Set(data.programs.map((program) => program.category))].sort();
  const approvedByProgram = new Map<string, number>();
  for (const { status, program_ID } of data.enrollments) {
    if (status === 'APPROVED') {
      approvedByProgram.set(program_ID, (approvedByProgram.get(program_ID) ?? 0) + 1);
    }
  }

  const visible = data.programs.filter((program) => {
    if (category && program.category !== category) return false;
    const full = (approvedByProgram.get(program.ID) ?? 0) >= program.capacity;
    switch (availability) {
      case 'active':
        return program.active;
      case 'available':
        return program.active && !full;
      case 'full':
        return program.active && full;
      case 'inactive':
        return !program.active;
      default:
        return true;
    }
  });

  const detail = data.programs.find((program) => program.ID === detailID);
  const history = data.enrollments.filter((row) => row.program_ID === detailID);

  return (
    <>
      <PageHeading
        title="Programs"
        description="Browse training programs, review requirements and check capacity."
      />
      <div className="toolbar program-filters">
        <select
          aria-label="Category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Availability"
          value={availability}
          onChange={(event) => setAvailability(event.target.value)}
        >
          <option value="">All availability</option>
          <option value="active">Active</option>
          <option value="available">Seats available</option>
          <option value="full">Full</option>
          <option value="inactive">Inactive</option>
        </select>
        <span className="muted" role="status">
          {visible.length} {visible.length === 1 ? 'program' : 'programs'}
        </span>
      </div>
      <div className="program-grid">
        {visible.map((program) => (
          <article className="panel program-card" key={program.ID}>
            <ProgramInfo program={program} approved={approvedByProgram.get(program.ID) ?? 0} />
            <button
              type="button"
              className="program-link"
              aria-label={`View details for ${program.title}`}
              onClick={() => setDetailID(program.ID)}
            >
              View details <ArrowRight size={16} aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className="panel empty">
          {data.programs.length ? (
            <>
              <p>No programs match these filters.</p>
              <button
                className="button"
                onClick={() => {
                  setAvailability('');
                  setCategory('');
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            'No programs are available yet.'
          )}
        </div>
      )}
      {detail && (
        <Modal title="Program details" onClose={() => setDetailID(undefined)}>
          <div className="program-detail">
            <ProgramInfo program={detail} approved={approvedByProgram.get(detail.ID) ?? 0} />
            <p>{detail.description}</p>
            <p className="muted">
              {history.length} total enrollments ·{' '}
              {history.filter((row) => row.status === 'PENDING').length} pending ·{' '}
              {history.filter((row) => row.status === 'COMPLETED').length} completed
            </p>
            <p className="muted">
              {detail.active
                ? 'Only approved enrollments take a seat. New requests start as pending.'
                : 'This program is inactive and no longer accepts requests.'}
            </p>
          </div>
          <div className="actions">
            <button className="button" onClick={() => setDetailID(undefined)}>
              Close
            </button>
            {detail.active && (
              <button
                className="button primary"
                onClick={() => {
                  setDetailID(undefined);
                  onEnroll({ programID: detail.ID });
                }}
              >
                Enroll student
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
