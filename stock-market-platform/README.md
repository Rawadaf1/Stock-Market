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
├── controllers/       # HTTP controllers grouped in one layer
├── services/          # Business logic services grouped in one layer
├── modules/           # NestJS feature modules and provider wiring
├── schemas/           # Mongoose schemas grouped by domain
├── dto/               # Request/query DTOs grouped by domain
├── guards/            # JwtAuthGuard, RolesGuard, MemberGuard, auth strategy
├── decorators/        # @CurrentUser, @Roles
├── interceptors/      # Transform, logging, request timeout
├── filters/           # AllExceptionsFilter
├── pipes/             # ParseObjectIdPipe
├── kafka/             # Kafka producer module, service, event contracts
├── config/            # Environment validation
├── database/          # Seeder (seeds Omar as super-admin on boot)
├── types/             # Shared enums and interfaces
└── utils/             # Pure utility functions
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

## Commit Convention

```
feat(auth): add OTP verification
fix(wallet): prevent negative balance
chore: update dependencies
refactor(orders): extract order validation into service
```
