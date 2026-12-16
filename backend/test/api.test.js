/**
 * API smoke test: seeds a real MongoDB (MONGO_URI), starts the server and
 * checks the main flows the live demo depends on.
 *
 *   MONGO_URI=mongodb://localhost:27017/placebook-test npm test
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORT = process.env.TEST_PORT || '5055';
const BASE = `http://127.0.0.1:${PORT}`;
// Fixed coordinates: tests never call the real geocoding service.
const env = { ...process.env, PORT, JWT_KEY: process.env.JWT_KEY || 'test-only-key', GEOCODER_FIXED_COORDS: '23.0225,72.5714' };
const cwd = path.join(__dirname, '..');
let server;

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('API did not become healthy');
}

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

before(async () => {
  assert.ok(process.env.MONGO_URI, 'Set MONGO_URI to a test database');
  execFileSync('node', ['seed.js'], { cwd, env, stdio: 'inherit' });
  server = spawn('node', ['app.js'], { cwd, env, stdio: 'inherit' });
  await waitForHealth();
});

after(() => server && server.kill());

let token;
let userId;

test('health check answers', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test('demo account logs in and gets a token', async () => {
  const res = await fetch(`${BASE}/api/users/login`, json({ email: 'demo@placebook.test', password: 'DemoPlace2026' }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.token, 'token returned');
  assert.ok(body.userId, 'userId returned');
  token = body.token;
  userId = body.userId;
});

test('wrong password is rejected', async () => {
  const res = await fetch(`${BASE}/api/users/login`, json({ email: 'demo@placebook.test', password: 'wrong-password' }));
  assert.equal(res.status, 403);
});

test('users list includes the demo account without passwords', async () => {
  const res = await fetch(`${BASE}/api/users`);
  assert.equal(res.status, 200);
  const { users } = await res.json();
  const demo = users.find((u) => u.email === 'demo@placebook.test');
  assert.ok(demo, 'demo user listed');
  assert.equal(demo.password, undefined, 'password not exposed');
});

test("demo user's places load, with images served", async () => {
  const res = await fetch(`${BASE}/api/places/user/${userId}`);
  assert.equal(res.status, 200);
  const { places } = await res.json();
  assert.equal(places.length, 3);
  for (const place of places) {
    assert.ok(place.title && place.address && place.location, 'place has title, address and location');
    const img = await fetch(`${BASE}/${place.image}`);
    assert.equal(img.status, 200, `image ${place.image} served`);
    assert.match(img.headers.get('content-type') || '', /^image\//);
  }
});

test('creating a place needs a login', async () => {
  const res = await fetch(`${BASE}/api/places`, json({ title: 'x', description: 'y', address: 'z' }));
  assert.equal(res.status, 403);
});

test('a bad token is rejected', async () => {
  const res = await fetch(`${BASE}/api/places/anything`, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer not-a-real-token' },
  });
  assert.equal(res.status, 403);
});

test('sign-up validates its input', async () => {
  const res = await fetch(`${BASE}/api/users/signup`, json({ name: '', email: 'not-an-email', password: '1' }));
  assert.equal(res.status, 422);
});

test('unknown routes return a JSON 404', async () => {
  const res = await fetch(`${BASE}/api/nope`);
  assert.equal(res.status, 404);
  assert.ok((await res.json()).message);
});

// Full write flow: sign up with an avatar, add, edit and delete a place.
const image = (file) =>
  new Blob([fs.readFileSync(path.join(cwd, 'seed', 'images', file))], {
    type: file.endsWith('.png') ? 'image/png' : 'image/jpeg',
  });

let newToken;
let placeId;

test('sign-up without an image is refused', async () => {
  const form = new FormData();
  form.append('name', 'No Picture');
  form.append('email', `nopic-${Date.now()}@placebook.test`);
  form.append('password', 'secret123');
  const res = await fetch(`${BASE}/api/users/signup`, { method: 'POST', body: form });
  assert.equal(res.status, 422);
});

test('a new user can sign up with an avatar', async () => {
  const form = new FormData();
  form.append('name', 'Test Traveller');
  form.append('email', `test-${Date.now()}@placebook.test`);
  form.append('password', 'secret123');
  form.append('image', image('demo-avatar.png'), 'avatar.png');
  const res = await fetch(`${BASE}/api/users/signup`, { method: 'POST', body: form });
  assert.equal(res.status, 201, await res.clone().text());
  newToken = (await res.json()).token;
  assert.ok(newToken);
});

test('a logged-in user can add a place', async () => {
  const form = new FormData();
  form.append('title', 'Sabarmati Ashram');
  form.append('description', 'Gandhi lived here from 1917 to 1930.');
  form.append('address', 'Ashram Road, Ahmedabad');
  form.append('image', image('rani-ki-vav.jpg'), 'ashram.jpg');
  const res = await fetch(`${BASE}/api/places`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${newToken}` },
    body: form,
  });
  assert.equal(res.status, 201, await res.clone().text());
  const { place } = await res.json();
  assert.deepEqual(place.location, { lat: 23.0225, lng: 72.5714 });
  placeId = place._id;
  const img = await fetch(`${BASE}/${place.image}`);
  assert.equal(img.status, 200);
});

test('the owner can edit the place', async () => {
  const res = await fetch(`${BASE}/api/places/${placeId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newToken}` },
    body: JSON.stringify({ title: 'Sabarmati Ashram (Gandhi Ashram)', description: 'Gandhi lived here from 1917 to 1930.' }),
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).place.title, 'Sabarmati Ashram (Gandhi Ashram)');
});

test("someone else can't edit or delete it", async () => {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const edit = await fetch(`${BASE}/api/places/${placeId}`, {
    method: 'PATCH', headers, body: JSON.stringify({ title: 'Mine now', description: 'Not really yours.' }),
  });
  assert.equal(edit.status, 401);
  const del = await fetch(`${BASE}/api/places/${placeId}`, { method: 'DELETE', headers });
  assert.equal(del.status, 401);
});

test('editing a place that does not exist is a 404', async () => {
  const res = await fetch(`${BASE}/api/places/000000000000000000000000`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newToken}` },
    body: JSON.stringify({ title: 'Nothing', description: 'Nothing here.' }),
  });
  assert.equal(res.status, 404);
});

test('the owner can delete the place', async () => {
  const res = await fetch(`${BASE}/api/places/${placeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${newToken}` },
  });
  assert.equal(res.status, 200);
  const gone = await fetch(`${BASE}/api/places/${placeId}`);
  assert.equal(gone.status, 404);
});
