# CandleX V1 — Real-Time Market Analysis Terminal

<p align="center">
  <strong>A TradingView-inspired financial charting platform built for real-time market analysis.</strong>
</p>

<p align="center">
  <a href="https://candlex-v1.pages.dev/">Live Demo</a> •
  <a href="https://github.com/pr7tik/CandleX">GitHub Repository</a>
</p>

---

## Overview

**CandleX** is a web-based financial charting and technical-analysis platform designed to provide traders with a clean, interactive environment for analyzing financial markets.

Built with React, TypeScript, Node.js, WebSockets and TradingView Lightweight Charts, CandleX integrates with the OANDA v20 API to retrieve historical market data and stream live pricing updates.

CandleX V1 focuses on building the core charting experience, real-time market data infrastructure, interactive chart tools and a custom technical indicator engine.

> **Current release: CandleX V1 (Phases 1–6)**
>
> V1 establishes the core platform. Additional features, improvements and unfinished development items are being targeted for V2.

## Live Demo

**Try CandleX V1:**

https://candlex-v1.pages.dev/

The deployed application uses OANDA practice market data.

---

## V1 — Features (Phases 1–6)

### 1. Trading Terminal Interface
- TradingView-inspired dark interface.
- Interactive financial chart workspace.
- Instrument selection and watchlist.
- Customizable chart settings and themes.
- Multiple chart controls and timeframes.

### 2. OANDA Market Data Integration
- Integration with the OANDA v20 REST API.
- Historical candlestick data.
- Instrument catalogue.
- Support for practice and live API environments.
- Backend-side API credential management.

### 3. Real-Time Market Data
- WebSocket-based pricing updates.
- Shared OANDA pricing stream.
- Live candle updates.
- REST-based candle reconciliation.
- Real-time market data synchronization.

### 4. Multi-Timeframe Charting
- Nine supported timeframes.
- Interactive timeframe switching.
- Historical candle loading.
- Live updates across supported timeframes.
- Interactive watchlist.

### 5. Chart Drawing Engine
- Custom chart drawing functionality.
- Time-anchored and price-anchored drawings.
- Interactive chart primitives.
- Drawing and chart interaction controls.

### 6. Technical Indicator Engine
- Sandboxed Web Worker execution.
- Custom technical indicator engine.
- Built-in indicator library.
- Monaco Editor integration for custom indicator development.

---

## V2 — Development Roadmap

V2 will focus on expanding CandleX beyond its initial charting capabilities.

The following items represent the planned development backlog and may evolve as development progresses.

### Planned Features

| Feature | Planned improvements |
|---|---|
| User Authentication | Registration, login and secure sessions |
| Database Integration | PostgreSQL-backed persistent storage |
| Cloud Synchronization | Save and synchronize user preferences and chart layouts |
| Advanced Indicators | Expand the built-in indicator library |
| Custom Indicators | Improve custom indicator creation and management |
| Drawing Tools | Additional drawing tools and customization |
| Multi-Chart Layouts | Multiple charts in a single workspace |
| Alerts & Notifications | Configurable market price alerts |
| Watchlist Management | Persistent and customizable watchlists |
| Performance | Improved rendering and data synchronization |

### V2 Development Priorities

- **Account management:** Introduce user accounts and persistent preferences.
- **Workspace management:** Save chart configurations and layouts.
- **Advanced analysis:** Expand indicator and drawing capabilities.
- **User experience:** Improve terminal customization and usability.
- **Reliability:** Improve error handling, testing and real-time data stability.

### Current Development Status

- [x] V1 Phase 1 — Monorepo setup and charting interface
- [x] V1 Phase 2 — Backend and OANDA REST integration
- [x] V1 Phase 3 — WebSocket pricing stream
- [x] V1 Phase 4 — Multi-timeframe charting
- [x] V1 Phase 5 — Drawing engine
- [x] V1 Phase 6 — Technical indicator engine
- [ ] V2 — Advanced features and further development

*The V2 items are planned, not currently available in the V1 release.*

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Charting | TradingView Lightweight Charts v5 |
| Styling | Tailwind CSS v4 |
| State Management | Zustand |
| Code Editor | Monaco Editor |
| Backend | Node.js |
| API Framework | Express 5 |
| Real-Time Communication | WebSockets |
| Market Data | OANDA v20 API |
| Validation | Zod |
| Frontend Build Tool | Vite |
| Deployment | Cloudflare Pages |
| Backend Hosting | Render |
| Version Control | Git & GitHub |

---

## Project Architecture

CandleX uses a monorepo architecture with three main workspaces.

```text
CandleX/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   └── oanda/
│   │   ├── app.ts
│   │   └── index.ts
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── config/
│   │   ├── services/
│   │   ├── stores/
│   │   └── ...
│   └── package.json
│
├── shared/
│   └── src/
│
├── .env.example
├── package.json
├── package-lock.json
└── README.md
```

**Workspace responsibilities:**

- `frontend/` — User interface, chart rendering, chart tools and application state.
- `backend/` — REST API, OANDA integration and WebSocket server.
- `shared/` — Shared TypeScript types and interfaces.

---

## Running CandleX Locally

### Prerequisites

Install the following before starting:

- Node.js 22 or later
- npm 10 or later
- Git
- An OANDA account with API access (Practice environment recommended)

Check your installed versions:

```bash
node -v
npm -v
git --version
```

### 1. Clone the repository

```bash
git clone https://github.com/pr7tik/CandleX.git

cd CandleX
```

### 2. Install dependencies

Install dependencies for all workspaces:

```bash
npm install
```

### 3. Configure environment variables

Create your local backend environment file:

```bash
cp .env.example .env
```

Open `.env` and configure the following:

```env
NODE_ENV=development

PORT=4000

CORS_ORIGIN=http://localhost:5173

OANDA_ENV=practice

OANDA_API_TOKEN=your_oanda_api_token

OANDA_ACCOUNT_ID=your_oanda_account_id
```

**Getting OANDA API credentials:**

1. Create an account at https://www.oanda.com/
2. Open the OANDA Practice fxTrade portal.
3. Navigate to API Access.
4. Generate a Personal Access Token.
5. Copy your Practice Account ID.
6. Add both values to your `.env` file.

Never expose your OANDA API token in frontend code or commit your `.env` file to GitHub.

### 4. Configure the frontend

Create a frontend environment file:

```bash
touch frontend/.env.local
```

Add:

```env
VITE_API_BASE_URL=http://localhost:4000
VITE_WS_URL=ws://localhost:4000/ws
```

These variables connect the local frontend to the local backend.

### 5. Start CandleX

From the project root:

```bash
npm run dev
```

This starts both development servers concurrently.

| Service | Local URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:4000 |
| Backend Health | http://localhost:4000/api/health |
| OANDA Diagnostic | http://localhost:4000/api/health/oanda |

### 6. Verify the installation

Open the backend health endpoint:

```text
http://localhost:4000/api/health
```

Check OANDA authentication:

```text
http://localhost:4000/api/health/oanda?refresh=1
```

A successful OANDA connection should report:

```json
{
  "status": "VALID"
}
```

Open the frontend:

```text
http://localhost:5173
```

You should now be able to access the locally running CandleX terminal.

---

## Additional Development Commands

Run these commands from the project root.

**Type checking:**

```bash
npm run typecheck
```

**Production build:**

```bash
npm run build
```

**Start only the backend:**

```bash
npm run dev:backend
```

**Start only the frontend:**

```bash
npm run dev:frontend
```

---

## Deployment

CandleX V1 currently uses:

| Service | Platform |
|---|---|
| Frontend | Cloudflare Pages |
| Backend | Render |
| Market Data | OANDA Practice API |
| Source Code | GitHub |

Production frontend:

https://candlex-v1.pages.dev/

Production backend:

https://candlex-api.onrender.com/

---

## Security & Scope

- OANDA credentials are stored exclusively on the backend.
- API requests are handled through the backend.
- WebSocket communication is handled by the backend.
- Environment variables are used for sensitive configuration.
- The application is intended for market analysis and charting.

**Important:** CandleX is not a brokerage platform. It does not execute trades or handle deposits and withdrawals.

---

## Contributing

Contributions, bug reports and suggestions are welcome.

If you find an issue or have an idea for improving CandleX:

1. Fork the repository.
2. Create a new branch.
3. Implement your changes.
4. Submit a pull request.

For larger changes, please open an issue first to discuss the proposed implementation.

---

## License

License details will be added separately.

---

<p align="center">
  <strong>CandleX — Built for Market Analysis.</strong>
  <br>
  V1: The Foundation. V2: The Expansion.
</p>
