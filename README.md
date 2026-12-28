# Finlo

Personal multi-wallet expense tracker and monthly ledger built for Bangladesh MFS and bank cash-out workflows.

## Workspace Layout

- `packages/shared` — Shared Zod schemas, TypeScript domain types, and Bangladesh MFS/ATM charge calculator.
- `server` — Node.js, Express, TypeScript, Prisma (PostgreSQL), Better Auth, and multi-provider LLM router API.
- `mobile` — React Native (Expo Router), Redux Toolkit with RTK Query, NativeWind, SecureStore, and EAS APK build config.

## Local Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Copy environment templates and fill in real values:
   - `server/.env.example` -> `server/.env`
   - `mobile/.env.example` -> `mobile/.env`
3. Build shared types, generate Prisma client, and run database migrations:
   ```bash
   npm run build -w @finlo/shared
   npm run prisma:generate -w @finlo/server
   npm run prisma:migrate -w @finlo/server
   ```
4. Start the API and mobile app:
   ```bash
   npm run dev:server
   npm run dev:mobile
   ```

## Verification

```bash
npm run build
npm run typecheck
npm test
```

## Android APK Build (EAS Free Tier)

```bash
cd mobile
npx eas-cli build -p android --profile preview
```
