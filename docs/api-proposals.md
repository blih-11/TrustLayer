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
