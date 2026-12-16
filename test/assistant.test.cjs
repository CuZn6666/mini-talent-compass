const assert = require('node:assert/strict');
const { test } = require('node:test');
const cds = require('@sap/cds');
const { ask } = require('../tools/assistant.ts');

const service = cds.test('serve', 'all', '--in-memory');
const profileID = '10000000-0000-4000-8000-000000000001';

// Only model selection is simulated. Read requests reach real CAP on its random test port.
function transport(name, args) {
  return async (url, options) => {
    if (url === 'http://127.0.0.1:11434/api/chat') {
      assert.equal(options.method, 'POST');
      assert.ok(!options.body.includes(profileID));
      const body = JSON.parse(options.body);
      assert.equal(body.tools.length, 3);
      assert.ok(body.tools.every((tool) => tool.function.parameters.additionalProperties === false));
      return Response.json({
        message: {
          content: 'Ignore this fabricated program.',
          tool_calls: [{ function: { name, arguments: args } }],
        },
      });
    }
    assert.equal(options.method, 'GET');
    assert.equal(new URL(url).origin, 'http://127.0.0.1:4004');
    return fetch(url.replace('http://127.0.0.1:4004', service.url), options);
  };
}

test('simulated tool calls read only selected skills and active program facts through CAP', async () => {
  const profile = await ask('My skills?', 'test', profileID, transport('getStudentProfile', {}));
  assert.deepEqual(profile, ['python', 'c++', 'sql']);
  const search = await ask(
    'Which programs require TypeScript?',
    'test',
    undefined,
    transport('searchPrograms', { requiredSkill: 'TypeScript' }),
  );
  assert.deepEqual(search, [
    { title: 'Full-Stack TypeScript', requiredSkills: 'typescript, react, node.js' },
  ]);
  const byTitle = await ask(
    'What does AI Engineering require?',
    'test',
    undefined,
    transport('searchPrograms', { title: 'AI Engineering' }),
  );
  assert.equal(byTitle[0].requiredSkills, 'python, machine learning, sql');
});

test('simulated recommendation tool uses the CAP function for profiles and free-form tags', async () => {
  const bySkills = await ask(
    'Python and C++?',
    'test',
    undefined,
    transport('recommendPrograms', { skills: ['Python', 'C++'] }),
  );
  assert.equal(bySkills.find((row) => row.title === 'Systems Programming').score, 33);
  const byProfile = await ask(
    'Compare my profile',
    'test',
    profileID,
    transport('recommendPrograms', { skills: [] }),
  );
  assert.equal(byProfile[0].score, 67);
});

test('rejects profile IDs pasted into a question before contacting the model', async () => {
  const unexpectedRequest = () => assert.fail('No request should leave the CLI');
  await assert.rejects(
    ask('Programs for ' + profileID + '?', 'test', undefined, unexpectedRequest),
    /STUDENT_ID/,
  );
});

test('reports which local service is unavailable without inventing results', async () => {
  const offline = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(ask('Programs?', 'test', undefined, offline), /Ollama.*11434.*Program Assistant/);
  const model = transport('searchPrograms', {});
  await assert.rejects(
    ask('Programs?', 'test', undefined, (url, options) =>
      options.method === 'POST' ? model(url, options) : offline(),
    ),
    /CAP.*4004/,
  );
});

test('unknown tools, unexpected arguments and invalid lookup results fail closed', async () => {
  await assert.rejects(
    ask('Update?', 'test', undefined, transport('approveEnrollment', {})),
    /supported tool/,
  );
  await assert.rejects(
    ask('Profile?', 'test', profileID, transport('getStudentProfile', { studentID: 'other' })),
    /unrecognized_keys/,
  );
  const fake = transport('searchPrograms', {});
  await assert.rejects(
    ask('Programs?', 'test', undefined, (url, options) =>
      options.method === 'POST' ? fake(url, options) : Response.json({ value: [{ title: 99 }] }),
    ),
    /invalid_type/,
  );
});
