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
