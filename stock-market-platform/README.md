# Stock Market Platform

A production-grade Stock Market Platform built with **NestJS** + **MongoDB**.

## Features

- **Member Auth** — Registration with age validation, OTP email verification, JWT login
- **Wallet** — Deposits, withdrawals (48h hold + CMS review), manual adjustments, full transaction history
- **Stocks** — Catalogue with price history, price alerts triggered on update
- **Orders** — Market buy/sell with real-time wallet debit/credit, portfolio view, P&L tracking
- **Analytics** — Trading volume, top stocks, AUM, active members, sector allocation (raw aggregation pipelines)
- **CMS** — Roles: Administrator, Analyst, Support Agent; member management, withdrawal queue, CMS user provisioning
- **Email Notifications** — OTP, wallet credit, trade confirmation, price alert, CMS provisioning (via Nodemailer)

## Project Structure

```
src/
├── auth/              # Registration, OTP, login (member + CMS)
├── members/           # Member profiles, suspend/reinstate
├── stocks/            # Stock catalogue, price history
├── orders/            # Buy/sell orders, portfolio
├── wallet/            # Deposits, withdrawals, transactions
├── notifications/     # Email service, price alerts
├── analytics/         # All analytics endpoints
├── cms/               # CMS user management
├── database/          # Seeder (seeds Omar as super-admin on boot)
├── common/
│   ├── guards/        # JwtAuthGuard, RolesGuard, MemberGuard
│   ├── interceptors/  # TransformInterceptor, LoggingInterceptor
│   ├── filters/       # AllExceptionsFilter
│   ├── pipes/         # ParseObjectIdPipe
│   └── decorators/    # @CurrentUser, @Roles
├── types/             # Shared enums and interfaces
└── util/              # Pure utility functions
Documentation/
├── postman_collection.json
├── schemas/
└── seed-data/
```

## Setup

```bash
# 1. Install dependencies
npm install

# 2. From the workspace root, copy env and fill in your values
cd ..
cp .env.example .env

# 3. Start infrastructure from the workspace root
docker-compose up -d mongodb zookeeper kafka

# 4. Start in development mode
cd stock-market-platform
npm run start:dev
```

## Environment Variables

See `.env.example` for all required variables with inline comments.

The API reads the workspace root `.env` via `envFilePath: '../.env'`. The real `.env` is ignored by
Git and must stay local.

## API Base URL

```
http://localhost:3000/api/v1
```

## CMS Super-Admin (Omar)

On first boot, the system seeds a super-admin using `ADMIN_EMAIL` and `ADMIN_DEFAULT_PASSWORD` env vars.

## Payment, Wallet Safety, and Events

Deposits use a simulated provider flow. `POST /wallet/deposit` creates a pending transaction and
returns a payment reference. `POST /wallet/deposit/confirm` verifies the callback signature and only
then credits the wallet.

Wallet movements and order writes use MongoDB transactions and cents-backed balance fields.
After buy/sell execution, the API publishes `portfolio.updated` for dashboard consumers.

For live email testing, use a real recipient email such as `shipitweblb@gmail.com`. Placeholder
`@example.com` addresses are only for static examples and will bounce.

## Commit Convention

```
feat(auth): add OTP verification
fix(wallet): prevent negative balance
chore: update dependencies
refactor(orders): extract order validation into service
```
