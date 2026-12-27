# Finlo

Personal multi-wallet expense tracker and monthly ledger built for Bangladesh MFS and bank cash-out workflows.

## Workspace Layout

- `packages/shared` — Shared Zod schemas, TypeScript domain types, and Bangladesh MFS/ATM charge defaults.
- `server` — Node.js, Express, TypeScript, Prisma (PostgreSQL), and Better Auth REST API.
- `mobile` — React Native (Expo Router), Redux Toolkit with RTK Query, NativeWind, and SecureStore.

## Local Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Copy environment templates and fill in real values:
   - `server/.env.example` -> `server/.env`
   - `mobile/.env.example` -> `mobile/.env`
3. Run Prisma client generation and database migrations:
   ```bash
   npm run prisma:generate -w @finlo/server
   npm run prisma:migrate -w @finlo/server
   ```
4. Start the API and mobile app:
   ```bash
   npm run dev:server
   npm run dev:mobile
   ```
