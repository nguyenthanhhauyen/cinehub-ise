# Demo account handoff (SCRUM-193)

The current full seed creates **28 fictional accounts: 16 Customer, 8 Distributor,
4 Admin**. Do not send email to these addresses. The source of truth is
[`presentation-accounts.json`](../../database/seeds/presentation-accounts.json);
the [CSV](../../database/seeds/presentation-accounts.csv) and
[Word handoff](Danh_muc_tai_khoan_demo.docx) contain one row per account with name,
email, role, account status, distributor approval status and purpose. No password
belongs in these files, a PR or a Jira comment.

## Current login fixtures

| Scenario              | Login email                           | Account / approval status |
| --------------------- | ------------------------------------- | ------------------------- |
| Customer, primary     | `camgiang.tran2106@gmail.com`         | ACTIVE                    |
| Admin, primary        | `minhkhoa.nguyen@cinehub.vn`          | ACTIVE                    |
| Distributor, Dist-A   | `giabao.nguyen@anhsaofilm.vn`         | ACTIVE / ACTIVE           |
| Distributor, pending  | `minhquan.le@binhminhpictures.vn`     | ACTIVE / PENDING_APPROVAL |
| Distributor, rejected | `hoainam.tran@nganhacinema.vn`        | ACTIVE / REJECTED         |
| Distributor, Dist-B   | `khanhduy.pham@daiduongfilm.vn`       | ACTIVE / ACTIVE           |
| Distributor, no films | `thanhtam.vo@thienhaentertainment.vn` | ACTIVE / ACTIVE           |

Account status (`users.status`) and distributor approval
(`distributor_profiles.approval_status`) are separate. A pending/rejected
distributor still has an ACTIVE user account. The manifest describes fresh-seed
preconditions; a rerun preserves workflow changes already made by a tester.
New extra customers/admins have no seeded booking history or personal preferences.

## Prepare or update a database

Use a migrated **non-production** demo/QA database. Configure `DATABASE_URL`,
`CINEHUB_ALLOW_DEMO_SEED=1` and `CINEHUB_DEMO_PASSWORD` privately as described in
the [seed guide](../../database/seeds/README.md).

- Fresh full demo: `npm run seed:build2` creates the full fixture set and current
  identities in one transaction.
- Existing complete Build-2 demo: `npm run seed:presentation` previews the rename
  and rolls back; `npm run seed:presentation -- --apply --report=local-identity-receipt.json`
  applies it. Keep this receipt local. The command refuses an ambiguous old/new
  email collision instead of merging accounts.
- A normal full seed can also upgrade the old identities before looking up film
  owners. Reruns use the current identities, preserve IDs, phones, roles,
  passwords and existing approval/rejection states, and add missing extra accounts.
- Run [`verify-build2.sql`](../../database/seeds/verify-build2.sql) read-only.
  Review inventory, ownership, request and booking fixtures. Existing unrelated
  accounts are not removed, so count only the manifest emails.

## Historical references intentionally retained

| Location                                                                | Why the old identifiers remain                                                                                                     |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Manifest `legacyEmail`                                                  | Migration from the old account without changing its ID or relationships                                                            |
| `demo.sql`, `build2.sql`, runner password mapping                       | Stable fixture keys, resolved through the transaction-local email map before any lookup/insert; not the current login instructions |
| `build2.integration.test.mjs`                                           | Explicit `--legacy-identities` coverage reproduces historical SCRUM-152 fixtures in a disposable schema                            |
| `tests/katalon/Profiles/build-1.glbl`                                   | Immutable build-1 reproduction on a separate historical database, with the original SHA guard                                      |
| Existing evidence/logs and earlier reports                              | Historical observations must not be rewritten as if the current seed had been used                                                 |
| Direct `demo.sql` migration fixtures (including room-admin integration) | No runner email/name maps supplied: retain their original fixture inputs; SQL defines its own temporary helpers                    |
| Generated unit-test emails outside the manifest                         | Isolated synthetic test inputs, not demo account lookups                                                                           |

Legacy mode refuses a database already containing current identities. For a full
historical application baseline, check out the original release tag; do not move
that tag or rewrite an old execution report.

## Katalon and verification after merge

The current `default` and `presentation` profiles use the three primary emails
above. Set `CINEHUB_EXPECTED_AUT_COMMIT` to the full SHA of a clean AUT checkout,
`CINEHUB_AUT_ROOT`, `CINEHUB_TESTER`, origin and role passwords locally.
`build-1` remains an explicit historical profile; it is not the current demo.
The UC02 suite retains its old filename but records and checks the configured SHA.
Do not treat API tests, profile edits or source inspection as a Katalon execution.

Handoff is complete only after these observable steps:

1. Đạt reviews the PR; merge it to `main` through the team's normal process.
2. Agree the demo update time with Diệp (SCRUM-170) and Đạt (SCRUM-160), then run
   the merged seed/identity update. Record actual SHA, time, database identity
   without credentials, inventory and preserved-ID checks.
3. Log in through the UI as Customer, Admin and active Distributor; run the
   Katalon UC02 suite on that same database and retain native report/screenshots.
4. Send the Word account list to the team group, sharing passwords separately.

The PR prepares these steps. It does not certify a post-merge database update,
a Katalon pass, or delivery to a team chat that has not happened yet.
