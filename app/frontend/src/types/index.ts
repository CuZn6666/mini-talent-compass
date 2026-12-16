export type StudentInput = {
  firstName: string;
  lastName: string;
  email: string;
  university: string;
  degree: string;
  skills: string;
};

export interface Student {
  ID: string;
  firstName: string;
  lastName: string;
  email: string;
  university: string | null;
  degree: string | null;
  skills: string | null;
}

export interface Program {
  ID: string;
  title: string;
  description: string | null;
  category: string;
  requiredSkills: string | null;
  capacity: number;
  startDate: string | null;
  active: boolean;
}

export const statuses = ['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED'] as const;
export type Status = (typeof statuses)[number];
export type Decision = 'approveEnrollment' | 'rejectEnrollment' | 'completeEnrollment';

export interface Enrollment {
  ID: string;
  student_ID: string;
  program_ID: string;
  status: Status;
  enrolledAt: string;
  student: Student;
  program: Program;
}

export interface Workspace {
  students: Student[];
  programs: Program[];
  enrollments: Enrollment[];
}

export type EnrollmentSelection = { studentID?: string; programID?: string };
export interface PageProps {
  data: Workspace;
  onChange: (message: string) => Promise<void>;
  onEnroll: (initial: EnrollmentSelection) => void;
}

export interface Recommendation {
  programID: string;
  title: string;
  matchedSkills: string[];
  missingSkills: string[];
  score: number;
  explanation: string;
}
