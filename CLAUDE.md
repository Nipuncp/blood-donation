# Blood Donation — Dev Setup

Monorepo: `apps/api` (Fastify + Postgres/PostGIS + Redis), `apps/mobile` (Expo SDK 54, RN 0.81), `packages/shared` (constants/types).

## Prereqs

- `.npmrc` at repo root has `legacy-peer-deps=true` — required because `react-native-web@0.21` pulls a `react-dom` with stricter peer than RN's bundled React.
- Postgres + Redis run via `docker compose up -d postgres redis`. Migrations are auto-run on API start.

## Run

```bash
# Terminal 1: backend
docker compose up -d postgres redis
npm run dev:api          # listens on 0.0.0.0:3000

# Terminal 2: mobile
npm run dev:mobile       # Metro on 8081
```

Mobile env vars (`apps/mobile/.env`):
- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` — Clerk pk_test key
- `EXPO_PUBLIC_API_URL` — points to the API server (LAN IP, tunnel, or `http://localhost:3000` with `adb reverse`)

## Network Access (Phone ↔ Laptop)

The Wi-Fi router used during initial setup blocks client-to-client traffic, so `192.168.x.x:8081/3000` from phone times out. Three working alternatives, in order of preference:

1. **adb reverse (Android USB)** — most reliable when USB debugging works:
   ```bash
   adb reverse tcp:8081 tcp:8081 && adb reverse tcp:3000 tcp:3000
   ```
   Then set `EXPO_PUBLIC_API_URL=http://localhost:3000` and use Expo Go's "Enter URL manually" → `exp://localhost:8081`.

2. **Tunnels** — when LAN/USB unavailable:
   - Metro: `npx expo start --tunnel` (uses `*.exp.direct`, bundled).
   - API: `~/.local/bin/cloudflared tunnel --url http://localhost:3000` (gives `*.trycloudflare.com`). `localtunnel` is unreliable, prefer cloudflared. Static binary already at `~/.local/bin/cloudflared`.
   - Update `EXPO_PUBLIC_API_URL` in `.env` to the cloudflared URL each restart (URLs are ephemeral).

3. **Phone's own hotspot** — laptop joins phone hotspot, hotspot usually doesn't isolate, then plain LAN works.

## Known Gotchas

- **`expo-notifications` red screen on launch in Expo Go (SDK 53+)**: remote push removed from Expo Go. Suppressed via `LogBox.ignoreLogs([...])` in `App.tsx`. For real push testing, build a dev client (`npx expo prebuild && npx expo run:android`).
- **Test file fails to load**: `apps/api/src/tests/matching.test.ts` has a top-level `await import` inside a `describe` callback — vitest transform error, suite shows 0 tests. Fix by moving import to module top or inside `it`/`beforeAll`.
- **Lint scripts broken**: both workspaces run `eslint src` but `eslint` + `@typescript-eslint/*` are not in any package.json. Add to root `devDependencies` if you want lint working.
- **SDK version mismatches**: keep deps aligned with SDK 54. Rerun `npx expo install --check` after any package upgrade.
