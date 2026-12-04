# CandleX V2 — Financial Charting & Market Analysis

**CandleX** is a web-based financial charting and market analysis platform designed to provide traders with a powerful, customizable environment for analysing financial markets.

Built around market data from OANDA, CandleX combines interactive financial charts, real-time price streaming, custom indicator development, historical market analysis, and personalized charting tools in a single platform.

V2 expands the original V1 charting experience into a more complete platform, introducing user authentication, persistent data storage, advanced charting capabilities, historical market replay, and improved application security.

---

## Live Deployment

**Website:** https://candlex-v1.pages.dev/

---

## What's New in V2

CandleX V2 introduces several major improvements:

- **Authentication:** User registration, sign-in, and personalized accounts.
- **PostgreSQL Integration:** Persistent storage for user data, preferences, indicators, layouts, and watchlists.
- **Live OANDA Streaming:** Real-time market price updates through WebSocket connections.
- **Historical Market Data:** Historical OHLC candle data across supported instruments and timeframes.
- **Watchlists & Redlist:** Create and manage personalized instrument lists.
- **Drawing Tools:** Interactive chart annotations and technical drawing utilities.
- **Custom Indicators:** Develop and execute custom indicators using JavaScript and TypeScript.
- **Rate Limiting & API Security:** Request validation, rate limiting, and backend security improvements.
- **Chart Layouts:** Save and manage personalized chart configurations.
- **Bar Replay:** Analyse historical market movements using replay functionality.
- **Improved Rendering:** Better chart rendering, price synchronization, and data handling.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL (Neon) |
| Market Data | OANDA API |
| Real-time Communication | WebSockets |
| Indicator Development | JavaScript / TypeScript |
| Code Editor | Monaco Editor |
| Frontend Hosting | Cloudflare Pages |
| Backend Hosting | Render |
| Database Hosting | Neon PostgreSQL |

---

## Project Structure

```text
CandleX V-2/
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   │   ├── authService.ts
│   │   │   └── devAuthFallback.ts
│   │   ├── config/
│   │   │   ├── env.ts
│   │   │   └── logger.ts
│   │   ├── db/
│   │   │   ├── migrations/
│   │   │   │   ├── 001_initial_schema.sql
│   │   │   │   └── 002_userid_and_avatar.sql
│   │   │   ├── migrate.ts
│   │   │   └── pool.ts
│   │   ├── middleware/
│   │   │   ├── authMiddleware.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── rateLimiter.ts
│   │   │   └── validate.ts
│   │   ├── oanda/
│   │   │   ├── candleAggregator.ts
│   │   │   ├── historicalService.ts
│   │   │   ├── instrumentService.ts
│   │   │   ├── mockData.ts
│   │   │   ├── oandaClient.ts
│   │   │   ├── pricingStream.ts
│   │   │   ├── quotesService.ts
│   │   │   └── reconciler.ts
│   │   ├── repositories/
│   │   │   ├── devWorkspaceFallback.ts
│   │   │   ├── indicatorRepo.ts
│   │   │   ├── layoutRepo.ts
│   │   │   ├── settingsRepo.ts
│   │   │   ├── userRepo.ts
│   │   │   └── watchlistRepo.ts
│   │   ├── routes/
│   │   │   ├── authRoutes.ts
│   │   │   ├── healthRoutes.ts
│   │   │   ├── indicatorRoutes.ts
│   │   │   ├── layoutRoutes.ts
│   │   │   ├── marketRoutes.ts
│   │   │   ├── settingsRoutes.ts
│   │   │   └── watchlistRoutes.ts
│   │   ├── ws/
│   │   │   ├── subscriptionHub.ts
│   │   │   └── wsServer.ts
│   │   ├── app.ts
│   │   └── index.ts
│   ├── tests/
│   │   ├── marketPhase2.test.ts
│   │   ├── phase7Auth.test.ts
│   │   ├── phase7Workspace.test.ts
│   │   ├── quotesPhase4.test.ts
│   │   └── streamingPhase3.test.ts
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── public/
│   │   ├── assets/
│   │   │   ├── CandleX CX Monogram Logo.png
│   │   │   ├── candlex-logo.png
│   │   │   └── CandleX_Main_Logo.png
│   │   └── home/
│   │       ├── app.js
│   │       ├── index.html
│   │       └── styles.css
│   ├── src/
│   │   ├── chart/
│   │   │   ├── primitives/
│   │   │   │   ├── ArrowPrimitive.ts
│   │   │   │   ├── BaseDrawingPrimitive.ts
│   │   │   │   ├── CircleEllipsePrimitive.ts
│   │   │   │   ├── coordinateUtils.ts
│   │   │   │   ├── createDrawingPrimitive.ts
│   │   │   │   ├── FibExtensionPrimitive.ts
│   │   │   │   ├── FibRetracementPrimitive.ts
│   │   │   │   ├── FreehandStrokePrimitive.ts
│   │   │   │   ├── MeasurePrimitive.ts
│   │   │   │   ├── PathPrimitive.ts
│   │   │   │   ├── PositionPrimitive.ts
│   │   │   │   ├── RectanglePrimitive.ts
│   │   │   │   ├── TextAnnotationPrimitive.ts
│   │   │   │   ├── TrendlinePrimitive.ts
│   │   │   │   └── VerticalLinePrimitive.ts
│   │   │   ├── ChartCanvas.tsx
│   │   │   ├── DrawingManager.ts
│   │   │   ├── IndicatorRenderer.ts
│   │   │   ├── measureStats.ts
│   │   │   ├── priceScaleZoom.ts
│   │   │   └── seriesAdapter.ts
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   │   ├── AuthModal.tsx
│   │   │   │   ├── LayoutMenu.tsx
│   │   │   │   ├── ProfileAvatarModal.tsx
│   │   │   │   └── ProfileMenu.tsx
│   │   │   ├── chart/
│   │   │   │   ├── ChartSettingsModal.tsx
│   │   │   │   ├── DrawingObjectsPopover.tsx
│   │   │   │   ├── DrawingToolbarFloating.tsx
│   │   │   │   ├── OhlcHud.tsx
│   │   │   │   ├── QuickToolsBar.tsx
│   │   │   │   ├── ReplayBarFloating.tsx
│   │   │   │   └── TextAnnotationEditor.tsx
│   │   │   ├── common/
│   │   │   │   └── ColorPalettePopover.tsx
│   │   │   ├── home/
│   │   │   │   ├── HeroSection.tsx
│   │   │   │   ├── HomeNavbar.tsx
│   │   │   │   ├── HomePage.tsx
│   │   │   │   ├── MarketSummarySection.tsx
│   │   │   │   └── SuperchartsShowcase.tsx
│   │   │   ├── icons/
│   │   │   │   ├── DrawingIcons.tsx
│   │   │   │   └── InstrumentIcons.tsx
│   │   │   ├── indicators/
│   │   │   │   ├── IndicatorEditorModal.tsx
│   │   │   │   ├── IndicatorLegend.tsx
│   │   │   │   └── IndicatorModal.tsx
│   │   │   ├── layout/
│   │   │   │   ├── BottomStatusBar.tsx
│   │   │   │   ├── LeftToolbar.tsx
│   │   │   │   ├── RightSidebar.tsx
│   │   │   │   ├── TerminalShell.tsx
│   │   │   │   └── TopToolbar.tsx
│   │   │   └── watchlist/
│   │   │       ├── InstrumentSearchModal.tsx
│   │   │       └── WatchlistPanel.tsx
│   │   ├── indicators/
│   │   │   ├── library/
│   │   │   │   ├── atr.ts
│   │   │   │   ├── bollingerBands.ts
│   │   │   │   ├── ema.ts
│   │   │   │   ├── index.ts
│   │   │   │   ├── macd.ts
│   │   │   │   ├── rsi.ts
│   │   │   │   ├── sma.ts
│   │   │   │   ├── stochastic.ts
│   │   │   │   ├── supertrend.ts
│   │   │   │   ├── vwap.ts
│   │   │   │   └── wma.ts
│   │   │   ├── pinescript/
│   │   │   ├── apiDeclaration.ts
│   │   │   ├── compiler.ts
│   │   │   ├── evaluator.ts
│   │   │   ├── indicatorService.ts
│   │   │   ├── indicatorWorker.ts
│   │   │   └── monacoSetup.ts
│   │   ├── services/
│   │   │   ├── apiClient.ts
│   │   │   └── wsClient.ts
│   │   ├── stores/
│   │   │   ├── useChartStore.ts
│   │   │   ├── useDrawingStore.ts
│   │   │   ├── useIndicatorStore.ts
│   │   │   ├── useLayoutStore.ts
│   │   │   ├── useMarketStore.ts
│   │   │   ├── useReplayStore.ts
│   │   │   └── useWatchlistStore.ts
│   │   ├── utils/
│   │   │   └── avatars.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── tests/
│   │   ├── drawingPhase5.test.ts
│   │   ├── indicatorsPhase6.test.ts
│   │   ├── layoutStorePhase7.test.ts
│   │   ├── magnetMode.test.ts
│   │   ├── measureStats.test.ts
│   │   ├── priceScaleZoom.test.ts
│   │   ├── quickToolsAndNewDrawings.test.ts
│   │   └── replayStore.test.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── shared/
│   ├── src/
│   │   ├── constants/
│   │   │   ├── instruments.ts
│   │   │   └── timeframes.ts
│   │   ├── types/
│   │   │   ├── chart.ts
│   │   │   ├── drawing.ts
│   │   │   ├── health.ts
│   │   │   ├── indicator.ts
│   │   │   ├── layout.ts
│   │   │   ├── market.ts
│   │   │   ├── watchlist.ts
│   │   │   └── ws.ts
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
│
├── docs/
├── .env
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

## Running Locally

Follow these steps to run CandleX V2 on your local machine.

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) (22 or later recommended)
- npm
- [Git](https://git-scm.com/)
- A PostgreSQL database (Neon or a local PostgreSQL instance)
- An OANDA API account and API token

### 1. Clone the Repository

```bash
git clone https://github.com/pr7tik/CandleX.git
```

Navigate into the project directory:

```bash
cd CandleX
```

### 2. Install Dependencies

Install the root dependencies:

```bash
npm install
```

Install the dependencies for the individual packages if they are not installed through the root workspace:

```bash
cd backend && npm install
cd ../frontend && npm install
cd ../shared && npm install
cd ..
```

### 3. Configure Environment Variables

Create your local environment configuration using the provided example:

```bash
cp .env.example .env
```

Configure the required environment variables for:

- OANDA API credentials and environment.
- PostgreSQL connection string.
- Backend server configuration.
- Frontend API endpoint.
- CORS allowed origins.
- Authentication and session security.

Refer to `.env.example` and the backend environment configuration for the exact variable names and required values.

Never commit your actual `.env` file, database credentials, or API tokens to GitHub.

### 4. Configure the Database

Create a PostgreSQL database using Neon or a local PostgreSQL installation.

Add the database connection string to your environment configuration.

Run the database migrations using the migration script configured in the backend package:

```bash
cd backend
npm run
```

Check the available scripts and execute the configured migration command for `src/db/migrate.ts`.

### 5. Start the Backend

Open a terminal in the backend directory:

```bash
cd backend
npm run dev
```

### 6. Start the Frontend

Open another terminal:

```bash
cd frontend
npm run dev
```

The frontend will display the local development URL provided by Vite, usually:

```text
http://localhost:5173
```

Keep both the frontend and backend development servers running while using the application.

Ensure the frontend API and WebSocket configuration point to your local backend.

---

## Deployment Architecture

CandleX V2 uses a separate frontend, backend, and database deployment architecture.

| Service | Platform |
|---|---|
| Frontend | Cloudflare Pages |
| Backend API | Render |
| Database | Neon PostgreSQL |
| Market Data Provider | OANDA |

---

## Development Roadmap

CandleX is being developed across multiple versions.

| Version | Focus |
|---|---|
| V1 | Foundation and initial charting experience |
| V2 | Advanced charting, authentication, database integration, live streaming, and historical market analysis |
| V3 | Community features, broker integrations, financial news, and improved user experience |

### Planned Features for V3

The following capabilities are planned for future development:

- **Improved User Interface:** Further refinement of the platform's design and usability.
- **Community Ideas:** A community platform where users can publish, share, and explore trading ideas and market analysis.
- **Broker Integrations:** Connect supported brokerage accounts and place trades directly through CandleX.
- **Financial News:** Integrated financial news and market updates.

These features are part of the future development roadmap and are not included in the current V2 scope.

---

## Disclaimer

CandleX is a financial charting and market analysis project. Market data is provided through third-party services, including OANDA.

CandleX does not guarantee the accuracy or availability of third-party market data. The platform is intended for analysis and educational purposes and does not constitute financial advice.

---

## Author

**Pratik**

GitHub: https://github.com/pr7tik

**Project:** CandleX V2
