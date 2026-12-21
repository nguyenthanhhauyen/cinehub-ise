import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { accounts } from './presentation-identities.mjs';

const execute = promisify(execFile);
const database = process.env.TEST_DATABASE_URL;
const schema = `test_scrum193_${randomUUID().replaceAll('-', '')}`;
let bootstrap, pool, scoped;
const password = `Qa1!${randomUUID()}`;
before(async () => {
  if (!database) return;
  bootstrap = new pg.Pool({ connectionString: database });
  await bootstrap.query('CREATE EXTENSION IF NOT EXISTS btree_gist');
  await bootstrap.query(`CREATE SCHEMA "${schema}"`);
  const url = new URL(database);
  url.searchParams.set('options', `-c search_path=${schema},public`);
  scoped = url.href;
  pool = new pg.Pool({ connectionString: scoped });
  await pool.query(
    await readFile(new URL('../../db/migrations/schema.sql', import.meta.url), 'utf8'),
  );
});
after(async () => {
  await pool?.end();
  if (bootstrap) {
    assert.match(schema, /^test_scrum193_[a-f0-9]+$/);
    await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
    await bootstrap.end();
  }
});
const run = (file, args = []) =>
  execute(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...args], {
    timeout: 60000,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: scoped,
      CINEHUB_ALLOW_DEMO_SEED: '1',
      CINEHUB_DEMO_PASSWORD: password,
      CINEHUB_DEMO_CUSTOMER_PASSWORD: password,
      CINEHUB_DEMO_ADMIN_PASSWORD: password,
      CINEHUB_DEMO_DISTRIBUTOR_PASSWORD: password,
    },
  });
const inventory = async () =>
  (
    await pool.query(`SELECT u.id::text,u.email,u.full_name,u.role,u.status,u.phone,u.password_hash,
  dp.approval_status,dp.rejection_reason,dp.tax_code FROM users u LEFT JOIN distributor_profiles dp ON dp.user_id=u.id ORDER BY u.id`)
  ).rows;

test(
  'SCRUM-193: migrate historical fixtures, preserve invariants, rerun safely and reject collisions',
  { skip: !database },
  async (t) => {
    let original, current;
    await t.test('legacy fixtures remain reproducible explicitly', async () => {
      await run('./demo.mjs', ['--build-2', '--legacy-identities']);
      original = await inventory();
      assert.equal(original.length, 17);
      assert.equal(original.filter((u) => u.email.endsWith('@scrum84.example.test')).length, 12);
    });
    await t.test('dry-run rolls back all identity writes', async () => {
      const result = await run('./presentation-accounts.mjs');
      assert.equal(JSON.parse(result.stdout).applied, false);
      assert.deepEqual(await inventory(), original);
    });
    await t.test(
      'normal build-2 run upgrades in place to 16/8/4 and preserves all original identity/security/workflow fields',
      async () => {
        await run('./demo.mjs', ['--build-2']);
        current = await inventory();
        assert.equal(current.length, 28);
        assert.deepEqual(
          ['CUSTOMER', 'DISTRIBUTOR', 'ADMIN'].map(
            (role) => current.filter((u) => u.role === role).length,
          ),
          [16, 8, 4],
        );
        for (const account of accounts) {
          const user = current.find((u) => u.email === account.email);
          assert.ok(user);
          assert.equal(user.full_name, account.name);
          assert.equal(user.approval_status || null, account.approvalStatus);
          const old = original.find((u) => u.email === account.legacyEmail);
          if (old)
            for (const key of [
              'id',
              'role',
              'status',
              'phone',
              'password_hash',
              'approval_status',
              'rejection_reason',
              'tax_code',
            ])
              assert.equal(user[key], old[key], `${account.key}: ${key}`);
        }
        assert.ok(!current.some((u) => accounts.some((a) => a.legacyEmail === u.email)));
      },
    );
    await t.test(
      'second full seed does not duplicate accounts or reset preserved fields',
      async () => {
        await run('./demo.mjs', ['--build-2']);
        assert.deepEqual(await inventory(), current);
        await pool.query(await readFile(new URL('./verify-build2.sql', import.meta.url), 'utf8'));
      },
    );
    await t.test('legacy mode cannot recreate old logins on current database', async () => {
      await assert.rejects(
        run('./demo.mjs', ['--build-2', '--legacy-identities']),
        /Legacy mode refuses/,
      );
      assert.deepEqual(await inventory(), current);
    });
    await t.test('old/new collision aborts without merging users', async () => {
      const a = accounts[0];
      await pool.query(
        'INSERT INTO users(role,full_name,email,password_hash) SELECT role,full_name,$1,password_hash FROM users WHERE email=$2',
        [a.legacyEmail, a.email],
      );
      const before = await inventory();
      await assert.rejects(
        run('./presentation-accounts.mjs', ['--apply']),
        /Both old and new identities exist/,
      );
      assert.deepEqual(await inventory(), before);
      await pool.query('DELETE FROM users WHERE email=$1', [a.legacyEmail]);
    });
  },
);

test(
  'SCRUM-193: fresh canonical seed creates correct 28-account inventory',
  { skip: !database },
  async () => {
    // Full SQL fixture data must also be fresh: create another disposable schema.
    const freshSchema = `${schema}_fresh`;
    await bootstrap.query(`CREATE SCHEMA "${freshSchema}"`);
    const saved = scoped;
    const url = new URL(database);
    url.searchParams.set('options', `-c search_path=${freshSchema},public`);
    scoped = url.href;
    const fresh = new pg.Pool({ connectionString: scoped });
    try {
      await fresh.query(
        await readFile(new URL('../../db/migrations/schema.sql', import.meta.url), 'utf8'),
      );
      await run('./demo.mjs', ['--build-2']);
      const users = (await fresh.query('SELECT email,full_name,role FROM users')).rows;
      assert.equal(users.length, 28);
      for (const a of accounts)
        assert.ok(
          users.some((u) => u.email === a.email && u.full_name === a.name && u.role === a.role),
        );
      await fresh.query(await readFile(new URL('./verify-build2.sql', import.meta.url), 'utf8'));
    } finally {
      scoped = saved;
      await fresh.end();
      await bootstrap.query(`DROP SCHEMA "${freshSchema}" CASCADE`);
    }
  },
);
