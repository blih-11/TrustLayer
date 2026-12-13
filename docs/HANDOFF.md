# Developer handoff — frontend

_8 Dec 2026 · from Isaac (product design and frontend) to the backend team_

The frontend for every TrustLayer surface is built and merged. Everything runs today on in-app mocks that follow the contracts in `packages/types`. The backend's job is to make those contracts real, one area at a time. Each area can then switch off its mock.

## 1. What is built

| Surface                                                       | Where                      | Routes / screens                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Landing page                                                  | `apps/web` → `/`           | Landing v2 from Figma, desktop and mobile                                                                                                                                                                                                                                |
| Mobile app (Credit + Healthcare in one app, two store builds) | `apps/mobile`              | Sign-up, PIN, unlock and recovery; NIN/BVN identity; Credit space (data, documents, analysis, results, reviews, alerts); Healthcare space (hospitals, apply flow, offer, agreement, deposit, payments, receipts, methods, support); profile and settings; TrustLayer Ask |
| Hospital portal                                               | `apps/web` → `/hospital/*` | HP0–HP17: dashboards per role, requests, create request, settlements and disputes, reports, staff, profile, agreement                                                                                                                                                    |
| Lender dashboard                                              | `apps/web` → `/lender/*`   | LD0–LD15: dashboard, assessments, consent timeline, reports, API keys and webhooks, request logs, billing, team, settings                                                                                                                                                |
| Admin console                                                 | `apps/admin` → `/*`        | AD0–AD12: two-step sign-in, overview per role, users, hospital and institution review, applications, settlements, repayments, risk, finance, audit, staff settings                                                                                                       |

Designs live in Figma file `wVrnqt8CNlu8ffclT7lF8U`:

- **App design**: mobile screens and the landing page.
- **Desktop design**: the hospital, lender and admin portals.

Screen codes in comments (for example `/** HP9 Request detail */`) match the frame names in Figma.

## 2. Run it

```bash
pnpm install
pnpm dev:web      # http://localhost:3001  (landing, /hospital, /lender)
pnpm dev:admin    # http://localhost:3002
pnpm dev:mobile   # Expo; APP_VARIANT=credit|health picks the store build
pnpm dev:api      # http://localhost:3000 (needs pnpm db:up)
```

Mocks are on by default. Each mock keeps its state in the browser (localStorage), so clearing site data resets it. Settings:

| App           | Use the real API                                       |
| ------------- | ------------------------------------------------------ |
| Mobile        | `EXPO_PUBLIC_USE_MOCKS=false`, `EXPO_PUBLIC_API_URL=…` |
| Web and admin | `NEXT_PUBLIC_USE_MOCKS=false`, `NEXT_PUBLIC_API_URL=…` |

The flag is per app today. To bring the backend in area by area, keep the mock on and change one client at a time. Each portal builds its client in a single file: `apps/web/lib/hospital/api.ts`, `apps/web/lib/lender/api.ts`, `apps/admin/lib/api.ts`, and `packages/mobile-core/src/api.ts` for mobile.

### Demo sign-ins (mocks only)

| Surface  | Accounts                                                                   | Password / code                       |
| -------- | -------------------------------------------------------------------------- | ------------------------------------- |
| Mobile   | `+2348012345678` or `adaeze@company.com`                                   | code `123456`, PIN `135790`           |
| Hospital | `admin@`, `finance@`, `staff@`, `clinician@samplehospital.example`         | `TrustLayer1`                         |
| Lender   | `sample.admin@`, `chidi.okeke@`, `tunde.adeyemi@sampleinstitution.example` | `TrustLayer1`                         |
| Admin    | `ops@`, `finance@`, `super@trustlayer.example`                             | `TrustLayer1`, two-step code `123456` |

The sign-in pages list these accounts while mocks are on. The list disappears when `*_USE_MOCKS=false`.

## 3. How the code fits together

- **Contracts:** `packages/types`. Every request and response is a Zod schema. Schemas marked PROPOSED don't exist on the API yet.
- **Clients:** `packages/api-client`, which every app calls through. Responses are parsed with the schemas, so a mismatch fails loudly.
  - `createApiClient`: mobile
  - `createHospitalClient`: hospital portal
  - `createLenderClient`: lender dashboard
  - `createAdminClient`: admin console
- **Mocks:** in `packages/api-client/src/`.
  - Mobile: `mock.ts`, `mockCredit.ts`, `mockHealth.ts`
  - Portals: `mockHospital.ts`, `mockLender.ts`, `mockAdmin.ts`
  - Each mock shows the intended behaviour: status changes, validation messages, role checks and error codes. Read the mock next to the contract when building an endpoint.
- **Endpoint list:** `docs/api-proposals.md` has every proposed endpoint, its body, its response and which roles can call it.
- **UI:**
  - `packages/ui-native` (mobile) and `packages/ui-web` (web)
  - Design tokens come from Figma via `packages/tokens`. `pnpm tokens` regenerates them.
  - Portal sign-in, the session guard, notifications and Ask are shared from `ui-web` (`createPortalAuth`, `PortalShell`, `AskPanel`).

## 4. Backend: what exists and what to build next

The API serves these today:

- `/auth`: `register`, `verify`, `pin`, `login`, `refresh`, `logout`, `logout-all`
- `GET /me`

Suggested order, so the app moves off mocks in the order users meet it:

1. **Auth gaps:**
   - `hasPin` on `/auth/verify`
   - `POST /auth/device` (sign in on a new device)
   - `POST /auth/pin/reset`
2. **Profile and spaces:** `/me/profile`, `/me/enrollments`.
3. **Consent and identity:** `/consents`, then `/identity/*` (NIN and BVN).
4. **Healthcare:** `/health/*`. This is the first revenue path: request, consent, assessment, offer, agreement, deposit, settlement, repayment.
5. **Hospital portal:** `/hospital/*`. It shares the request records from step 4.
6. **Credit:** data sources (Mono), documents, summary and analyses.
7. **Lender:** `/lender/*`, including API keys and webhooks.
8. **Admin:** `/admin/*`, including the audit log.

### Rules the UI assumes (please enforce on the server)

- **Role access:**
  - The `hospitalAccess`, `lenderAccess` and `adminAccess` maps in `packages/types` define who can open what. The UI only mirrors them, so the API must return 403.
  - Front desk and medical staff only see their own branch.
  - Credit analysts only see the assessments they requested.
- **Privacy:**
  - Hospitals see a request's status and approved amount, never the patient's finances or the reasons behind an assessment.
  - Medical details are never used in credit decisions.
- **Consent first:**
  - No data is read until consent is granted.
  - Revoking consent stops the lender's access. The report endpoint returns 410 after that.
- **Decisions:**
  - AI output is advice only. A person approves or declines, and every admin action writes an audit entry.
  - Settlements need all three conditions met before approval: deposit confirmed, agreement signed, account verified.
- **Secrets:**
  - Lender API keys are returned once, on create or rotate.
  - Card details go to the payment provider's hosted form and are never sent to our API. The card field in the lender billing modal exists only for the prototype.
- **Admin sign-in:** always two-step (`/admin/auth/login`, then `/admin/auth/verify`).

## 5. Known gaps (frontend)

- **Not built yet:**
  - Hospital link page (Figma: Hospital link v2, including the expired-link state).
  - Web `/credit` and `/health` are placeholders; the full Credit and Healthcare screens are in the mobile app.
- **Waiting on backend services:**
  - Uploads only record file names. A signed-upload endpoint is needed (proposed `POST /hospital/uploads` → `{ uploadUrl, fileId }`), with requests then storing file IDs.
  - Document previews in admin review are placeholders until a document service exists.
- **Not wired to real services yet:**
  - Portal sessions don't refresh tokens; a 401 sends the user back to sign-in with "session ended".
  - Receipts and invoices download as text files, and the lender report uses the browser's print to PDF. Real PDFs should come from the API.
- **Sample content:**
  - Mobile hospital photos are placeholder tiles.
  - Dashboard figures come from sample data.

## 6. Working in the repo

- Branch from `develop` as `feature/<area>-<name>`, then open a PR back into `develop`. `main` is for releases.
- Before a PR, run `pnpm format:check && pnpm typecheck && pnpm lint && pnpm build`. CI runs the same checks plus both mobile bundles.
- When an endpoint lands, keep it matching its schema. If the contract has to change, change the schema and the screen in the same PR.

## App download page (/get-the-app)

Every patient or borrower button on the website opens `/get-the-app`, the "Hospital link v2" design.

- `?app=health` (default) or `?app=credit` picks the app.
- The patient SMS link the hospital sends should be `/get-the-app?app=health&hospital=<hospital name>&ref=<request reference>`. That shows the hospital request card and the "Open my request" deep link (`trustlayer-health://request/<ref>`).
- Store buttons use `NEXT_PUBLIC_HEALTH_APP_STORE_URL`, `NEXT_PUBLIC_HEALTH_PLAY_STORE_URL`, `NEXT_PUBLIC_CREDIT_APP_STORE_URL`, `NEXT_PUBLIC_CREDIT_PLAY_STORE_URL`. Until they are set, they open a store search for the app name.
- The QR code (shown on computers) points to `/get-the-app/open?app=…`, which sends Android phones to Google Play and iPhones to the App Store.

## Deploying the website to Cloudflare

`apps/web` deploys to the Cloudflare Worker **trustlayer** through the OpenNext adapter (`@opennextjs/cloudflare`). Config: `apps/web/wrangler.jsonc` and `apps/web/open-next.config.ts`.

Cloudflare dashboard → Workers & Pages → trustlayer → Settings → Build:

| Setting                              | Value                                                 |
| ------------------------------------ | ----------------------------------------------------- |
| Root directory                       | `apps/web`                                            |
| Build command                        | `pnpm install --frozen-lockfile && pnpm run build:cf` |
| Deploy command                       | `npx wrangler deploy`                                 |
| Non-production branch deploy command | `npx wrangler versions upload`                        |
| Production branch                    | `main`                                                |

Build variables (set in the same Build settings): `NEXT_PUBLIC_USE_MOCKS`, `NEXT_PUBLIC_API_URL`, and the store links listed above. `NEXT_PUBLIC_*` values are baked in at build time, so change them there and rebuild.

Local check: `pnpm --filter @trustlayer/web preview` builds and runs the Worker at http://localhost:8787.

## Mobile test builds (Expo EAS)

`.github/workflows/mobile-builds.yml` starts Android test builds (APK) of both apps on Expo's build service on every push to `main` that touches the mobile app or shared packages, or by hand from the Actions tab. It stays switched off until these are set in GitHub repo settings:

- Secret `EXPO_TOKEN`: expo.dev → Account settings → Access tokens.
- Variable `EXPO_OWNER`: the Expo account or organisation name.
- Variables `EAS_PROJECT_ID_HEALTH` and `EAS_PROJECT_ID_CREDIT`: create projects with the slugs `trustlayer-health` and `trustlayer-credit` on expo.dev and copy their project IDs.

Finished builds appear on expo.dev with an install link and QR code for testers. Store builds use the `*-production` profiles in `apps/mobile/eas.json`.

## Organisation onboarding (hospitals and institutions)

Self-serve registration lives at `/register/hospital` (HO1–HO5) and `/register/institution` (IO1–IO7), built from the Desktop design page in Figma. Landing page, footer and both portal sign-in pages link to them.

Contracts are in `packages/types/src/onboarding.ts` and `packages/api-client/src/onboarding.ts` (all PROPOSED, unauthenticated until activation):

- `POST /onboarding/applications { kind }` start a draft · `GET /onboarding/applications/:id`
- `PATCH /onboarding/applications/:id { details?, representative?, plan?, invites? }`
- `POST /onboarding/applications/:id/documents { key, fileName }` (real upload: signed URL, then this call)
- `POST /onboarding/applications/:id/submit` → `under_review`
- Compliance decision (admin console, AD4 / AD5-a): `more_information` (one document), `changes_requested` (per-document issues), approve → hospital `awaiting_agreement`, institution `active`
- `POST /onboarding/applications/:id/agreement` (hospital) → `active` · `POST /onboarding/applications/:id/invites`

In mock mode the review page shows demo buttons standing in for the compliance decision.

## Mobile password sign-in, reset and step-up (PROPOSED)

The Credit app signs in with email or phone plus password (SI1/SI2), with "Sign in with a code" as the alternative; Healthcare stays phone and code. Demo password: `Trustlayer2026!`.

- `POST /auth/register` accepts an optional `password` (Credit sign-up, I2)
- `POST /auth/login/password { email|phone, password }` → same shape as `/auth/verify`; a new device then confirms with its PIN
- `POST /auth/password/forgot { email|phone }` sends a code; verify it with `/auth/verify`; `POST /auth/password/reset { setupToken, password }` → 204 and signs out other devices (F1–F6)
- `POST /auth/step-up { pin }` → 204 before sensitive actions (X1/HX1): signing a financing agreement, turning off a data consent

## Web sign-in, onboarding and identity for Credit and Healthcare users

Consumer web routes live in `apps/web/app/(user)`; shared pieces in `apps/web/lib/user`
(`ui.tsx` auth layout and inputs, `CodeStep`, `PhoneStep`, `identity.tsx`, `AppShell.tsx`,
`Locked.tsx`). Figma: Desktop design page, sections WO, WH, WV/WHV and Basic access.

| Route                                                                                              | Figma              |
| -------------------------------------------------------------------------------------------------- | ------------------ |
| `/credit/sign-in`, `/credit/sign-in/code`                                                          | WO1, WO1-a, WO1-b  |
| `/credit/sign-up` → `verify` → `permissions` → `data` → `ready`                                    | WO2–WO6            |
| `/credit/forgot` → `code` → `new` → `done`                                                         | WO7–WO10           |
| `/health/start?ref=HF-…` → `phone` → `code` → `details`                                            | WH1–WH4            |
| `/health/sign-in`, `/health/sign-in/code`                                                          | WH5                |
| `/{credit,health}/verify` → `nin` → `confirm` → `bvn` → `code` → `done` / `review` / `unavailable` | WV1–WV8, WHV1–WHV6 |
| `/credit`, `/credit/analysis`, `/credit/identity`                                                  | WV9, WV10          |
| `/health`, `/health/hospitals`, `/health/financing`                                                | WHV9               |

New PROPOSED API endpoints (types and mock added; backend needed):

- `POST /auth/web-session { setupToken }` → token pair. Turns a verified code or password
  sign-in into a browser session (no PIN or device on the web).
- `GET /health/requests/:ref` (no auth) → `{ reference, hospitalName, treatmentTotal,
initialContribution, status }` for the hospital link page.
- `POST /health/requests/:ref/claim` → the application, attached to the signed-in patient.
- `PATCH /me/profile` accepts an optional `email`.

The web stores the access token in `localStorage` (`trustlayer.web.session.v1`) while it runs
on mocks. Before launch, switch to an httpOnly cookie set by the API.

Mock test values: code `123456`; NIN ending 1 → not found, ending 9 → service down;
BVN ending 1 → not found, ending 2 → sent to manual review.
