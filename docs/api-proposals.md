# Proposed API endpoints (frontend needs)

The mobile and web apps run on an in-app mock (`packages/api-client/src/mock.ts`) until these exist.
Each contract is a Zod schema in `packages/types`, marked **PROPOSED**. When an endpoint lands,
match the schema (or change the schema and the app together), then the app can drop the mock with
`EXPO_PUBLIC_USE_MOCKS=false`.

Mock test values: verification codes are always `123456`; a NIN or BVN ending in `1` is "not found";
demo account `+2348012345678` / `adaeze@company.com`, PIN `135790`.

## Auth (extends the existing identity module)

| Endpoint                     | Body                          | Response              | Why                                                                            |
| ---------------------------- | ----------------------------- | --------------------- | ------------------------------------------------------------------------------ |
| `POST /auth/verify` (change) | as today                      | add `hasPin: boolean` | Tells the app whether to create a PIN or ask for the existing one              |
| `POST /auth/device`          | `{ setupToken, pin, device }` | 201 like `/auth/pin`  | Existing account signs in on a new phone: code + current PIN trusts the device |
| `POST /auth/pin/reset`       | `{ setupToken, pin, device }` | 201 like `/auth/pin`  | Forgot PIN: code + new PIN; should revoke other sessions                       |

## Profile and spaces

| Endpoint                      | Body                                    | Response                                               |
| ----------------------------- | --------------------------------------- | ------------------------------------------------------ |
| `GET /me/profile`             |                                         | `{ firstName, lastName, dateOfBirth? }` or `null`      |
| `PATCH /me/profile`           | `{ firstName, lastName, dateOfBirth? }` | profile                                                |
| `GET /me/enrollments`         |                                         | `{ credit: isoDate \| null, health: isoDate \| null }` |
| `POST /me/enrollments/:space` | `{}`                                    | enrollments (space is `credit` or `health`)            |

## Consent

| Endpoint                 | Body          | Response                                                                                    |
| ------------------------ | ------------- | ------------------------------------------------------------------------------------------- |
| `GET /consents`          |               | `Consent[]` (`identity`, `bank_transactions`, `mobile_money`, `credit_bureau`, `documents`) |
| `PUT /consents/:purpose` | `{ granted }` | `Consent`; 409 when turning off `identity`                                                  |

## Identity (NIN and BVN)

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
