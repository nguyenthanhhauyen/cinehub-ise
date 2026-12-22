# Katalon Studio recorded suite — UC01 and UC02

SCRUM-176 / CH-158. Reviewer: Dương Thị Bích Diệp.

Open **`Cine_Hub_Katalon.prj` in this directory** for the 11 recorded cases: UC01 has 3 cases, UC02 has 8. The separate `../katalon/CineHub.prj` is the historical six-script/custom-keyword project with December 6–8 evidence. Both projects are retained.

## Project structure

- `Test Cases/UC01_testing`, `Scripts/UC01_testing`: 3 registration cases.
- `Test Cases/UC02_testing`, `Scripts/UC02_testing`: 8 login cases.
- `Object Repository`: all 22 referenced objects.
- `Test Suites/new_test_suit/UC01` and `UC02`: original suite bindings.
- `Keywords/cinehub/RecordedInputs.groovy`: local execution inputs only.
- `evidence/2026-12-22`: sanitized native JUnit, original-to-shared script hashes and execution summary.

Names such as `UI02- WrongMail` and `new_test_suit` retain their original spelling to preserve bindings. No re-recording is required.

## Application and fixtures

Use Katalon Studio **11.7.0** and a compatible Chrome WebDriver. Select the included `default` profile. Studio may regenerate local settings; do not commit them.

The original report records application tag `build-2.1`, SHA `2061411616d790cfce2f532eedbf4e2f39c98904`. Run the app in a separate checkout. Verify `git rev-parse HEAD`, `git rev-parse 'build-2.1^{commit}'` and `git status --short` before starting both servers from that checkout. For release reproduction, HEAD must match the tag and the app checkout must be clean. Start API with `npm run dev:api` and web with `npm run dev:web` (frontend port 5173). Verify the frontend proxy points to the intended API on port 3000. Retain startup commands, checkout SHA, tester/date and report timestamps. A Git check alone does not prove the origin of an already running server. If using latest main, record its actual SHA rather than calling it build-2.1 automatically.

Use the approved isolated QA/demo database following `database/seeds/README.md` and `docs/demo/README.md` at the repository root. Seed fixtures must include:

| Purpose | Email / state |
| --- | --- |
| Valid Admin | `minhkhoa.nguyen@cinehub.vn`, active |
| Valid Customer / duplicate registration | `camgiang.tran2106@gmail.com`, existing |
| Valid Distributor | `giabao.nguyen@anhsaofilm.vn`, approved and active |
| Wrong email | `cineHub@Tmail.com`, must not exist |

Verify these fixtures in the intended DB. Seed data does not supply one universal password. Do not reset other testers' credentials or reseed shared data merely to run the suite. UC01/UI01 **creates a Customer account** with a unique `qa.uc01.<UUID>@example.test` email and uses that same email for follow-up login. UI03 also has an independent unique email. UI02 uses the existing Customer fixture, not UI01's newly created account. Record created fixture accounts for authorized cleanup; the suite does not delete shared data.

## Local inputs

Captured encrypted password strings are excluded from Git because they are recoverable credentials. Set these environment variables **before launching Studio**, using Katalon's locally generated encrypted-text values accepted by `WebUI.setMaskedText`. Use Studio's text-encryption function with the approved test credentials; keep values outside committed scripts, public logs and screenshots. Restart an already running Studio from the configured shell so it inherits the variables.

| Environment variable | Purpose |
| --- | --- |
| `CINEHUB_BASE_URL` | Optional app origin; default `http://localhost:5173` |
| `CINEHUB_REGISTRATION_PASSWORD_ENCRYPTED` | Valid registration password, matching confirmation and follow-up login |
| `CINEHUB_MISMATCH_PASSWORD_ENCRYPTED` | Confirmation plaintext must differ from registration password |
| `CINEHUB_ADMIN_PASSWORD_ENCRYPTED` | Active Admin password |
| `CINEHUB_CUSTOMER_PASSWORD_ENCRYPTED` | Customer login; also WrongMail and NoMail input |
| `CINEHUB_DISTRIBUTOR_PASSWORD_ENCRYPTED` | Approved Distributor password |
| `CINEHUB_WRONG_PASSWORD_ENCRYPTED` | Must differ from the existing Distributor password |

Registration passwords must meet the current strength rule. Missing required inputs fail with the variable name only; values are not logged by the helper. Set the variables needed by an individual case or all six password variables for both suites. The two empty-password cases have **no password-entry step**. Keep the empty email `setText(..., '')` steps; do not insert a masked placeholder into empty-password cases.

## Run in Studio

1. Start the correct app and configure local inputs above.
2. Open `tests/katalon-recorded/Cine_Hub_Katalon.prj`, select `default`, then open `Test Suites/new_test_suit/UC01` or `UC02` and choose **Run → Chrome**. Single cases can run from their `Test Cases` folders.
3. Studio executes the recorded Click / Set Text / Verify steps. This suite has no Excel binding requirement. The shared version closes the browser in `finally`, including on failures.
4. Inspect each verdict and failed step in Log Viewer / Test Suite Report. Collect fresh execution evidence; a historical Passed result does not certify the reviewer's local setup.

| Case | Input and expected verification |
| --- | --- |
| UC01_testing/UI01 | Unique registration, success URL/message, login and `Vé của tôi` |
| UC01_testing/UI02 | Existing email; duplicate warning and `/register` |
| UC01_testing/UI03 | Mismatched confirmation; mismatch warning and `/register` |
| UC02_testing/UI01-Adm | Valid Admin; `Quản trị duyệt` |
| UC02_testing/UI01-Cus | Valid Customer; `Vé của tôi` |
| UC02_testing/UI01-Dis | Valid approved Distributor; `Cổng Nhà phát hành` |
| UC02_testing/UI02- WrongMail | Unknown email; exact generic credentials error |
| UC02_testing/UI02-WrongPass | Existing Distributor, wrong password; same generic error |
| UC02_testing/UI03_NoMail | Empty email, populated password; email-required element |
| UC02_testing/UI03_Nopass | Populated email, no password entry; password-required element |
| UC02_testing/UI03_NoPassNoMail | Both empty; both required elements |

Role cases verify visible role labels; they do not prove all role permissions or the API session checks implemented in the old custom-keyword suite.

## Original execution results and scope

| Suite | Native confirmation report, December 22, 2026 | Result |
| --- | --- | --- |
| UC01 | `20261222_163314` | 3/3 Passed |
| UC02 | `20261222_163418` | 8/8 Passed |

Original environment: Katalon Studio 11.7.0, Chrome 159.0.8154.112 GUI, Windows 11, frontend localhost:5173 and API localhost:3000 with approved local DB configuration. Native JUnit records have no Failed/Error/Skipped cases. Empty-password cases passed in **12.315 s** and **12.207 s**. Full per-case timings and source qualifications are in `evidence/2026-12-22/run-summary.json`. These 11 scripts remain separate from the 211 master cases.

The original Studio run preceded repository-safe input adapters and failure-path cleanup. Importing sources is **not a new end-to-end execution**. Original assertion sequences and locators are retained; sharing replaces captured credentials with required environment inputs, parameterizes URLs, uses unique registration emails, and adds browser cleanup. The supplied script hashes distinguish original and shared sources. Structural checks cover XML, suite/script/object bindings, empty-input behavior and secret removal. Execute the shared version with local credentials before accepting a new Passed run.

- [SCRUM-176 and complete evidence](https://nmcnpm-nhom10.atlassian.net/browse/SCRUM-176)
- [Maintained automation report](https://docs.google.com/document/d/1X-OwFJ30N-qEkfW6pkfWMXgX2ykLRxLQNOT7xLQ1nWY/edit)
- [Video chạy Katalon cho UC01 và UC02](https://drive.google.com/file/d/1Q2_y_Zu7GHBRn-X1trXUAmJNszExD5IT/view?usp=drive_link)

Suite output normally appears under `Reports/<run timestamp>/new_test_suit/<UC>/<run timestamp>/`: `JUnit_Report.xml`, HTML/CSV report, `execution0.log`, `console0.log` and screenshots. Single-case runs may use a different path. Use the actual run folder and record its app SHA/tester/date. Redact credentials, host and session data before sharing. Runtime output and local settings are ignored by Git.
