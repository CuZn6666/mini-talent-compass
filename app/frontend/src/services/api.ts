import type {
  Decision,
  Enrollment,
  Recommendation,
  Program,
  Student,
  StudentInput,
  Workspace,
} from '../types';

const base = '/odata/v4/talent/';

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(
      payload?.error?.message || `Request failed (${response.status}). Check the CAP server.`,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

// CAP may paginate collections even when no $top was requested.
async function collection<T>(entity: string, query: string): Promise<T[]> {
  const result: T[] = [];
  let path = entity + '?' + query;
  while (path) {
    const page = await request<{ value: T[]; '@odata.nextLink'?: string }>(path);
    result.push(...page.value);
    const next = page['@odata.nextLink'];
    path = next ? entity + new URL(next, location.origin + base + path).search : '';
  }
  return result;
}

export const api = {
  async load(): Promise<Workspace> {
    const [students, programs, enrollments] = await Promise.all([
      collection<Student>('Students', '$orderby=firstName,lastName,ID'),
      collection<Program>('Programs', '$orderby=title,ID'),
      collection<Enrollment>('Enrollments', '$expand=student,program&$orderby=enrolledAt desc,ID'),
    ]);
    return { students, programs, enrollments };
  },
  async recommend(input: { studentID: string } | { skills: string }): Promise<Recommendation[]> {
    // OData string literals escape single quotes by doubling them before URL encoding.
    const params =
      'studentID' in input
        ? `studentID=${input.studentID},skills=null`
        : `studentID=null,skills='${encodeURIComponent(input.skills.replaceAll("'", "''"))}'`;
    const result = await request<{ value: Recommendation[] }>(`recommendPrograms(${params})`);
    return result.value;
  },
  createStudent: (input: StudentInput) => request<Student>('Students', 'POST', input),
  updateStudent: (id: string, input: StudentInput) =>
    request<Student>(`Students(${id})`, 'PATCH', input),
  deleteStudent: (id: string) => request<void>(`Students(${id})`, 'DELETE'),
  enroll: (studentID: string, programID: string) =>
    request('enrollStudent', 'POST', { studentID, programID }),
  decide: (action: Decision, enrollmentID: string) => request(action, 'POST', { enrollmentID }),
};
