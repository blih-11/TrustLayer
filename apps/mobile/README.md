# TrustLayer mobile

One Expo app holding both products. It ships as two store apps from the same code:

| Build                | Store name            | Opens first      |
| -------------------- | --------------------- | ---------------- |
| `APP_VARIANT=credit` | TrustLayer Credit     | Credit space     |
| `APP_VARIANT=health` | TrustLayer Healthcare | Healthcare space |

Each space has its own tabs (Credit: Home, Assess, Data, Profile; Healthcare: Home, Apply, Payments, Profile). The switch card on each home screen opens the other space in the same app and session.

## Run it

```bash
cp .env.example .env          # set EXPO_PUBLIC_API_URL
pnpm start:credit             # or pnpm start:health
pnpm web                      # quick check in a browser
```

## Where things live

- `src/app/` – routes only (`/credit/*`, `/health/*`)
- `packages/feature-credit`, `packages/feature-health` – each space's screens and tabs
- `packages/mobile-core` – config, API client, the space switch card
- `packages/ui-native` – Text, Card, HeroCard, Button, Screen, FloatingTabBar
- `packages/tokens` – colours, type, spacing exported from Figma

Store builds use EAS profiles in `eas.json` (`credit-preview`, `health-production`, …).
