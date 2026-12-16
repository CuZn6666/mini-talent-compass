import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = '4028';
const url = 'http://127.0.0.1:' + port;
const server = spawn('cds-serve', ['--in-memory', '--port', port], { cwd: 'gen/srv', stdio: 'inherit' });
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error('Compiled service exited during startup.');
    if (
      await fetch(url + '/health')
        .then((res) => res.ok)
        .catch(() => false)
    )
      break;
    await delay(250);
  }
  const html = await (await fetch(url)).text();
  assert.match(html, /<title>Mini Talent Compass<\/title>/);
  const api = url + '/odata/v4/talent/';
  assert.equal(await (await fetch(api + 'Students/$count')).text(), '24');
  const results = await (
    await fetch(api + "recommendPrograms(studentID=null,skills='python,sql')")
  ).json();
  assert.equal(results.value[0].score, 67);
  console.log('Compiled UI, service, seed data and recommendation handler verified.');
} finally {
  server.kill();
}
