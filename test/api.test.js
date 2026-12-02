import assert from 'node:assert/strict';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';

const connectionString = process.env.TEST_DATABASE_URL;

test('accounts, store ownership, and rating updates work across roles', { skip: !connectionString }, async (t) => {
  const [{ default: pg }, { createApp }, { migrate }, { insertUser }] = await Promise.all([
    import('pg'), import('../server/app.js'), import('../scripts/migrations.js'), import('../server/users.js'),
  ]);
  const schema = 'ratings_test_' + randomBytes(8).toString('hex');
  const control = new pg.Pool({ connectionString });
  const db = new pg.Pool({ connectionString, options: '-c search_path=' + schema });
  let server;

  t.after(async () => {
    try {
      if (server?.listening) await new Promise((resolve) => server.close(resolve));
      await db.end();
      await control.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    } finally {
      await control.end();
    }
  });

  await control.query('CREATE SCHEMA ' + schema);
  await migrate(db);
  assert.deepEqual(await migrate(db), []);

  const password = 'T!' + randomInt(10 ** 9, 10 ** 10);
  const address = '120 Market Street';
  const adminEmail = 'admin@example.test';
  const ownerEmail = 'owner@example.test';
  const userEmail = 'reviewer@example.test';
  await insertUser(db, { name: 'System Administrator Account', email: adminEmail, password, address, role: 'admin' });

  server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';

  function browser() {
    let cookie;
    return {
      async call(path, { method = 'GET', data, status = 200 } = {}) {
        const response = await fetch(base + path, {
          method,
          headers: {
            ...(cookie && { Cookie: cookie }),
            ...(method !== 'GET' && { 'Content-Type': 'application/json' }),
          },
          ...(method !== 'GET' && { body: JSON.stringify(data ?? {}) }),
        });
        const body = response.status === 204 ? null : await response.json();
        assert.equal(response.status, status, JSON.stringify(body));
        const session = response.headers.get('Set-Cookie');
        if (session) cookie = session.split(';')[0];
        return body;
      },
    };
  }

  const signIn = (client, email, input = password, status = 200) =>
    client.call('/auth/login', { method: 'POST', data: { email, password: input }, status });

  const admin = browser();
  const owner = browser();
  const reviewer = browser();
  const secondBrowser = browser();
  await reviewer.call('/auth/me', { status: 401 });
  assert.equal((await signIn(admin, adminEmail)).user.role, 'admin');

  const ownerAccount = await admin.call('/admin/users', {
    method: 'POST', status: 201, data: { name: 'First Store Owner Account', email: ownerEmail, address, password, role: 'owner' },
  });
  const newOwner = browser();
  const newOwnerDetails = { name: 'Second Store Owner Account', email: 'other@example.test', address, password };
  await newOwner.call('/auth/register', {
    method: 'POST', status: 400, data: { ...newOwnerDetails, accountType: 'admin' },
  });
  const { user: registeredOwner } = await newOwner.call('/auth/register', {
    method: 'POST', status: 201, data: { ...newOwnerDetails, accountType: 'owner' },
  });
  assert.equal(registeredOwner.role, 'owner');
  assert.deepEqual(await newOwner.call('/owner/store'), { store: null });
  await newOwner.call('/admin/stats', { status: 403 });
  const store = await admin.call('/admin/stores', {
    method: 'POST', status: 201, data: { name: 'An Example Market and Cafe', email: 'store@example.test', address, ownerId: ownerAccount.id },
  });
  const otherStore = await admin.call('/admin/stores', {
    method: 'POST', status: 201, data: { name: 'West End Fresh Food Market', email: 'west@example.test', address },
  });

  const registered = await reviewer.call('/auth/register', {
    method: 'POST', status: 201, data: { name: 'Store Ratings Test Customer', email: userEmail, address, password, role: 'admin' },
  });
  assert.equal(registered.user.role, 'user');
  await reviewer.call('/admin/stats', { status: 403 });
  await owner.call('/owner/store', { status: 401 });
  await signIn(owner, ownerEmail);
  await owner.call('/stores', { status: 403 });
  const matches = await reviewer.call('/stores?name=example&address=market');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, store.id);
  const sorted = await reviewer.call('/stores?sort=name&direction=desc');
  assert.equal(sorted[0].id, otherStore.id);

  const item = '/stores/' + store.id + '/rating';
  await reviewer.call(item, { method: 'PUT', data: { score: 6 }, status: 400 });
  await reviewer.call(item, { method: 'PUT', data: { score: 5 } });
  await reviewer.call(item, { method: 'PUT', data: { score: 3 } });
  await reviewer.call('/stores/' + otherStore.id + '/rating', { method: 'PUT', data: { score: 1 } });

  const [updated] = await reviewer.call('/stores?name=example');
  assert.equal(updated.rating, 3);
  assert.equal(updated.myRating, 3);
  assert.equal(updated.ratingCount, 1);
  const { store: owned } = await owner.call('/owner/store');
  assert.equal(owned.id, store.id);
  assert.equal(owned.rating, 3);
  const reviewers = await owner.call('/owner/ratings?sort=rating&direction=desc');
  assert.equal(reviewers.length, 1);
  assert.equal(reviewers[0].email, userEmail);
  assert.equal(reviewers[0].rating, 3);
  assert.deepEqual(await admin.call('/admin/stats'), { users: 4, stores: 2, ratings: 2 });
  assert.equal((await admin.call('/admin/users/' + ownerAccount.id)).rating, 3);
  assert.equal((await admin.call('/admin/users?role=owner&email=other')).length, 1);
  assert.equal((await admin.call('/admin/stores?role=unassigned')).length, 1);
  await admin.call('/admin/stores/' + otherStore.id + '/owner', {
    method: 'PUT', status: 204, data: { ownerId: registeredOwner.id },
  });
  assert.equal((await newOwner.call('/owner/store')).store.rating, 1);
  assert.equal((await newOwner.call('/owner/ratings')).length, 1);

  await signIn(secondBrowser, userEmail);
  const newPassword = 'N!' + randomInt(10 ** 9, 10 ** 10);
  await reviewer.call('/auth/password', { method: 'PUT', data: { currentPassword: password, newPassword }, status: 204 });
  assert.equal((await reviewer.call('/auth/me')).user.email, userEmail);
  await secondBrowser.call('/auth/me', { status: 401 });
  await reviewer.call('/auth/logout', { method: 'POST', status: 204 });
  await reviewer.call('/auth/me', { status: 401 });
  await signIn(reviewer, userEmail, password, 401);
  await signIn(reviewer, userEmail, newPassword);
});
