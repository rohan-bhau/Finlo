# Finlo

Personal multi-wallet expense tracker and monthly ledger built for everyday money management in Bangladesh — tracking Cash, bKash, Bank Account, Nagad, and Rocket balances with automatic cash-out charge calculation, monthly carry-forward, budgets, and voice-enabled finance coaching.

## Live & Downloads

- **Android APK:** [Latest Release](https://github.com/rohan-bhau/Finlo/releases/latest)
- **Web & iOS PWA:** [finlo-nine.vercel.app](https://finlo-nine.vercel.app) (on iPhone Safari, tap Share -> Add to Home Screen)
- **API Health:** [finlo-rqpb.onrender.com/health](https://finlo-rqpb.onrender.com/health)

## Key Features

- **Multi-Wallet Ledger:** Track Cash, bKash, Bank Account, Nagad, Rocket, and custom wallets separately with instant optimistic updates and client-side filtering.
- **Bangladesh MFS & ATM Charge Engine:** Automatically computes cash-out and withdrawal charges in integer paisa and creates a linked expense entry with a ready description:
  - bKash Priyo Agent (`13.95 BDT/1k` up to `50,000 BDT/month`, auto-splitting excess to Normal Agent `18.50 BDT/1k`) and Partner ATM (`14.90 BDT/1k`)
  - Nagad App (`12.99 BDT/1k`) and USSD/Islamic (`15.00 BDT/1k`)
  - Rocket Agent (`16.70 BDT/1k`) and DBBL ATM (`9.00 BDT/1k`)
  - Bank Own ATM (`0 BDT`) and Other-Bank NPSB ATM (`15 BDT` for first 5 withdrawals/month, then `30 BDT`)
- **Monthly Cycle & 3-Day Grace Lock:** Remaining wallet balances automatically carry forward into the new month as Opening Balance. Previous months stay editable for the first 3 days of the new month (propagating balance deltas live) and lock permanently on Day 4 as read-only archive cards.
- **Fast Daily Entry:** Quick Repeat suggestions from recent spending, category preset description chips, and custom income sources.
- **Monthly Budgets & Live Alerts:** Overall and category-wise spending caps with real-time in-app alerts for 80%/100% budget thresholds, bKash Priyo quota, NPSB ATM tiers, and closing grace windows.
- **Voice & Chat Finance Coach:** Natural Banglish/English chat and voice-to-text entry backed by a multi-provider free LLM router and Whisper transcription. All ledger mutations are draft-only and require explicit user confirmation (supports up to 8 ordered multi-wallet actions with one-tap Confirm All).
- **Real File Exports:** Download filtered monthly or full-history reports as formatted Excel workbooks (`.xlsx`), UTF-8 CSV (`.csv`), or JSON (`.json`).
- **Authentication & Security:** Email + password with mandatory 6-digit Login OTP, native Google Sign-In on Android APK and Web/iOS PWA, persistent sessions with active device management, strict Zod validation, idempotency keys, and server-side ownership checks.
- **Display Customization:** Light and Dark themes, adjustable display text size slider, and responsive mobile-first web layout.

## Tech Stack

- **Mobile & Web:** React Native, Expo (SDK 58), Expo Router, TypeScript, Redux Toolkit & RTK Query, NativeWind (Tailwind CSS), React Native Reanimated, Lucide Icons
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL (Neon), Better Auth, Nodemailer, Zod, Helmet, Pino
- **Shared Package:** Monorepo `@finlo/shared` with shared Zod schemas, DTOs, and integer-paisa charge calculator
- **Deployment:** Render (API), Neon (PostgreSQL), EAS Build + GitHub Releases (Android APK), Vercel (Web & iOS PWA)

## Workspace Layout

- `packages/shared` — Shared Zod schemas, TypeScript domain types, and Bangladesh MFS/ATM charge calculator.
- `server` — Express REST API, Prisma schema/migrations, auth/OTP, Excel workbook builder, and Finance Coach service.
- `mobile` — Expo Router app for Android, iOS, and Web PWA, Redux store, and EAS build configuration.

## Local Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Copy environment templates and fill in your credentials:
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

## Production Builds

**Android APK (EAS):**
```bash
cd mobile
npx eas-cli build --profile production --platform android
```

**Web / iOS PWA (Vercel):**
```bash
cd mobile
EXPO_PUBLIC_API_URL="https://your-api-url" EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="your-web-client-id" npx expo export --platform web
npx vercel --prod
```
