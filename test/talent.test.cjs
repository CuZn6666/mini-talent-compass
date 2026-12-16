const assert = require('node:assert/strict');
const { beforeEach, test } = require('node:test');
const cds = require('@sap/cds');

const service = cds.test('serve', 'all', '--in-memory');
const { GET, POST, PATCH, PUT, DELETE } = service;
service.defaults.validateStatus = () => true;
const root = '/odata/v4/talent';

beforeEach(async () => {
  // Never run the reset hook against the developer's persistent database.
  const { database, url } = cds.db.options.credentials;
  assert.equal(database ?? url, ':memory:');
  await service.data.reset();
});

const student = (n) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const program = (n) => '20000000-0000-4000-8000-' + String(n).padStart(12, '0');
const pending = '30000000-0000-4000-8000-000000000018';
const newStudent = { firstName: 'Alex', lastName: 'Reed', email: 'alex.reed@example.com' };
const newProgram = { title: 'Databases', category: 'Engineering', capacity: 1 };
const enroll = (studentID, programID) => POST(root + '/enrollStudent', { studentID, programID });
const approve = (enrollmentID) => POST(root + '/approveEnrollment', { enrollmentID });
const reject = (enrollmentID) => POST(root + '/rejectEnrollment', { enrollmentID });
const complete = (enrollmentID) => POST(root + '/completeEnrollment', { enrollmentID });

async function expectStatus(request, expected) {
  const { status, data } = await request;
  assert.equal(status, expected, JSON.stringify(data));
  if (status >= 400) assert.ok(data.error.message.trim(), 'Expected an OData error message');
  return data;
}

async function changeset(operations) {
  const requests = operations.map((operation, index) => ({
    id: String(index + 1),
    atomicityGroup: 'changes',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    ...operation,
  }));
  const { responses } = await expectStatus(POST(root + '/$batch', { requests }), 200);
  return responses;
}

test('limits the unauthenticated service to loopback', () => {
  assert.equal(service.server.address().address, '127.0.0.1');
});

test('reads students with selection, ordering, pagination and total count', async () => {
  const result = await expectStatus(
    GET(root + '/Students?$select=firstName&$orderby=ID&$skip=1&$top=2&$count=true'),
    200,
  );
  assert.equal(result['@odata.count'], 24);
  assert.deepEqual(
    result.value.map((row) => row.firstName),
    ['Noah', 'Amina'],
  );
  assert.ok(!('email' in result.value[0]));
});

test('lists only active programs when filtered', async () => {
  const { value } = await expectStatus(GET(root + '/Programs?$filter=active eq true'), 200);
  assert.equal(value.length, 5);
  assert.ok(value.every((row) => row.active));
});

test('expands both associations on an enrollment', async () => {
  const row = await expectStatus(
    GET(root + '/Enrollments(' + pending + ')?$expand=student,program'),
    200,
  );
  assert.equal(row.student.ID, row.student_ID);
  assert.equal(row.program.ID, row.program_ID);
  assert.equal(row.student.firstName, 'Nina');
  assert.equal(row.program.title, 'AI Engineering');
});

test('creates a student with generated ID, managed timestamps and normalized skills', async () => {
  const row = await expectStatus(
    POST(root + '/Students', { ...newStudent, skills: ' Python, C++, python, ' }),
    201,
  );
  assert.ok(row.ID && row.createdAt && row.modifiedAt);
  assert.equal(row.skills, 'python, c++');
  assert.equal(
    (await expectStatus(GET(root + '/Students(' + row.ID + ')'), 200)).email,
    newStudent.email,
  );
});

test('updates and deletes an unreferenced student', async () => {
  const path = root + '/Students(' + student(24) + ')';
  await expectStatus(PATCH(path, { degree: 'MSc Informatics' }), 200);
  assert.equal((await expectStatus(GET(path), 200)).degree, 'MSc Informatics');
  await expectStatus(DELETE(path), 204);
  await expectStatus(GET(path), 404);
});

test('rejects invalid emails and missing or blank mandatory fields on create and update', async () => {
  for (const email of [
    'not-an-email',
    'a,b@example.com',
    'a<z>@example.com',
    'a..b@example.com',
    'a@-bad.example.com',
  ]) {
    await expectStatus(POST(root + '/Students', { ...newStudent, email }), 400);
  }
  await expectStatus(POST(root + '/Students', { firstName: 'Alex', lastName: 'Reed' }), 400);
  await expectStatus(POST(root + '/Students', { ...newStudent, lastName: '   ' }), 400);
  const path = root + '/Students(' + student(24) + ')';
  await expectStatus(PATCH(path, { email: 'invalid@' }), 400);
  await expectStatus(PATCH(path, { firstName: '' }), 400);
  assert.equal((await expectStatus(GET(path), 200)).email, 'maya.silva@example.com');
});

test('rejects malformed UUIDs on direct writes and enrollment actions', async () => {
  const ID = 'not-a-uuid';
  await expectStatus(POST(root + '/Students', { ...newStudent, ID }), 400);
  await expectStatus(POST(root + '/Programs', { ...newProgram, ID }), 400);
  await expectStatus(enroll(ID, program(1)), 400);
  await expectStatus(enroll(student(24), ID), 400);
  await expectStatus(approve(ID), 400);
  await expectStatus(recommend(ID, null), 400);
});

test('enforces CDS lengths after normalizing skill lists', async () => {
  const tags = Array.from({ length: 220 }, (_, i) => 'z' + i).join(',');
  const path = root + '/Students(' + student(24) + ')';
  const original = (await expectStatus(GET(path), 200)).skills;
  await expectStatus(PATCH(path, { skills: tags }), 400);
  await expectStatus(POST(root + '/Programs', { ...newProgram, requiredSkills: tags }), 400);
  assert.equal((await expectStatus(GET(path), 200)).skills, original);
});

test('rejects duplicate emails regardless of case, including on update', async () => {
  const email = 'CLARA.VOSS@example.com';
  await expectStatus(POST(root + '/Students', { ...newStudent, email }), 409);
  await expectStatus(PATCH(root + '/Students(' + student(24) + ')', { email }), 409);
});

test('rejects nonpositive capacity and reductions below approved occupancy', async () => {
  await expectStatus(POST(root + '/Programs', { ...newProgram, capacity: 0 }), 400);
  const path = root + '/Programs(' + program(1) + ')';
  await expectStatus(PATCH(path, { capacity: -1 }), 400);
  await expectStatus(PATCH(path, { capacity: 1 }), 409);
  assert.equal((await expectStatus(GET(path), 200)).capacity, 8);
});

test('protects students and programs referenced by enrollment history', async () => {
  await expectStatus(DELETE(root + '/Students(' + student(13) + ')'), 409);
  await expectStatus(DELETE(root + '/Programs(' + program(6) + ')'), 409);
});

test('creates a pending enrollment with a timestamp and prevents repeat enrollment', async () => {
  const row = await expectStatus(enroll(student(24), program(1)), 200);
  assert.ok(row.ID && row.enrolledAt);
  assert.equal(row.status, 'PENDING');
  assert.equal(row.student_ID, student(24));
  assert.equal(row.program_ID, program(1));
  await expectStatus(enroll(student(24), program(1)), 409);
});

test('rejects missing references and inactive programs', async () => {
  await expectStatus(enroll(student(99), program(1)), 404);
  await expectStatus(enroll(student(24), program(99)), 404);
  await expectStatus(enroll(student(24), program(6)), 409);
  await expectStatus(approve('30000000-0000-4000-8000-000000000099'), 404);
});

test('prevents generic writes from bypassing enrollment actions', async () => {
  const path = root + '/Enrollments(' + pending + ')';
  const data = { student_ID: student(24), program_ID: program(1), status: 'APPROVED' };
  await expectStatus(POST(root + '/Enrollments', data), 405);
  await expectStatus(PATCH(path, { status: 'APPROVED' }), 405);
  await expectStatus(PUT(path, data), 405);
  await expectStatus(DELETE(path), 405);
  assert.equal((await expectStatus(GET(path), 200)).status, 'PENDING');
});

test('rejects nested enrollment writes and writes through navigation properties', async () => {
  const path = root + '/Students(' + student(24) + ')';
  const data = { student_ID: student(24), program_ID: program(1), status: 'APPROVED' };
  await expectStatus(POST(path + '/enrollments', data), 405);
  await expectStatus(PATCH(path, { enrollments: [data] }), 405);
  await expectStatus(POST(root + '/Students', { ...newStudent, enrollments: [data] }), 405);
  await expectStatus(PATCH(root + '/Enrollments(' + pending + ')/program', { capacity: 1 }), 405);
  assert.equal(await expectStatus(GET(root + '/Enrollments/$count'), 200), 18);
});

test('rechecks program availability if it changes between application and approval', async () => {
  await expectStatus(PATCH(root + '/Programs(' + program(1) + ')', { active: false }), 200);
  await expectStatus(approve(pending), 409);
  assert.equal((await expectStatus(GET(root + '/Enrollments(' + pending + ')'), 200)).status, 'PENDING');
});

test('approves and completes a request, rejecting skipped or repeated transitions', async () => {
  await expectStatus(complete(pending), 409);
  assert.equal((await expectStatus(approve(pending), 200)).status, 'APPROVED');
  await expectStatus(approve(pending), 409);
  await expectStatus(reject(pending), 409);
  assert.equal((await expectStatus(complete(pending), 200)).status, 'COMPLETED');
  await expectStatus(approve(pending), 409);
});

test('rejection is terminal and does not permit a duplicate application', async () => {
  assert.equal((await expectStatus(reject(pending), 200)).status, 'REJECTED');
  await expectStatus(approve(pending), 409);
  await expectStatus(complete(pending), 409);
  await expectStatus(enroll(student(11), program(1)), 409);
});

test('capacity blocks approval until an approved student completes the program', async () => {
  const { ID } = await expectStatus(POST(root + '/Programs', newProgram), 201);
  const first = await expectStatus(enroll(student(23), ID), 200);
  const second = await expectStatus(enroll(student(24), ID), 200);
  await expectStatus(approve(first.ID), 200);
  await expectStatus(approve(second.ID), 409);
  const waiting = await expectStatus(GET(root + '/Enrollments(' + second.ID + ')'), 200);
  assert.equal(waiting.status, 'PENDING');
  await expectStatus(complete(first.ID), 200);
  await expectStatus(approve(second.ID), 200);
});

test('concurrent duplicate requests produce one enrollment in this CAP instance', async () => {
  const submit = () => enroll(student(24), program(1));
  const results = await Promise.all([submit(), submit()]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  const rows = await expectStatus(GET(root + '/Enrollments?$filter=student_ID eq ' + student(24)), 200);
  assert.equal(rows.value.length, 1);
});

test('concurrent approval requests compete for one seat in this CAP instance', async () => {
  const { ID } = await expectStatus(POST(root + '/Programs', newProgram), 201);
  const first = await expectStatus(enroll(student(23), ID), 200);
  const second = await expectStatus(enroll(student(24), ID), 200);
  const results = await Promise.all([approve(first.ID), approve(second.ID)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  const rows = await expectStatus(GET(root + '/Enrollments?$filter=program_ID eq ' + ID), 200);
  assert.deepEqual(rows.value.map((row) => row.status).sort(), ['APPROVED', 'PENDING']);
});

test('a duplicate enrollment in one changeset returns a conflict and rolls back both writes', async () => {
  const request = { url: 'enrollStudent', body: { studentID: student(24), programID: program(1) } };
  const responses = await changeset([request, request]);
  const conflict = responses.find((response) => response.status === 409);
  assert.ok(conflict);
  assert.doesNotMatch(conflict.body.error.message, /sqlite|talent_Enrollments/i);
  assert.equal(await expectStatus(GET(root + '/Enrollments/$count'), 200), 18);
});

test('a changeset cannot delete a student and create an orphan enrollment', async () => {
  const studentID = student(24);
  const path = 'Students(' + studentID + ')';
  const responses = await changeset([
    { method: 'DELETE', url: path },
    { url: 'enrollStudent', body: { studentID, programID: program(1) } },
  ]);
  assert.ok(responses.some(({ status }) => status === 409 || status === 404));
  assert.ok(responses.every(({ status }) => status < 500));
  await expectStatus(GET(root + '/' + path), 200);
  assert.equal(await expectStatus(GET(root + '/Enrollments/$count'), 200), 18);
});

test('an atomic changeset cannot approve two requests for the last seat', async () => {
  const { ID } = await expectStatus(POST(root + '/Programs', newProgram), 201);
  const first = await expectStatus(enroll(student(23), ID), 200);
  const second = await expectStatus(enroll(student(24), ID), 200);
  const approvals = [first, second].map(({ ID }) => ({
    url: 'approveEnrollment',
    body: { enrollmentID: ID },
  }));
  const path = root + '/Enrollments?$filter=program_ID eq ' + ID;
  const statuses = async () => (await expectStatus(GET(path), 200)).value.map((row) => row.status);

  const failed = await changeset(approvals);
  assert.ok(failed.some((response) => response.status === 409));
  assert.deepEqual(await statuses(), ['PENDING', 'PENDING']);

  await expectStatus(PATCH(root + '/Programs(' + ID + ')', { capacity: 2 }), 200);
  const accepted = await changeset(approvals);
  assert.deepEqual(
    accepted.map((response) => response.status),
    [200, 200],
  );
  assert.deepEqual(await statuses(), ['APPROVED', 'APPROVED']);
});

function recommend(studentID, skills) {
  // Escape OData string literals before URL encoding, so tags such as C++ survive transport.
  const literal =
    skills === null ? 'null' : "'" + encodeURIComponent(skills.replaceAll("'", "''")) + "'";
  return GET(root + '/recommendPrograms(studentID=' + studentID + ',skills=' + literal + ')');
}

test('recommends active programs by rounded coverage, ordering ties by title', async () => {
  const { value } = await expectStatus(recommend(student(1), null), 200);
  assert.deepEqual(
    value.map((row) => [row.programID, row.title, row.score]),
    [
      [program(1), 'AI Engineering', 67],
      [program(4), 'Data Analytics', 67],
      [program(5), 'Systems Programming', 33],
      [program(2), 'Cloud Foundations', 0],
      [program(3), 'Full-Stack TypeScript', 0],
    ],
  );
  assert.deepEqual(value[0].matchedSkills, ['python', 'sql']);
  assert.deepEqual(value[0].missingSkills, ['machine learning']);
  assert.ok(value.every((row) => row.explanation.trim()));
});

test('normalizes repeated mixed-case tags and preserves reserved characters', async () => {
  const input = " PYTHON , Python, C++, c++, C#, R&D, people's skills, ,";
  const { value } = await expectStatus(recommend(null, input), 200);
  const systems = value.find((row) => row.programID === program(5));
  assert.equal(systems.score, 33);
  assert.deepEqual(systems.matchedSkills, ['c++']);
  assert.deepEqual(systems.missingSkills, ['algorithms', 'git']);
  assert.deepEqual(value.find((row) => row.programID === program(1)).matchedSkills, ['python']);
});

test('an empty skill list covers only programs with no prerequisites', async () => {
  const starter = await expectStatus(POST(root + '/Programs', newProgram), 201);
  const { value } = await expectStatus(recommend(null, ''), 200);
  assert.equal(value.length, 6);
  assert.equal(value[0].programID, starter.ID);
  assert.equal(value[0].score, 100);
  assert.deepEqual(value[0].missingSkills, []);
  assert.ok(value.every((row) => row.matchedSkills.length === 0));
  assert.ok(value.slice(1).every((row) => row.score === 0 && row.missingSkills.length === 3));
});

test('rejects ambiguous recommendation input and unknown student profiles', async () => {
  await expectStatus(recommend(student(1), 'python'), 400);
  await expectStatus(recommend(student(99), null), 404);
});

test('publishes the V4 metadata and development Fiori entry points for all projections', async () => {
  const metadata = await expectStatus(GET(root + '/$metadata'), 200);
  assert.match(metadata, /edmx:Edmx Version="4.0"/);
  assert.match(metadata, /Function Name="recommendPrograms"/);
  assert.match(metadata, /Action Name="enrollStudent"/);
  assert.equal(metadata.match(/Term="UI.LineItem"/g)?.length, 3);
  const sandbox = await expectStatus(GET('/appconfig/fioriSandboxConfig.json'), 200);
  assert.equal(typeof sandbox, 'object');
  for (const entity of ['Students', 'Programs', 'Enrollments']) {
    const path = '/$fiori-preview/TalentService/' + entity;
    const html = await expectStatus(GET(path), 200);
    assert.ok(html.includes('Preview for TalentService.' + entity));
    const manifest = await expectStatus(GET(path + '/app/manifest.json'), 200);
    assert.equal(manifest['sap.app'].dataSources.mainService.uri, root + '/');
  }
});

test('allows generic program CRUD and normalizes requirements while enforcing mandatory fields', async () => {
  await expectStatus(POST(root + '/Programs', { ...newProgram, title: '   ' }), 400);
  const program = await expectStatus(
    POST(root + '/Programs', {
      ...newProgram,
      requiredSkills: ' SQL, sql, C++ ',
    }),
    201,
  );
  const path = root + '/Programs(' + program.ID + ')';
  assert.equal(program.requiredSkills, 'sql, c++');
  await expectStatus(PATCH(path, { category: null }), 400);
  await expectStatus(PATCH(path, { active: false, capacity: 2 }), 200);
  const updated = await expectStatus(GET(path), 200);
  assert.equal(updated.active, false);
  assert.equal(updated.capacity, 2);
  await expectStatus(DELETE(path), 204);
  await expectStatus(GET(path), 404);
});
