# Design Decisions

## Environment and Secrets

Runtime configuration is loaded through `ConfigModule` from the workspace root `.env`.
The committed `.env.example` contains the full variable list with placeholders only. The real
`.env` is ignored by Git and must stay local.

The core API validates required environment variables with `class-validator` during boot. This
prevents weak fallback secrets and missing infrastructure settings from being used silently.

## References vs Embedded Data

Members, CMS users, stocks, orders, transactions, and alerts are separate collections because they
are queried independently and updated by different workflows. Orders and transactions reference
members and stocks by ObjectId to avoid duplicating mutable member or stock profile fields.

Small immutable audit snapshots, such as the latest negative-balance alert member list, are embedded
inside the alert document because the dashboard reads that snapshot as one unit.

## Wallet Transaction Safety

Wallet balances keep the existing dollar field for response compatibility and add
`walletBalanceCents` as the cents-backed source for money movement. Deposits, withdrawals, manual
adjustments, buys, and sells update wallet state and transaction records inside MongoDB sessions.

Buy orders use a conditional wallet update with `walletBalanceCents >= totalAmountCents`, preventing
negative balances under concurrent buy requests.

Sell orders consume FIFO open buy lots by `remainingShares`. Partial sells leave the remaining shares
open instead of closing the entire original buy order.

## Payment Flow

`POST /wallet/deposit` creates a pending simulated payment transaction and returns a
`paymentReference` plus a callback signature for local testing. The wallet is not credited there.

`POST /wallet/deposit/confirm` represents the simulated payment provider callback. It verifies the
HMAC signature using `PAYMENT_SIMULATOR_SECRET`, then marks the transaction completed and credits the
wallet only when the callback status is `succeeded`.

## Notification Flow

The core API publishes domain events to Kafka topics. The notification service consumes those topics
and sends transactional email through Nodemailer. Events include OTP delivery, wallet credit, trade
confirmation, price alert, CMS provisioning, and withdrawal approval/rejection.

The core API also publishes `portfolio.updated` after buy and sell operations so dashboard consumers
can refresh portfolio totals without polling.

## Analytics Aggregation Strategy

Analytics endpoints use MongoDB aggregation pipelines instead of loading collections into memory.
AUM and sector allocation use current stock prices and open buy lots with positive `remainingShares`.
The admin summary combines member counts, pending withdrawal counts, month-over-month growth, and the
latest negative wallet balance snapshot.
