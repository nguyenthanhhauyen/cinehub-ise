import { URL } from 'node:url';
import { readFile } from 'node:fs/promises';

export const accounts = JSON.parse(
  await readFile(new URL('./presentation-accounts.json', import.meta.url), 'utf8'),
);
const counts = Object.fromEntries(
  ['CUSTOMER', 'DISTRIBUTOR', 'ADMIN'].map((role) => [
    role,
    accounts.filter((a) => a.role === role).length,
  ]),
);
if (
  accounts.length !== 28 ||
  counts.CUSTOMER !== 16 ||
  counts.DISTRIBUTOR !== 8 ||
  counts.ADMIN !== 4 ||
  new Set(accounts.map((a) => a.email)).size !== 28 ||
  accounts.some((a) => !a.name || !a.purpose || a.status !== 'ACTIVE')
)
  throw new Error('Invalid SCRUM-193 identity manifest');

/** Caller owns the transaction/advisory lock. No passwords or workflow states are changed. */
export async function applyIdentities(client, { existingOnly = false } = {}) {
  const result = await client.query(
    'SELECT id::text,email,role,full_name,phone,status,password_hash FROM users WHERE lower(email)=ANY($1::text[]) FOR UPDATE',
    [accounts.flatMap((a) => [a.email, a.legacyEmail].filter(Boolean))],
  );
  const byEmail = new Map(result.rows.map((u) => [u.email.toLowerCase(), u]));
  const templates = {};
  const plan = accounts.map((a) => {
    const source = a.legacyEmail && byEmail.get(a.legacyEmail);
    const target = byEmail.get(a.email);
    if (source && target)
      throw new Error(`Both old and new identities exist: ${a.key}; resolve manually`);
    if (target && target.full_name !== a.name)
      throw new Error(`Target email belongs to another identity: ${a.key}`);
    const user = source || target;
    if (user && user.role !== a.role) throw new Error(`Role mismatch: ${a.key}`);
    if (!existingOnly && a.legacyEmail && !user)
      throw new Error(`Missing build-2 fixture: ${a.key}`);
    if (user && !templates[a.role]) templates[a.role] = user;
    return { a, user };
  });
  if (!existingOnly && Object.keys(templates).length !== 3)
    throw new Error('Missing role password templates');
  const receipt = [];
  for (const { a, user } of plan) {
    if (!user && existingOnly) continue;
    let profile;
    if (a.role === 'DISTRIBUTOR') {
      profile = (
        await client.query(
          'SELECT company_name,representative_name,approval_status FROM distributor_profiles WHERE user_id=$1',
          [user?.id],
        )
      ).rows[0];
      if (!profile) throw new Error(`Missing distributor profile: ${a.key}`);
    }
    let id = user?.id;
    if (user) {
      await client.query('UPDATE users SET email=$1,full_name=$2 WHERE id=$3', [
        a.email,
        a.name,
        id,
      ]);
    } else {
      id = (
        await client.query(
          "INSERT INTO users(role,full_name,email,password_hash,status) VALUES($1,$2,$3,$4,'ACTIVE') RETURNING id::text",
          [a.role, a.name, a.email, templates[a.role].password_hash],
        )
      ).rows[0].id;
    }
    if (profile)
      await client.query(
        'UPDATE distributor_profiles SET company_name=$1,representative_name=$2 WHERE user_id=$3',
        [a.company, a.name, id],
      );
    if (user) {
      const after = (
        await client.query(
          'SELECT id::text,role,status,phone,password_hash FROM users WHERE id=$1',
          [id],
        )
      ).rows[0];
      for (const key of ['id', 'role', 'status', 'phone', 'password_hash']) {
        if (after[key] !== user[key]) throw new Error(`Invariant ${key} changed: ${a.key}`);
      }
    }
    receipt.push({
      key: a.key,
      id,
      email: a.email,
      name: a.name,
      role: a.role,
      status: user?.status || 'ACTIVE',
      approvalStatus: profile?.approval_status || null,
      company: a.company || null,
      purpose: a.purpose,
      action: !user ? 'created' : user.email === a.email ? 'retained' : 'updated',
    });
  }
  return receipt;
}
