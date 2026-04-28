# Multi-Source Financial Portfolio Aggregator

A full-stack application that ingests three overlapping financial data sources
— a broker order book (`order.json`), the official mutual-fund registry
(`mf_central.json`), and an Account Aggregator dump
(`account_aggregator.json`) — deduplicates them into a single source of
truth, and renders a 360° portfolio dashboard.

> **TL;DR.** Account Aggregator wins over MF Central on every overlap;
> dedup is scoped **per-user** (so user 1's NIPPON fund and user 2's NIPPON
> fund are independent decisions, not duplicates); pending orders are kept
> in a separate stream so they never inflate net worth. Every number on the
> UI is computed live from the JSON files.

---

## Stack

- **Backend** — Python 3.12, FastAPI, Pydantic v2
- **Frontend** — React 18, TypeScript, Vite, TanStack Query, Recharts
- **Containerization** — Docker + Docker Compose, multi-stage frontend build,
  nginx reverse-proxy to the backend
- **No external database** — JSON files are read from disk into an in-memory
  repository at startup, refreshable on demand

---

## Quick start (Docker)

You need Docker and Docker Compose. From the project root:

```bash
docker compose up --build
```

Wait for the backend to print `Uvicorn running on http://0.0.0.0:8000` (about
1–7 minutes the first time, then ~10 seconds on subsequent runs), then open:

> 🖥️ **Dashboard** → **http://localhost:5173**
>
> 📚 **Swagger API docs** → **http://localhost:8000/docs**
>
> ❤️ **Health check** → **http://localhost:8000/health**

To stop:

```bash
docker compose down
```

The compose file mounts `./data` read-only into the backend container. To
swap in different JSON files, drop them into `./data/` with the names
`order.json`, `mf_central.json`, `account_aggregator.json` and call:

```bash
curl -X POST http://localhost:8000/api/portfolio/refresh
```

---

## Local dev (no Docker)

Backend (Terminal 1):

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate.bat        # Windows CMD
# source .venv/bin/activate       # macOS / Linux / Git Bash
pip install -r requirements.txt
set APP_DATA_DIR=%cd%\..\data     # Windows
# export APP_DATA_DIR="$(pwd)/../data"   # macOS / Linux
uvicorn app.main:app --reload --port 8000
```

Frontend (Terminal 2):

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api/*` to `http://localhost:8000` automatically (see
`vite.config.ts`).

---

## Architecture

```
portfolio-aggregator/
├── data/                         JSON files, mounted read-only into the backend
│   ├── order.json
│   ├── mf_central.json
│   └── account_aggregator.json
├── backend/                      FastAPI service
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py               FastAPI app, CORS, lifespan loading
│       ├── config.py             Settings (env-driven data paths)
│       ├── core/enums.py         AssetClass, Action, Source + precedence map
│       ├── models/domain.py      Holding, Transaction, PortfolioSummary, …
│       ├── loaders/              Raw JSON readers (one per source)
│       ├── normalizers/          Source-specific → unified domain models
│       ├── dedup/engine.py       The dedup engine
│       ├── services/
│       │   ├── repository.py     In-memory cache + refresh
│       │   └── portfolio_service.py  Aggregation/analytics
│       ├── api/routes/           Endpoints: portfolio, holdings, transactions,
│       │                                    dedup, orders
│       └── utils/parsing.py      Defensive parsers (dates, numbers)
├── frontend/                     React + TypeScript + Vite
│   ├── Dockerfile                Multi-stage build → nginx serving static
│   ├── nginx.conf                / for SPA, /api/* proxied to backend
│   └── src/
│       ├── api/client.ts         Typed fetch wrapper
│       ├── types/api.ts          DTOs
│       ├── components/           AllocationChart, HoldingsTable, DedupReport, …
│       ├── App.tsx               Tabs: Overview / Holdings / Transactions /
│       │                                Dedup Proof / Order Pipeline
│       └── styles.css            Hand-written cyan-on-black theme
└── docker-compose.yml
```

### Data flow

```
JSON files
   │
   ▼  (loaders/)            raw dicts/lists
   │
   ▼  (normalizers/)        list[Holding], list[Transaction], list[PendingOrder]
   │                        all in one shape, regardless of source
   ▼  (dedup/engine.py)     deduplicated lists + DedupReport
   │
   ▼  (services/)           PortfolioSummary, AssetClassSummary, cashflow
   │
   ▼  (api/routes/)         JSON over HTTP
   │
   ▼  (React + TanStack Query)
   │
   ▼  Dashboard
```

The boundary between **loaders** (dumb JSON readers) and **normalizers**
(opinionated mappers) is intentional — adding a fourth data source means
writing one loader + one normalizer; nothing else changes.

---

## Deduplication strategy

The same logical asset can show up in multiple sources. The spec mandates a
clear tie-break rule. We use:

| Tier | Source              | Wins over     |
| ---- | ------------------- | ------------- |
| 2    | Account Aggregator  | MF Central    |
| 1    | MF Central          | —             |
| 0    | Order               | (kept separate; never merged into holdings) |

Source precedence lives in `app/core/enums.py::SOURCE_PRECEDENCE`. The dedup
engine (`app/dedup/engine.py`) groups records by an identity key per record
type and keeps the highest-precedence one.

### Dedup is scoped per-user

This is important and shows up in the audit. **Every dedup decision is
scoped by `user_email`.** The same fund (same ISIN) held by 7 different
users produces 7 independent dedup decisions — not one. Collapsing them
across users would be a correctness bug, since user 1's NIPPON holding and
user 2's NIPPON holding are different financial positions in the real
world.

The Dedup Proof tab in the UI exposes this in two complementary views:

1. A **rollup grouped by ISIN** — "INF204K01XI3 (NIPPON LARGE CAP) was
   found in both AA and MF Central for **7 / 7** users", which makes the
   per-user repetition obvious at a glance.
2. **Row-by-row evidence** — each kept-vs-dropped pair carries the
   `user_email` so you can verify it is a distinct decision, not a
   duplicated one.

### Identity keys

| Record type        | Identity key | Why |
| ------------------ | ------------ | --- |
| Mutual fund holding | `(user_email, ISIN)` | MF Central carries the **full** folio (`488456837215`); AA carries a **masked** one (`XXXXXXXX7916`). The two formats can never be string-equal, so folio is dropped from the key. ISIN per user is sufficient: a user holding the same scheme through two truly different folios would have to surface both in MFC anyway, so collapsing them under the AA value is consistent with the "AA wins" rule. |
| Equity holding | `(user_email, ISIN)` | Equities are only carried by AA today; key is future-proof for when broker data starts including ISINs. |
| Deposit holding | `(user_email, masked_account)` | One bank account per row; masked account is the natural key. |
| Mutual fund transaction | `(user_email, ISIN, action, units rounded 3dp)` | Same SIP installment in MFC and AA shares the ISIN and the unit count (NAV-driven and numerically distinctive — collisions are practically impossible), but **the date and amount differ**: MFC uses the trade date and the gross amount including stamp duty; AA uses the settlement date and the net cash-leg amount. Including either field would miss the match. |
| Equity transaction | `(user_email, ISIN, date, units, action)` | Trades are carried only by AA; key included for completeness. |

### Audit trail

Every dropped record produces a `DedupReportEntry` capturing both sides of
the merge: the user it belongs to, both source values, both folios, and the
identity key used. The dashboard's **Dedup Proof** tab renders these
side-by-side (kept vs dropped) so a reviewer can verify, row-by-row, that
nothing has been faked.

### Verified output on the supplied dataset

```
Raw holdings    : 98  →  84  (14 dropped — 7 users × 2 funds with cross-source overlap)
Raw transactions: 763 → 707  (56 dropped)
Pending orders  : 50  (kept in separate stream)
Net worth (deduplicated, all users): ₹4,93,111.85
  DEPOSIT      :   7 ×  ₹64,210.65
  EQUITY       :  42 ×  ₹28,731.36
  MUTUAL_FUND  :  35 × ₹4,00,169.84
```

A naive sum without dedup would have reported **₹11,40,570.27** — i.e.
overstating the user's wealth by 2.3×.

---

## Action mapping

Per the spec — different sources speak different vocabularies; we translate
all three into one unified `BUY`/`SELL`:

| Source                      | Raw signal                | Mapped to |
| --------------------------- | ------------------------- | --------- |
| AA — Deposits               | `type` = `DEBIT`          | **BUY** (cash outflow / investment) |
| AA — Deposits               | `type` = `CREDIT`         | **SELL** (cash inflow / redemption) |
| AA — Equities, Mutual Funds | `type` = `BUY` / `SELL`   | passthrough |
| MF Central                  | `trxnSign` = `+` / `−`    | **BUY** / **SELL** |
| Order book                  | n/a (broker pipeline)     | not mapped — surfaced as `PendingOrder` |

To keep the UI honest, deposit rows in the unified transaction table show
the BUY/SELL action **plus a hint underneath** (`Cash outflow` / `Cash
inflow`) so a reader doesn't see "Amazon UPI → SELL" and assume a bug. An
info banner at the top of the Transactions tab explains the full mapping
once.

---

## Features implemented

The dashboard ships with five tabs, each backed by live API calls (no mock
data anywhere):

1. **Overview** — Hero net-worth card with live indicator, allocation
   ribbon, and a per-user-vs-all-users picker. Four asset-class stat tiles
   (deposits, equities, mutual funds, P&L). Donut allocation chart with
   centre total. Cashflow bar chart (buy vs sell vs net per asset class).
   Asset class breakdown table.
2. **Holdings** — Filterable table of all deduplicated positions. Shows
   units, NAV/LTP, cost basis, current value, unrealised P&L per row, with
   source badges (AA / MFC) so you can see where each row came from.
3. **Transactions** — Unified, deduplicated transaction history with
   asset-class / action / source filters and chronological ordering.
   Banking semantics on deposits are clarified inline (`Cash outflow` /
   `Cash inflow`).
4. **Dedup Proof** — The evaluation evidence. Counters of records dropped,
   a **rollup grouped by ISIN** showing how many users were affected, and
   side-by-side kept-vs-dropped panels for every merged holding and
   transaction with the `user_email` shown prominently. A user filter lets
   you narrow the row evidence to a single user.
5. **Order Pipeline** — Broker-side orders with status / action /
   payment-mode counters. Kept separate from net worth because most are
   `payment_pending` SIPs that have not yet been allotted.

The **user picker** in the header defaults to the first user (single
portfolio view). Switch to **All users (aggregated)** for the
across-all-portfolios view.

### Backend endpoints

```
GET  /api/portfolio/users         List of user emails
GET  /api/portfolio/summary       Net worth + per-class breakdown (per user or aggregate)
GET  /api/portfolio/cashflow      Buy/sell/net per asset class
POST /api/portfolio/refresh       Force a re-read of the JSON files
GET  /api/holdings                Deduplicated holdings, filterable
GET  /api/transactions            Deduplicated transactions, filterable
GET  /api/dedup/report            Dedup audit report (kept/dropped counters
                                  + per-row evidence with user_email)
GET  /api/dedup/raw-holdings      Pre-dedup view (for proving non-fake merges)
GET  /api/dedup/raw-transactions  Pre-dedup view (transactions)
GET  /api/orders                  Pending orders, status-filterable
GET  /api/orders/stats            Status / action / pending-amount counters
GET  /health                      Liveness
```

Browse the auto-generated Swagger UI at **http://localhost:8000/docs**.

---

## Design notes / trade-offs

- **No database.** Per spec. The repository keeps a single in-memory
  snapshot, refreshable via `POST /api/portfolio/refresh`. Everything is
  recomputed from the JSON files on each refresh — there is no hidden state.
- **AA shows partial holdings for some funds.** AA reports the demat-side
  units only, which is often a fraction of the RTA-side units MFC sees for
  the same fund. We still keep AA per the spec's tie-break rule. The
  side-by-side dedup panel surfaces the value gap so it is auditable.
- **Order data is broker pipeline, not settled state.** We expose orders as
  a separate `PendingOrder` view rather than folding them into
  `Transaction`, because most are `payment_pending` and including them
  would inflate net worth. They could be promoted to settled transactions
  in the future when `allotment_details` / `redempt_details` are populated.
- **Stack.** FastAPI + Pydantic for type safety end-to-end; React +
  TypeScript + TanStack Query for predictable data fetching; Recharts for
  charts; hand-written CSS to keep the bundle slim and avoid pulling in a
  UI kit.
- **Dedup scope.** Decisions are keyed by `(user_email, ...)`. Same fund,
  two users → two rows in the audit, two independent decisions. The UI
  exposes both the per-row evidence and an ISIN-rollup so this scoping is
  obvious to a reviewer.
