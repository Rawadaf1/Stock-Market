# MongoDB Schemas

## members
```json
{
  "fullName": "Adam Smith",
  "email": "shipitweblb@gmail.com",
  "nationalId": "LB12345678",
  "dateOfBirth": "1995-06-15T00:00:00.000Z",
  "password": "<bcrypt-hashed>",
  "isEmailVerified": true,
  "otp": null,
  "otpCreatedAt": null,
  "walletBalance": 2500.00,
  "walletBalanceCents": 250000,
  "lastDepositAt": "2026-01-01T00:00:00.000Z",
  "status": "active",
  "suspensionReason": null,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## member_audits
```json
{
  "memberId": "<ObjectId ref members>",
  "action": "suspended",
  "reason": "Suspected fraudulent activity",
  "processedBy": "<ObjectId ref cms_users>",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## cms_users
```json
{
  "fullName": "Omar — Super Admin",
  "email": "omar@stockmarket.com",
  "password": "<bcrypt-hashed>",
  "role": "administrator",
  "isActive": true,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## stocks
```json
{
  "ticker": "AAPL",
  "companyName": "Apple Inc.",
  "sector": "Technology",
  "currentPrice": 182.63,
  "description": "Apple Inc. designs and manufactures consumer electronics.",
  "isListed": true,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## price_histories
```json
{
  "stockId": "<ObjectId ref stocks>",
  "price": 182.63,
  "recordedAt": "2026-01-01T00:00:00.000Z",
  "createdAt": "2026-01-01T00:00:00.000Z"
}
```

## orders
```json
{
  "memberId": "<ObjectId ref members>",
  "stockId": "<ObjectId ref stocks>",
  "type": "buy",
  "status": "open",
  "shares": 10,
  "remainingShares": 10,
  "pricePerShare": 182.63,
  "pricePerShareCents": 18263,
  "totalAmount": 1826.30,
  "totalAmountCents": 182630,
  "profitLoss": null,
  "profitLossCents": null,
  "avgBuyPrice": null,
  "avgBuyPriceCents": null,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## transactions
```json
{
  "memberId": "<ObjectId ref members>",
  "type": "deposit",
  "status": "completed",
  "amount": 1000.00,
  "amountCents": 100000,
  "note": "Wallet deposit",
  "paymentReference": "sim_123456",
  "reviewedAt": "2026-01-01T00:00:00.000Z",
  "orderId": null,
  "processedBy": null,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## price_alerts
```json
{
  "memberId": "<ObjectId ref members>",
  "stockId": "<ObjectId ref stocks>",
  "targetPrice": 200.00,
  "triggered": false,
  "triggeredAt": null,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## negative_balance_alerts
```json
{
  "key": "latest",
  "refreshedAt": "2026-01-01T00:00:00.000Z",
  "count": 1,
  "members": [
    {
      "memberId": "<ObjectId ref members>",
      "fullName": "Adam Smith",
      "email": "shipitweblb@gmail.com",
      "walletBalance": -25.00,
      "walletBalanceCents": -2500
    }
  ],
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

## Indexes Summary

| Collection       | Index                                  |
|------------------|----------------------------------------|
| members          | email (unique), nationalId (unique), status, walletBalanceCents |
| member_audits    | memberId+createdAt, action+createdAt |
| cms_users        | email (unique), role                   |
| stocks           | ticker (unique), sector, isListed      |
| price_histories  | stockId + recordedAt (compound)        |
| orders           | memberId+status, memberId+stockId+status, stockId+createdAt, type+createdAt |
| transactions     | memberId+type, memberId+createdAt, status+type, paymentReference+status |
| price_alerts     | stockId+triggered                      |
| negative_balance_alerts | key (unique)                    |
