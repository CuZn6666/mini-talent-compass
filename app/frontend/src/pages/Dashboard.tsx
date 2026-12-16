import { useState } from 'react';
import { ArrowRight, BookOpen, ClipboardCheck, Clock3, Plus, Users } from 'lucide-react';
import { PageHeading, statusLabels } from '../components/ui';
import { type Enrollment, type PageProps, type Status } from '../types';
import { EnrollmentTable } from './Enrollments';
import './Dashboard.css';

const day = 86_400_000;
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function Trend({ rows }: { rows: Enrollment[] }) {
  const [period, setPeriod] = useState(7);
  const [hover, setHover] = useState<number>();
  // End the series on the latest recorded day, so older datasets stay readable.
  const last = Math.floor(Date.parse(rows[0].enrolledAt) / day);
  const points = Array.from({ length: 7 }, (_, i) => {
    const end = last - (6 - i) * period;
    const count = rows.filter((row) => Date.parse(row.enrolledAt) < (end + 1) * day).length;
    return { label: dateLabel.format(end * day), count };
  });
  const step = Math.max(1, Math.ceil(rows.length / 4));
  const coords = points.map(({ count }, i) => ({ x: i * 100, y: 160 - (40 * count) / step }));
  // Horizontal tangents keep the interpolated line inside each pair of samples.
  const line = coords
    .map(({ x, y }, i) =>
      i === 0 ? `M0 ${y}` : `C${x - 55} ${coords[i - 1].y} ${x - 45} ${y} ${x} ${y}`,
    )
    .join(' ');
  return (
    <section className="panel trend">
      <div className="panel-heading">
        <h2>Enrollment trend</h2>
        <select
          aria-label="Trend interval"
          value={period}
          onChange={(event) => setPeriod(Number(event.target.value))}
        >
          <option value="7">Weekly</option>
          <option value="1">Daily</option>
        </select>
      </div>
      <div className="plot" role="group" aria-label="Cumulative enrollments through each date, UTC">
        {[4, 3, 2, 1, 0].map((tick) => (
          <div key={tick} className="gridline" style={{ top: (4 - tick) * 25 + '%' }}>
            <span>{tick * step}</span>
          </div>
        ))}
        <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3776ff" stopOpacity=".23" />
              <stop offset="100%" stopColor="#3776ff" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path d={line + ' L600 160 H0Z'} fill="url(#area)" />
          <path
            d={line}
            fill="none"
            stroke="#326df5"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.7"
          />
        </svg>
        {points.map(({ label, count }, i) => (
          <div key={i} style={{ left: (i * 100) / 6 + '%' }} className="plot-tick">
            <span className="tick-label">{label}</span>
            <button
              aria-label={`${label}: ${count} total enrollments`}
              style={{ top: coords[i].y / 1.6 + '%' }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(undefined)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(undefined)}
              onClick={() => setHover(i)}
            >
              {i === hover && <span className="plot-tip">{count} total</span>}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

const segments: [Status, string][] = [
  ['APPROVED', '#326df5'],
  ['PENDING', '#f7ae35'],
  ['COMPLETED', '#18b597'],
  ['REJECTED', '#f17980'],
];

function Breakdown({ rows }: { rows: Enrollment[] }) {
  let offset = 0;
  const items = segments.map(([status, color]) => {
    const count = rows.filter((row) => row.status === status).length;
    const length = (count * 100) / rows.length;
    const start = offset;
    offset += length;
    return { status, color, count, start, length };
  });
  return (
    <section className="panel breakdown">
      <div className="panel-heading">
        <h2>Enrollment status</h2>
      </div>
      <div className="breakdown-body">
        <div className="donut">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {items.map(({ color, start, length }) => (
              <circle
                key={color}
                pathLength="100"
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={color}
                strokeWidth="13"
                strokeDasharray={`${length * (length === 100 ? 1 : 0.97)} 100`}
                strokeDashoffset={-start}
              />
            ))}
          </svg>
          <div>
            <strong>{rows.length}</strong>
            <span>Total</span>
          </div>
        </div>
        <ul>
          {items.map(({ status, count, color }) => (
            <li key={status}>
              <i style={{ backgroundColor: color }} />
              {statusLabels[status]}
              <b>{count}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Dashboard({ data, onEnroll }: PageProps) {
  const { students, programs, enrollments } = data;
  const metrics = [
    { label: 'Total students', value: students.length, icon: Users, path: 'students' },
    {
      label: 'Active programs',
      value: programs.filter((p) => p.active).length,
      icon: BookOpen,
      path: 'programs',
    },
    { label: 'Total enrollments', value: enrollments.length, icon: ClipboardCheck, path: 'enrollments' },
    {
      label: 'Pending approvals',
      value: enrollments.filter((e) => e.status === 'PENDING').length,
      icon: Clock3,
      path: 'enrollments/pending',
    },
  ];
  return (
    <>
      <PageHeading
        title="Dashboard"
        description="An overview of your students, programs, and enrollments."
      >
        <button className="button primary" onClick={() => onEnroll({})}>
          <Plus size={18} /> New enrollment
        </button>
      </PageHeading>
      <div className="metrics">
        {metrics.map(({ label, value, icon: Icon, path }, i) => (
          <a key={path} href={'#' + path} className="panel metric">
            <div className={'metric-icon tone-' + i}>
              <Icon size={22} />
            </div>
            <div>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          </a>
        ))}
      </div>
      {enrollments.length > 0 && (
        <div className="charts">
          <Trend rows={enrollments} />
          <Breakdown rows={enrollments} />
        </div>
      )}
      <section className="panel recent">
        <div className="panel-heading">
          <h2>Recent enrollments</h2>
          <a href="#enrollments">
            View all <ArrowRight size={16} />
          </a>
        </div>
        {enrollments.length > 0 ? (
          <EnrollmentTable rows={enrollments.slice(0, 5)} />
        ) : (
          <div className="empty">Create an enrollment to see activity here.</div>
        )}
      </section>
    </>
  );
}
