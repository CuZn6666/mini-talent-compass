using { TalentService as service } from './talent-service';

// Keep presentation metadata on service projections, independent of persistence.
annotate service.Students with @(UI: {
  HeaderInfo: {
    TypeName: 'Student', TypeNamePlural: 'Students',
    Title: { Value: email }, Description: { Value: university }
  },
  SelectionFields: [lastName, university, skills],
  LineItem: [
    { Value: firstName }, { Value: lastName }, { Value: email },
    { Value: university }, { Value: degree }, { Value: skills }
  ],
  Facets: [
    { $Type: 'UI.ReferenceFacet', Label: 'Profile', Target: '@UI.FieldGroup#Profile' },
    { $Type: 'UI.ReferenceFacet', Label: 'Enrollments', Target: 'enrollments/@UI.LineItem' }
  ],
  FieldGroup #Profile: { Data: [
    { Value: firstName }, { Value: lastName }, { Value: email },
    { Value: university }, { Value: degree }, { Value: skills }
  ] }
}) {
  firstName  @title: 'First name';
  lastName   @title: 'Last name';
  email      @title: 'Email';
  university @title: 'University';
  degree     @title: 'Degree';
  skills     @title: 'Skills';
};

annotate service.Programs with @(UI: {
  HeaderInfo: {
    TypeName: 'Program', TypeNamePlural: 'Programs',
    Title: { Value: title }, Description: { Value: category }
  },
  SelectionFields: [category, active, startDate],
  LineItem: [
    { Value: title }, { Value: category }, { Value: startDate },
    { Value: capacity }, { Value: active }, { Value: requiredSkills }
  ],
  Facets: [
    { $Type: 'UI.ReferenceFacet', Label: 'Program details', Target: '@UI.FieldGroup#Details' },
    { $Type: 'UI.ReferenceFacet', Label: 'Enrollments', Target: 'enrollments/@UI.LineItem' }
  ],
  FieldGroup #Details: { Data: [
    { Value: title }, { Value: category }, { Value: description }, { Value: requiredSkills },
    { Value: startDate }, { Value: capacity }, { Value: active }
  ] }
}) {
  title          @title: 'Program';
  category       @title: 'Category';
  description    @title: 'Description' @UI.MultiLineText;
  requiredSkills @title: 'Required skills';
  startDate      @title: 'Start date';
  capacity       @title: 'Capacity';
  active         @title: 'Active';
};

annotate service.Enrollments with @(UI: {
  HeaderInfo: {
    TypeName: 'Enrollment', TypeNamePlural: 'Enrollments',
    Title: { Value: program.title }, Description: { Value: student.email }
  },
  SelectionFields: [status, enrolledAt],
  LineItem: [
    { Value: student.firstName }, { Value: student.lastName },
    { Value: program.title }, { Value: status }, { Value: enrolledAt }
  ],
  Facets: [
    { $Type: 'UI.ReferenceFacet', Label: 'Enrollment details', Target: '@UI.FieldGroup#Details' }
  ],
  FieldGroup #Details: { Data: [
    { Value: student.firstName }, { Value: student.lastName }, { Value: student.email },
    { Value: program.title }, { Value: program.startDate }, { Value: status }, { Value: enrolledAt }
  ] }
}) {
  status     @title: 'Status';
  enrolledAt @title: 'Enrolled on';
};
