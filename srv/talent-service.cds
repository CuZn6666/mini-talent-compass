using { talent } from '../db/schema';

@path: 'talent'
service TalentService {
  entity Students as projection on talent.Students;
  entity Programs as projection on talent.Programs;
  @readonly entity Enrollments as projection on talent.Enrollments;

  action enrollStudent(studentID: UUID not null, programID: UUID not null) returns Enrollments;
  action approveEnrollment(enrollmentID: UUID not null) returns Enrollments;
  action rejectEnrollment(enrollmentID: UUID not null) returns Enrollments;
  action completeEnrollment(enrollmentID: UUID not null) returns Enrollments;

  type Recommendation {
    programID     : UUID;
    title         : String(160);
    matchedSkills : many String;
    missingSkills : many String;
    score         : Integer;
    explanation   : String;
  }
  function recommendPrograms(studentID: UUID, skills: String(1000)) returns many Recommendation;
}
