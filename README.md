# TrustLayer Africa

AI-powered financial intelligence and embedded financing platform (Credit + Healthcare).

Monorepo managed with pnpm workspaces.

## Layout

| Path                      | What it is                                                                  |
| ------------------------- | --------------------------------------------------------------------------- |
| `apps/api`                | Express API (identity today; more modules per the development plan)         |
| `apps/mobile`             | Expo app holding both products, shipped as TrustLayer Credit and Healthcare |
| `apps/web`                | Next.js: landing, consumer web spaces, hospital portal, lender dashboard    |
| `apps/admin`              | Next.js: internal operations console                                        |
| `packages/types`          | Zod schemas and types for every API endpoint                                |
| `packages/api-client`     | Typed client all apps use to call the API                                   |
| `packages/tokens`         | Design tokens exported from Figma (`pnpm tokens` regenerates the CSS)       |
| `packages/ui-native`      | React Native components on the tokens                                       |
| `packages/ui-web`         | React + Tailwind components on the tokens                                   |
| `packages/mobile-core`    | Mobile config, API client instance, space switch card                       |
| `packages/feature-credit` | Credit space screens and tabs                                               |
| `packages/feature-health` | Healthcare space screens and tabs                                           |
| `packages/config`         | Shared tsconfig presets                                                     |

## Getting started

```bash
pnpm install
cp .env.example .env && pnpm db:up   # Postgres for the API
pnpm dev:api                          # http://localhost:3000
pnpm dev:web                          # http://localhost:3001
pnpm dev:admin                        # http://localhost:3002
pnpm dev:mobile                       # Expo (see apps/mobile/README.md)
```

Before opening a PR: `pnpm format:check && pnpm typecheck && pnpm lint && pnpm build`. CI runs the same checks plus both mobile bundles.

## Handoff

Start with [`docs/HANDOFF.md`](docs/HANDOFF.md): what is built, how to run it on mocks, demo sign-ins and what the backend needs next.

## Branches

`main` is production-ready only. Work branches off `develop` as `feature/<area>-<name>` or `fix/<name>` and merges back by pull request.
