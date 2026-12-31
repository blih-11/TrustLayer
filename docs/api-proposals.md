# Proposed API endpoints (frontend needs)

The mobile and web apps run on an in-app mock (`packages/api-client/src/mock.ts`) until these exist.
Each contract is a Zod schema in `packages/types`, marked **PROPOSED**. When an endpoint lands,
match the schema (or change the schema and the app together), then the app can drop the mock with
`EXPO_PUBLIC_USE_MOCKS=false`.

Mock test values: verification codes are always `123456`; a NIN or BVN ending in `1` is "not found";
demo account `+2348012345678` / `adaeze@company.com`, PIN `135790`.

## Auth (extends the existing identity module)

| Endpoint                     | Body                          | Response                          | Why                                                                            |
| ---------------------------- | ----------------------------- | --------------------------------- | ------------------------------------------------------------------------------ |
| `POST /auth/verify` (change) | as today                      | add `hasPin: boolean` (**built**) | Tells the app whether to create a PIN or ask for the existing one              |
| `POST /auth/device`          | `{ setupToken, pin, device }` | 201 like `/auth/pin` (**built**)  | Existing account signs in on a new phone: code + current PIN trusts the device |
| `POST /auth/pin/reset`       | `{ setupToken, pin, device }` | 201 like `/auth/pin` (**built**)  | Forgot PIN: code + new PIN; should revoke other sessions                       |

## Profile and spaces (built)

| Endpoint                      | Body                                    | Response                                               |
| ----------------------------- | --------------------------------------- | ------------------------------------------------------ |
| `GET /me/profile`             |                                         | `{ firstName, lastName, dateOfBirth? }` or `null`      |
| `PATCH /me/profile`           | `{ firstName, lastName, dateOfBirth? }` | profile                                                |
| `GET /me/enrollments`         |                                         | `{ credit: isoDate \| null, health: isoDate \| null }` |
| `POST /me/enrollments/:space` | `{}`                                    | enrollments (space is `credit` or `health`)            |

## Consent (built)

| Endpoint                 | Body          | Response                                                                                    |
| ------------------------ | ------------- | ------------------------------------------------------------------------------------------- |
| `GET /consents`          |               | `Consent[]` (`identity`, `bank_transactions`, `mobile_money`, `credit_bureau`, `documents`) |
| `PUT /consents/:purpose` | `{ granted }` | `Consent`; 409 when turning off `identity`                                                  |

## Patient wallet (built, with a mock bank)

Replaces the Paystack deposit and the manual settlement endpoints below.

1. `POST /health/wallet` (NIN and BVN verified) → account number. `GET /health/wallet` → balances.
2. The patient transfers 30% to it. `assess` returns 402 until the money is there.
3. After approval and signing → `ready_for_settlement`. The lender pays 70% into the wallet and the
   full bill goes to the hospital's settlement account.
4. Declined or cancelled: the 30% is free again. `POST /health/wallet/withdraw` needs a PIN step-up
   and an account in the patient's name.

Bank events: `POST /webhooks/bank`, `x-bank-signature` = HMAC-SHA256 of the body. The event format is
ours until the lending bank's documents arrive; it must tell lender money from patient money.
Production returns 503 until a real bank is connected.

## Lender payment and settlement (replaced)

1. Lender: `POST /internal/lender/applications/:id/payment { officer, amount, bankReference }`
   (the full financed amount) → `settlement_processing`.
2. Operations: `GET /internal/review/settlements`, then
   `POST /internal/review/applications/:id/settlement { reviewer, received }` → `settled`, or back
   to `ready_for_settlement` if the money did not arrive.

The repayment plan appears once settled, with the dates from the signed offer. Instalment
collection, ledger postings and the hospital settlements pages are not built.

## Deposit payments (built)

`POST /health/payments { applicationId, kind: "deposit", amount, method: "card"|"transfer" }` returns
a payment with `authorizationUrl`. Open it, then poll `GET /health/payments/:id`. Paystack webhook:
`POST /webhooks/paystack`. A payment is confirmed only after Paystack's verify call says so, then the
application is `ready_for_settlement` (waiting for the lender's payment).

The deposit settles to the hospital's subaccount (0% to TrustLayer, who bears Paystack's fee):
`pnpm --filter @trustlayer/api set-subaccount "<hospital>" ACCT_xxx`. Not built: instalments, early
repayment, saved methods, recording the lender's payment, refunds.

## Healthcare applications (built)

Flow: hospital `GET /hospital/patients/lookup?q=<phone>` → `POST /hospital/requests` → patient
consent → link-profile → assess → staff review → lender authorisation → offer → agreement →
`awaiting_deposit`. The patient pays 30%; the lender finances 70% over 3 to 6 months and sets the fee.

Temporary decision endpoints (header `x-api-key`):
`GET /internal/review/applications`, `POST …/:id/decision { decision, reviewer, note }`;
`GET /internal/lender/applications`, `POST …/:id/decision { decision, officer, fee, months }`.

Placeholders: the system check never approves; link-profile reads no bank data and returns 503 in
production; late-fee wording and the agreement version are drafts. Not yet built: patient-started
requests without a hospital record, drafts, documents, resend link, the public request preview.

## Hospital staff sign-in and team (built)

`/hospital/auth/login`, `/logout`, `/me`, `/staff` (+ `PATCH`, `/resend`) and `/activity`.
Added: `POST /hospital/auth/refresh { refreshToken }` and
`POST /hospital/auth/accept-invite { token, name, password }` → 204. The web needs a
`/hospital/accept-invite` page that reads `#token=`. Front desk and medical staff must have a branch.
Staff sessions last 1 day. Sample sign-ins come from the seed script.

## Hospital directory and uploads (built)

`GET /health/hospitals`, `/health/hospitals/:id`, `POST /health/hospital-requests`. Distances are
null and `near=1` does not sort yet. Sample data: `pnpm --filter @trustlayer/api seed`.

Uploads: `POST /uploads { name, contentType, size }` → `{ fileId, uploadUrl }`, then `PUT` the bytes.
PDF, JPG and PNG up to 5 MB, 50 a day. Development stores on disk; production returns 503 until
object storage is connected. Uploads by hospital staff come with the portal.

## Password and web sign-in (built)

`POST /auth/login/password`, `/auth/password/forgot`, `/auth/password/reset`, `/auth/web-session`,
and the optional `password` on `/auth/register`. A password chosen at sign-up is saved only once the
code is verified. Replacing a password or PIN needs a code, not just the current password. A new web
session counts as a PIN step-up for 5 minutes, so people without a PIN can still withdraw consent.

## Security controls (built)

`POST /auth/step-up`, `POST /auth/pin/change`, `GET /me/devices` and `DELETE /me/devices/:id`.
Turning a consent off returns 403 unless the session confirmed the PIN in the last 5 minutes.
A wrong PIN is 401, a lockout is 423. A number or address can receive 8 codes a day (429).

## Identity (NIN and BVN) (built)

The BVN step needs a verified NIN (409 otherwise). Lookups are limited to 5 per hour per account.
The provider is a mock in development; production returns 503 until a real one is plugged in.

| Endpoint                     | Body            | Response                                                            |
| ---------------------------- | --------------- | ------------------------------------------------------------------- |
| `GET /identity`              |                 | `{ access: basic \| full \| in_review, nin, bvn }`                  |
| `POST /identity/nin`         | `{ nin }`       | `{ name, dateOfBirth, phoneMasked }` (partly hidden); 404 not found |
| `POST /identity/nin/confirm` | `{ confirmed }` | identity status                                                     |
| `POST /identity/bvn`         | `{ bvn }`       | `{ phoneMasked }`; sends a code to the BVN phone; 404 not found     |
| `POST /identity/bvn/verify`  | `{ code }`      | identity status; 400 wrong code                                     |

Errors use the existing shape `{ error, retryAfterSeconds? }`. The app shows `error` to the user, so keep it human.

## Credit space

All amounts are whole naira. Schemas live in `packages/types/src/credit.ts`.

| Endpoint                                                                                       | Purpose                                                                       |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /data/sources`                                                                            | Bank, mobile money and bureau rows on the Data tab, with freshness            |
| `GET /data/providers`                                                                          | Banks and wallets to connect (Mono)                                           |
| `POST /data/connections { providerId }`                                                        | Connect a provider; 502 with a human message when it fails                    |
| `DELETE /data/sources/:id`                                                                     | Disconnect                                                                    |
| `GET /documents`, `POST /documents { files }`, `PATCH /documents/:id`, `DELETE /documents/:id` | Upload, AI read, confirm or fix fields, remove                                |
| `GET /summary?period=1M\|3M\|6M`                                                               | Credit home: net, money in and out, monthly bars, sources, spending, activity |
| `GET /analyses`, `GET /analyses/latest` (404 when none), `GET /analyses/:id`                   | Analysis history and full breakdown                                           |
| `POST /analyses { sourceIds, consent: true }`                                                  | Start an analysis; 403 without full identity access                           |
| `POST /analyses/:id/unusual/:itemId { status }`                                                | Mark an unusual item expected or reported                                     |
| `GET /reviews`, `POST /reviews { topic, description, analysisId? }`                            | Correction or review requests                                                 |
| `GET /alerts`, `POST /alerts/:id/read`, `POST /alerts/:id/respond { response }`                | Alerts and the new-device security prompt                                     |
| `GET /me/devices`, `DELETE /me/devices/:id`                                                    | Sign-in activity                                                              |
| `POST /auth/pin/change { currentPin, newPin }`                                                 | Change PIN from Security                                                      |
| `POST /me/export`, `DELETE /me`                                                                | Data export and account deletion                                              |
| `POST /ask { question, space }`                                                                | TrustLayer Ask: `kind` = answer, out_of_scope, needs_data or handoff          |

Every finding in an analysis carries `basis: verified_fact | ai_inference`, and the result is an outcome band with confidence, not a score.

### December update: financial identity, neutrality and own records

From the December product definition (`TRUSTLAYER AFRICA PRD`, Credit section 2). Schemas are in the same file.

| Endpoint                                                                           | Purpose                                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GET /me/financial-profiles`, `PUT /me/financial-profiles { kinds, businessName }` | Personal, business or both (I3b). The two are linked but their money and assessments never mix.   |
| `GET /summary?period=&profile=personal\|business`                                  | Adds `profile`, `profileLabel`, `highlights` (three Home tiles) and `toReview { count, amount }`. |
| `GET /analyses/latest?profile=`                                                    | One latest assessment per profile.                                                                |
| `GET /transactions/review?profile=`                                                | T1: payments that are `unknown` or `likely`, plus reviewed ones.                                  |
| `POST /transactions/:id/answer { kind, applyToSender }`                            | T2: the user says what a payment was for. `kind` = sale, salary, gift, loan, own_account, other.  |
| `POST /transactions/:id/confirm { correct }`                                       | T3: confirm a likely guess, or reject it (it becomes unknown).                                    |
| `GET /records`, `POST /records { kind, amount, note, date, profile, hasProof }`    | D1, D2: records the user adds by hand. Lenders see them as self-reported.                         |
| `POST /data/connections`                                                           | Now 409 when 5 banks are already linked (`MAX_LINKED_BANKS`). Each bank is its own source.        |
| `PUT /me/photo` (multipart)                                                        | Profile photo. The app keeps it on the device until this exists.                                  |

Rules the backend must keep:

- **Financial neutrality.** Never assume what money is for. Each transaction is `verified`, `likely` (with a `confidence` and `reasons`) or `unknown`. Unknown money is left out of income and spending. A transfer between the user's own accounts is never income.
- **Analysis additions:** `profile`, `quality { verified, likely, unknown }` (whole percent of assessed money), `strengths`, `risksSummary`, `toVerify` (C6-e items with an action) and `confidenceLabel`.
- **BVN is identity only.** It never grants access to bank accounts or statements; every bank connection has its own consent through Mono.

## Healthcare (PROPOSED)

All amounts are whole naira. Hospitals only ever see an application's status and approved amount; patient finances stay with TrustLayer and the lender. Types live in `packages/types/src/health.ts`.

| Method     | Path                                        | Body                                      | Returns                                                                           |
| ---------- | ------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------- |
| GET        | `/health/hospitals?q=&near=1`               | —                                         | `Hospital[]` (participating only)                                                 |
| GET        | `/health/hospitals/:id`                     | —                                         | `Hospital`                                                                        |
| POST       | `/health/hospital-requests`                 | `{ name, city }`                          | `{ message }`                                                                     |
| GET        | `/health/applications`                      | —                                         | `Application[]`                                                                   |
| GET        | `/health/applications/:id`                  | —                                         | `Application`                                                                     |
| POST       | `/health/applications`                      | `{ hospitalId, billReference, branch? }`  | `Application` (amount fetched from the hospital; 404 if the reference is unknown) |
| POST       | `/health/applications/:id/consent`          | `{ granted }`                             | `Application`                                                                     |
| POST       | `/health/applications/:id/bank`             | `{ providerId }`                          | `Application` (502 if the provider fails)                                         |
| POST       | `/health/applications/:id/assess`           | `{}`                                      | `Application` → `awaiting_assessment`; 403 without full identity                  |
| POST       | `/health/applications/:id/offer`            | `{ accept }`                              | `Application` → `awaiting_agreement` or `cancelled`; 410 if expired               |
| POST       | `/health/applications/:id/agreement`        | `{}`                                      | `Application` → `awaiting_deposit`                                                |
| POST       | `/health/applications/:id/info`             | `{ text }`                                | `Application` → `under_review`                                                    |
| POST       | `/health/applications/:id/cancel`           | `{}`                                      | `Application` → `cancelled`                                                       |
| POST       | `/health/payments`                          | `{ applicationId, kind, amount, method }` | `Payment` (`processing`, or `pending` for transfer)                               |
| GET        | `/health/payments` · `/health/payments/:id` | —                                         | `Payment[]` · `Payment`                                                           |
| GET · POST | `/health/pay-methods`                       | `{ kind, label, detail }`                 | `PayMethod[]` · `PayMethod`                                                       |
| DELETE     | `/health/pay-methods/:id`                   | —                                         | 204                                                                               |
| POST       | `/health/pay-methods/:id/default`           | `{}`                                      | `PayMethod[]`                                                                     |
| GET · POST | `/health/support`                           | `{ subject, text, kind? }`                | `SupportRequest[]` · `SupportRequest`                                             |
| GET        | `/health/notices`                           | —                                         | `HealthNotice[]`                                                                  |
| POST       | `/health/notices/read`                      | `{}`                                      | 204                                                                               |

Status flow: `awaiting_patient_consent → awaiting_assessment → approved | under_review | more_information | declined → awaiting_agreement → awaiting_deposit → settlement_processing → settled`. Only a provider-confirmed payment counts as paid; the deposit moves the application to settlement, and instalments reduce `plan.outstanding`.

## Hospital portal (PROPOSED)

Staff sign in with a work email and password. Every `/hospital/*` route needs a staff token, and the API enforces role access: `hospitalAccess` in `packages/types/src/hospital.ts` lists the areas each role can open. Unauthorised calls return 403. Front desk and medical staff only see requests for their own branch. Medical staff get billing fields only. Hospitals never receive assessment reasons or patient finances. Types live in `packages/types/src/hospital.ts`.

| Method     | Path                                                              | Body                                                       | Returns                                                     | Roles                      |
| ---------- | ----------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- | -------------------------- |
| POST       | `/hospital/auth/login`                                            | `{ email, password }`                                      | `{ accessToken, refreshToken, expiresIn, staff, hospital }` | —                          |
| POST       | `/hospital/auth/logout`                                           | —                                                          | 204                                                         | all                        |
| GET        | `/hospital/me`                                                    | —                                                          | `{ staff, hospital }`                                       | all                        |
| GET        | `/hospital/dashboard`                                             | —                                                          | `HospitalDashboard`                                         | admin, finance, front desk |
| GET        | `/hospital/requests` · `/:id`                                     | —                                                          | `HospitalRequest[]` · `HospitalRequest`                     | all                        |
| GET        | `/hospital/patients/lookup?q=`                                    | —                                                          | `PatientLookup` (masked)                                    | admin, front desk          |
| POST       | `/hospital/requests`                                              | `NewHospitalRequest` (`draft: true` saves without sending) | `HospitalRequest`                                           | admin, front desk          |
| POST       | `/hospital/requests/:id/submit` · `/resend` · `/info` · `/cancel` | `{}` · `{}` · `{ note?, documents }` · `{ reason? }`       | `HospitalRequest` / `{ message }`                           | admin, front desk          |
| GET        | `/hospital/settlements` · `/transactions` · `/disputes`           | —                                                          | lists                                                       | admin, finance             |
| POST       | `/hospital/settlements/:id/retry`                                 | `{}`                                                       | `Settlement` (failed only)                                  | admin, finance             |
| POST       | `/hospital/disputes`                                              | `{ settlementId, issueType, description, evidence[] }`     | `Dispute`                                                   | admin, finance             |
| GET        | `/hospital/reports?days=`                                         | —                                                          | settlements, adjustments, reconciliation differences        | admin, finance             |
| GET · POST | `/hospital/staff`                                                 | `{ email, role, branchId }`                                | `HospitalStaff[]` · `HospitalStaff` (invited)               | admin                      |
| PATCH      | `/hospital/staff/:id`                                             | `{ role?, branchId?, status? }`                            | `HospitalStaff` (not yourself)                              | admin                      |
| POST       | `/hospital/staff/:id/resend`                                      | `{}`                                                       | `{ message }`                                               | admin                      |
| GET        | `/hospital/activity`                                              | —                                                          | audit entries                                               | admin                      |
| GET        | `/hospital/profile` · POST `/hospital/profile/change-request`     | `{ text }`                                                 | `HospitalOrg` · `{ message }`                               | admin                      |
| GET        | `/hospital/agreement`                                             | —                                                          | `HospitalAgreement`                                         | admin, finance             |
| GET · POST | `/hospital/notices` · `/hospital/notices/read`                    | —                                                          | `HospitalNotice[]` · 204                                    | all                        |
| POST       | `/hospital/ask`                                                   | `{ question }`                                             | `AskAnswer`, limited to status, settlements and next steps  | all except medical         |

Document uploads are named files in the prototype. The real API needs a signed-upload endpoint (proposed: `POST /hospital/uploads` → `{ uploadUrl, fileId }`), and requests would then reference file IDs.

## Lender dashboard (PROPOSED)

Institution staff sign in with a work email and password. The API enforces role access through `lenderAccess` in `packages/types/src/lender.ts`:

- Administrators can open everything.
- Credit analysts get assessments and reports, limited to the ones they requested.
- API administrators get API management and request logs only.

Assessments run only on borrower-consented data. Reports describe affordability for one request. They are not a credit score or a decision.

| Method       | Path                                                           | Body                                                       | Returns                                                                                     | Roles            |
| ------------ | -------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------- |
| POST         | `/lender/auth/login` · `/lender/auth/logout`                   | `{ email, password }`                                      | `{ accessToken, refreshToken, expiresIn, staff, institution }` · 204                        | —                |
| GET          | `/lender/me`                                                   | —                                                          | `{ staff, institution }`                                                                    | all              |
| GET          | `/lender/dashboard`                                            | —                                                          | `LenderDashboard`                                                                           | admin            |
| GET          | `/lender/assessments` · `/:id`                                 | —                                                          | `Assessment[]` · `Assessment` (with consent timeline)                                       | admin, analyst   |
| POST         | `/lender/assessments`                                          | `NewAssessment`                                            | `Assessment` (`awaiting_consent`; sends the consent link)                                   | admin, analyst   |
| POST         | `/lender/assessments/:id/resend` · `/request-again` · `/close` | `{}`                                                       | `{ message }` · new `Assessment` · `Assessment`                                             | admin, analyst   |
| GET          | `/lender/assessments/:id/report`                               | —                                                          | `AssessmentReport`. 409 if not ready or declined; 410 after the lender stops using the data | admin, analyst   |
| POST         | `/lender/assessments/:id/report/requests`                      | `{ kind: 'correction' \| 'human_review', note }`           | `AssessmentReport`                                                                          | admin, analyst   |
| POST         | `/lender/assessments/:id/consent/revoke`                       | `{}`                                                       | `Assessment`. The lender stops using the data; the borrower is told                         | admin, analyst   |
| GET          | `/lender/api` · `/lender/api/logs?status=`                     | —                                                          | `ApiOverview` · `ApiLog[]` (metadata only)                                                  | admin, API admin |
| POST         | `/lender/api/keys/:env`                                        | `{}`                                                       | `{ key, secret }`. The secret is returned once                                              | admin, API admin |
| PUT · POST   | `/lender/api/webhook` · `/lender/api/webhook/test`             | `{ url }` · `{}`                                           | webhook · `{ message }` (502 if the endpoint fails)                                         | admin, API admin |
| GET          | `/lender/billing`                                              | —                                                          | `Billing` (plan, usage, invoices, payment-failed state)                                     | admin            |
| POST · PUT   | `/lender/billing/invoices/:id/pay` · `/lender/billing/details` | `{}` · `{ email, cardLast4? }`                             | `Billing`                                                                                   | admin            |
| GET · POST   | `/lender/team`                                                 | `{ name?, email, role }`                                   | `LenderStaff[]` · `LenderStaff` (invited)                                                   | admin            |
| PATCH · POST | `/lender/team/:id` · `/lender/team/:id/resend`                 | `{ role?, status? }` · `{}`                                | `LenderStaff` · `{ message }`                                                               | admin            |
| GET · PATCH  | `/lender/institution`                                          | `{ contactEmail?, contactPhone?, dataProtectionOfficer? }` | `Institution`                                                                               | admin            |
| GET · POST   | `/lender/notices` · `/lender/notices/read`                     | —                                                          | `LenderNotice[]` · 204                                                                      | all              |
| POST         | `/lender/ask`                                                  | `{ question, reference? }`                                 | `AskAnswer`. Never recommends approve or decline                                            | all              |

In production, card details go to the payment provider's hosted form; the API never receives card numbers. The portal's card field exists only for the prototype.

## Admin console (PROPOSED)

The admin console is for TrustLayer staff only and is deployed separately (`apps/admin`). Sign-in is always two-step: `login` returns a challenge, and `verify` (with an authenticator code) returns tokens. Every write, every profile view and every export creates an audit entry. Roles come from `adminAccess` in `packages/types/src/admin.ts`:

- Operations: users, onboarding reviews, applications, settlements (no approval) and repayments.
- Risk and finance officer: approves settlements, risk limits, finance, audit.
- Super administrator: everything, including staff settings.

| Method      | Path                                                         | Body                                                                                   | Returns                                                                             | Roles            |
| ----------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------- |
| POST        | `/admin/auth/login` · `/admin/auth/verify`                   | `{ email, password }` · `{ challengeId, code }`                                        | `{ challengeId, method, hint }` · `{ accessToken, refreshToken, expiresIn, staff }` | —                |
| GET         | `/admin/me` · `/admin/overview`                              | —                                                                                      | `{ staff }` · counts and priority queue                                             | all              |
| GET         | `/admin/users?q=` · `/admin/users/:id`                       | —                                                                                      | `Consumer[]` · `Consumer` (masked; the view is logged)                              | ops, super       |
| POST        | `/admin/users/:id/status` · `/sign-out`                      | `{ status, reason }` · `{}`                                                            | `Consumer`                                                                          | ops, super       |
| GET         | `/admin/hospitals` · `/admin/institutions` (+ `/:id`)        | —                                                                                      | onboarding records with documents                                                   | ops, super       |
| POST        | `/admin/{hospitals,institutions}/:id/documents`              | `{ name, status }`                                                                     | record                                                                              | ops, super       |
| POST        | `/admin/{hospitals,institutions}/:id/decision`               | `{ decision: approve \| reject \| request_documents \| suspend, reason?, documents? }` | record. Approve needs every document verified; reject and suspend need a reason     | ops, super       |
| GET         | `/admin/applications` · `/:id`                               | —                                                                                      | `AdminApplication` with the AI recommendation (advice only)                         | ops, risk, super |
| POST        | `/admin/applications/:id/decision` · `/assign`               | `{ decision, reason? }` · `{}`                                                         | `AdminApplication`. Operations can't approve above the per-request limit            | ops, risk, super |
| GET         | `/admin/settlements` · `/:id`                                | —                                                                                      | `AdminSettlement` with conditions and events                                        | ops, risk, super |
| POST        | `/admin/settlements/:id/approve`                             | `{}`                                                                                   | `AdminSettlement`. All three conditions must be met                                 | risk, super      |
| POST        | `/admin/settlements/:id/investigate`                         | `{ action: start \| note \| verify_account \| retry, reason? }`                        | `AdminSettlement`                                                                   | ops, risk, super |
| GET         | `/admin/repayments` · `/:id`                                 | —                                                                                      | `RepaymentAccount`                                                                  | ops, risk, super |
| POST        | `/admin/repayments/:id/contact` · `/arrangement` · `/remind` | `{ channel, note }` · `{ newDate, reason }` · `{}`                                     | `RepaymentAccount`                                                                  | ops, risk, super |
| GET · PUT   | `/admin/risk` · `/admin/risk/limits`                         | `{ maxPerHospital, maxPerRequest, parLimit, reason }`                                  | `Risk` (concentration, PAR, breaches)                                               | risk, super      |
| GET         | `/admin/finance`                                             | —                                                                                      | `Finance` (capital, flows, ledger, reconciliation)                                  | risk, super      |
| GET         | `/admin/audit?kind=&export=`                                 | —                                                                                      | `AuditEntry[]` (append-only; exports are logged)                                    | risk, super      |
| GET · PATCH | `/admin/staff` · `/admin/staff/:id`                          | `{ role?, status? }`                                                                   | `AdminStaff[]` · `AdminStaff` (not yourself)                                        | super            |
| GET · POST  | `/admin/notices` · `/admin/notices/read`                     | —                                                                                      | notices · 204                                                                       | all              |
