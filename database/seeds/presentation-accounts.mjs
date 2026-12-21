// Upgrade a fully seeded demo DB in place. Dry-run by default.
import { writeFile } from 'node:fs/promises';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import { applyIdentities } from './presentation-identities.mjs';

if (
  process.env.NODE_ENV === 'production' ||
  process.env.CINEHUB_ALLOW_DEMO_SEED !== '1' ||
  !process.env.DATABASE_URL
)
  throw new Error('Requires non-production DATABASE_URL and CINEHUB_ALLOW_DEMO_SEED=1');
const apply = process.argv.includes('--apply');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(84,67)');
  const accounts = await applyIdentities(client);
  await client.query(apply ? 'COMMIT' : 'ROLLBACK');
  const report = process.argv.find((a) => a.startsWith('--report='));
  if (report)
    await writeFile(
      report.slice('--report='.length),
      JSON.stringify({ applied: apply, accounts }, null, 2),
    );
  console.log(JSON.stringify({ applied: apply, accounts: accounts.length }));
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('Identity update failed:', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
