# Stock Market Kafka Workspace

This workspace contains a NestJS stock-market platform and a standalone Kafka notification consumer.

## Architecture

```text
stock-market-kafka/
├── stock-market-platform/      # Main NestJS HTTP API
├── notification-service/       # NestJS Kafka consumer for notifications
├── docker-compose.yml          # Local infrastructure and optional app containers
└── .env                        # Local and Docker environment values
```

The recommended development setup is hybrid:

- Docker runs infrastructure dependencies: MongoDB, Zookeeper, and Kafka.
- The NestJS services run locally with `npm run start:dev`.

This keeps reloads and debugging fast while still giving the services real Kafka and MongoDB dependencies.

## Recommended Development Workflow

Before starting services, create a local environment file from the safe placeholder template:

```bash
cp .env.example .env
```

The real `.env` is local-only and ignored by Git. Do not commit real mail, JWT, admin, or payment
secrets.

### Step 1: Start Infrastructure

From the workspace root:

```bash
docker-compose up -d mongodb zookeeper kafka
```

MongoDB is configured as a single-node replica set so wallet and order writes can use MongoDB
transactions.

This starts:

- `mongodb` on `${MONGODB_PORT:-27017}`
- `zookeeper` on `${ZOOKEEPER_PORT:-2181}`
- `kafka` on `${KAFKA_PORT:-9092}`

MongoDB data is persisted in the `mongo_data` Docker volume.

### Step 2: Run the Main API Locally

```bash
cd stock-market-platform
npm install
npm run start:dev
```

The API runs at:

```text
http://localhost:3000/api/v1
```

For local development it reads:

```text
MONGODB_URI=mongodb://localhost:27017/stock-market
KAFKA_BROKERS=localhost:9092
```

### Step 3: Run the Notification Service Locally

In a second terminal:

```bash
cd notification-service
npm install
npm run start:dev
```

The notification service connects to Kafka using:

```text
KAFKA_BROKERS=localhost:9092
```

## Why Hybrid Development

Hybrid development is preferred for this project because:

- Docker keeps MongoDB, Kafka, and Zookeeper consistent across machines.
- Local NestJS processes provide faster TypeScript reloads.
- Local debugging is simpler because Node processes run directly on the host.
- Docker networking remains available for production-like testing when needed.

## Optional Full Docker Stack

The app containers are still available for production-like testing, but they are not part of the default development workflow.

Run the full Dockerized stack with:

```bash
docker-compose --profile apps up -d
```

This starts the infrastructure plus:

- `core-service`
- `notification-service`

Inside Docker, the app containers use:

```text
MONGODB_DOCKER_URI=mongodb://mongodb:27017/stock-market
KAFKA_DOCKER_BROKERS=kafka:29092
```

## Useful Docker Commands

```bash
docker-compose ps
docker logs kafka
docker logs mongodb
docker exec mongodb mongosh
docker exec kafka kafka-topics --bootstrap-server localhost:9092 --list
```

## Build Checks

```bash
cd stock-market-platform
npm run build

cd ../notification-service
npm run build
```

## Payment and Events

Deposits use a simulated payment-provider callback. `POST /wallet/deposit` creates a pending payment,
and `POST /wallet/deposit/confirm` credits the wallet only after a signed successful callback.

Buy and sell operations publish a Kafka `portfolio.updated` event for dashboard consumers.
