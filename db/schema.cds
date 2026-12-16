namespace talent;

using { cuid, managed } from '@sap/cds/common';

@assert.unique.email: [email]
entity Students : cuid, managed {
  @mandatory firstName  : String(80) not null;
  @mandatory lastName   : String(80) not null;
  @mandatory email      : String(254) not null;
  university            : String(160);
  degree                : String(120);
  skills                : String(1000) default '';
  enrollments           : Association to many Enrollments on enrollments.student = $self;
}

entity Programs : cuid {
  @mandatory title      : String(160) not null;
  description           : String(1500);
  @mandatory category   : String(80) not null;
  requiredSkills        : String(1000) default '';
  @mandatory @assert.range: [1, 2147483647]
  capacity              : Integer not null;
  startDate             : Date;
  active                : Boolean not null default true;
  enrollments           : Association to many Enrollments on enrollments.program = $self;
}

type EnrollmentStatus : String(10) enum {
  PENDING;
  APPROVED;
  REJECTED;
  COMPLETED;
}

@assert.unique.studentProgram: [student, program]
entity Enrollments : cuid {
  student    : Association to Students not null;
  program    : Association to Programs not null;
  @assert.range status : EnrollmentStatus not null default #PENDING;
  enrolledAt : Timestamp not null default $now;
}
