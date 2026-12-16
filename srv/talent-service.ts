import cds, { type Request } from '@sap/cds';
import { normalizeSkills, recommend } from './skills';

const { SELECT, INSERT, UPDATE } = cds.ql;

const transitions = {
  approveEnrollment: ['PENDING', 'APPROVED'],
  rejectEnrollment: ['PENDING', 'REJECTED'],
  completeEnrollment: ['APPROVED', 'COMPLETED'],
} as const;

function requireUUID(req: Request, field: string): string {
  const value = req.data[field];
  if (typeof value !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) {
    req.reject(400, `${field} must be a UUID.`, field);
  }
  return value;
}

function normalizeSkillField(req: Request, field: 'skills' | 'requiredSkills') {
  if (!(field in req.data)) return;
  const value = normalizeSkills(req.data[field]).join(', ');
  // Adding spaces after commas can exceed the CDS limit after input validation.
  const element = (req.target as cds.entity).elements[field];
  if ('length' in element && typeof element.length === 'number' && value.length > element.length) {
    req.reject(400, `Normalized skills exceed ${element.length} characters.`, field);
  }
  req.data[field] = value;
}

// Common unquoted addresses only. The demo does not verify mailbox ownership.
function validEmail(value: string) {
  const [local, domain, extra] = value.split('@');
  if (extra !== undefined || !domain || local.length > 64 || value.length > 254) return false;
  const validLocal = local.split('.').every((part) => /^[a-z0-9!#$%&'*+/=?^_{|}~-]+$/.test(part));
  const labels = domain.split('.');
  return (
    validLocal &&
    labels.length >= 2 &&
    /^[a-z]{2,63}$/.test(labels.at(-1)!) &&
    labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  );
}

function trimRequired(req: Request, fields: string[]) {
  for (const field of fields) {
    if (req.event === 'UPDATE' && !(field in req.data)) continue;
    const value = req.data[field];
    if (typeof value !== 'string' || !value.trim()) req.reject(400, `${field} is required.`, field);
    req.data[field] = value.trim();
  }
}

export default class TalentService extends cds.ApplicationService {
  override async init() {
    // All queries below join CAP's current request transaction. Domain writes
    // are intentionally separate from the read-only OData projection.
    const { Students, Programs, Enrollments } = cds.entities('talent');

    // Concurrent changeset writes can reach SQLite constraints after the prechecks.
    this.on('error', (error) => {
      if (!('code' in error) || error.code !== 'ERR_SQLITE_ERROR' || !('errcode' in error)) return;
      switch (error.errcode) {
        case 787: // SQLITE_CONSTRAINT_FOREIGNKEY
          error.message = 'The change conflicts with an enrollment reference.';
          break;
        case 1555: // SQLITE_CONSTRAINT_PRIMARYKEY
        case 2067: // SQLITE_CONSTRAINT_UNIQUE
          error.message = 'A record with this key already exists.';
          break;
        default:
          return;
      }
      Object.assign(error, { code: '409', status: 409 });
    });

    const approvedSeats = async (program_ID: string): Promise<number> => {
      const row = await SELECT.one
        .from(Enrollments)
        .columns('count(*) as total')
        .where({ program_ID, status: 'APPROVED' });
      return Number(row.total);
    };

    this.before(['CREATE', 'UPDATE', 'DELETE'], ['Students', 'Programs'], (req) => {
      if (req.path.includes('/') || req.data.enrollments !== undefined || Array.isArray(req.data)) {
        req.reject(405, 'Write one student or program directly. Use actions for enrollments.');
      }
      if (req.data.ID != null) requireUUID(req, 'ID');
    });

    this.before(['CREATE', 'UPDATE'], 'Students', async (req) => {
      trimRequired(req, ['firstName', 'lastName', 'email']);
      const data = req.data;
      normalizeSkillField(req, 'skills');
      if (!('email' in data)) return;

      data.email = data.email.toLowerCase();
      if (!validEmail(data.email)) {
        req.reject(400, 'Enter a valid email address.', 'email');
      }
      const existing = await SELECT.one.from(Students).columns('ID').where({ email: data.email });
      if (existing && (req.event === 'CREATE' || existing.ID !== data.ID)) {
        req.reject(409, 'This email is already in use.', 'email');
      }
    });

    this.before(['CREATE', 'UPDATE'], 'Programs', async (req) => {
      trimRequired(req, ['title', 'category']);
      const data = req.data;
      normalizeSkillField(req, 'requiredSkills');
      if (data.active === null) req.reject(400, 'Active must be true or false.', 'active');
      if (req.event === 'UPDATE' && !('capacity' in data)) return;
      if (!Number.isInteger(data.capacity) || data.capacity < 1) {
        req.reject(400, 'Capacity must be a positive integer.', 'capacity');
      }
      if (req.event === 'UPDATE' && data.capacity < (await approvedSeats(data.ID))) {
        req.reject(409, 'Capacity cannot be lower than the number of approved students.');
      }
    });

    this.before('DELETE', ['Students', 'Programs'], async (req) => {
      const key = req.target.name === this.entities.Students.name ? 'student_ID' : 'program_ID';
      if (
        await SELECT.one
          .from(Enrollments)
          .columns('ID')
          .where({ [key]: req.data.ID })
      ) {
        req.reject(409, 'Cannot delete a record with enrollment history.');
      }
    });

    this.on('recommendPrograms', async (req) => {
      const { studentID, skills } = req.data;
      if (studentID != null && skills != null) req.reject(400, 'Provide a student or skills, not both.');
      let input = skills;
      if (studentID != null) {
        requireUUID(req, 'studentID');
        const profile = await SELECT.one.from(Students, studentID).columns('skills');
        if (!profile) req.reject(404, 'Student not found.');
        input = profile.skills;
      }
      const programs = await SELECT.from(Programs)
        .columns('ID', 'title', 'requiredSkills')
        .where({ active: true });
      return recommend(input, programs);
    });

    this.on('enrollStudent', async (req) => {
      const student_ID = requireUUID(req, 'studentID');
      const program_ID = requireUUID(req, 'programID');
      if (!(await SELECT.one.from(Students, student_ID).columns('ID')))
        req.reject(404, 'Student not found.');
      const program = await SELECT.one.from(Programs, program_ID).columns('active');
      if (!program) req.reject(404, 'Program not found.');
      if (!program.active) req.reject(409, 'This program is inactive.');
      if (await SELECT.one.from(Enrollments).where({ student_ID, program_ID })) {
        req.reject(409, 'This student already has an enrollment in this program.');
      }
      const ID = cds.utils.uuid();
      await INSERT.into(Enrollments).entries({ ID, student_ID, program_ID, status: 'PENDING' });
      return SELECT.one.from(Enrollments, ID);
    });

    for (const [action, [from, to]] of Object.entries(transitions)) {
      this.on(action, async (req) => {
        const ID = requireUUID(req, 'enrollmentID');
        const enrollment = await SELECT.one.from(Enrollments, ID);
        if (!enrollment) req.reject(404, 'Enrollment not found.');
        if (enrollment.status !== from) {
          req.reject(409, `Cannot change an enrollment from ${enrollment.status} to ${to}.`);
        }
        if (to === 'APPROVED') {
          const program = await SELECT.one.from(Programs, enrollment.program_ID);
          if (!program.active) req.reject(409, 'This program is inactive.');
          if ((await approvedSeats(program.ID)) >= program.capacity) {
            req.reject(409, 'Program capacity has been reached.');
          }
          // Actions in one OData changeset can read the same seat before either writes.
          req.before('commit', async () => {
            const current = await SELECT.one.from(Programs, program.ID).columns('capacity');
            if ((await approvedSeats(program.ID)) > current.capacity) {
              req.reject(409, 'Program capacity has been reached.');
            }
          });
        }
        const changed = await UPDATE.entity(Enrollments).set({ status: to }).where({ ID, status: from });
        if (!changed) req.reject(409, 'Enrollment changed. Refresh and retry.');
        return SELECT.one.from(Enrollments, ID);
      });
    }
    return super.init();
  }
}
