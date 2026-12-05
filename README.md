# CandleX V2 — Financial Charting & Market Analysis

**CandleX** is a web-based financial charting and market analysis platform designed to provide traders with a powerful, customizable environment for analysing financial markets.

Built around market data from OANDA, CandleX combines interactive financial charts, real-time price streaming, custom indicator development, historical market analysis, and personalized charting tools in a single platform.

V2 expands the original V1 charting experience into a more complete platform, introducing user authentication, persistent data storage, advanced charting capabilities, historical market replay, and improved application security.

---

## Live Deployment🚀

**Website:** https://candlex-v2.pages.dev/

---

## What's New in V2

- **Authentication:** User registration, sign-in, and personalized accounts.
- **PostgreSQL Integration:** Persistent storage for user data, preferences, indicators, layouts, and watchlists.
- **Live OANDA Streaming:** Real-time market price updates through WebSocket connections.
- **Historical Market Data:** Historical OHLC candle data across supported instruments and timeframes.
- **Watchlists & Redlist:** Create and manage personalized instrument lists.
- **Drawing Tools:** Interactive chart annotations and technical drawing utilities.
- **Custom Indicators:** Develop and execute custom indicators using JavaScript and TypeScript.
- **Rate Limiting & API Security:** Request validation, rate limiting, and backend security improvements.
- **Chart Layouts:** Save and manage personalized chart configurations.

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

## 💻 Running CandleX V-2 Locally

Follow these steps to run CandleX V-2 on your local machine.

### Prerequisites

- [Node.js](https://nodejs.org/) (v22 or later recommended)
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/pr7tik/CandleX.git
cd CandleX
```

### 2. Install Dependencies

From the project root, run:

```bash
npm install
```

### 3. Configure Environment Variables

Create your environment configuration using the example file:

```bash
cp .env.example .env
```

Configure the required environment variables in `.env`, including your OANDA API credentials and database connection details.

### 4. Start the Development Servers

CandleX uses separate frontend and backend development servers.

**Option 1: Two Terminals (Recommended)**

Open two terminals in the project root.

**Terminal 1 — Backend (Port 4000)**

```bash
npm run dev:backend
```

**Terminal 2 — Frontend (Port 5173)**

```bash
npm run dev:frontend
```

Once both servers are running, open:

**http://localhost:5173**

### 5. Stop the Development Servers

Press `Ctrl + C` in each terminal to stop the respective development server.

---

**Note:** The frontend and backend must both be running for the application to work correctly. Live market data and persistent user features also require valid API credentials and database configuration.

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



## Planned Features for V3

- **Improved User Interface:** Further refinement of the platform's design, responsiveness, and usability across different screen sizes and devices.
 
- **Mobile Application:** Dedicated mobile applications for Android.
 
- **Desktop Applications:** Native desktop applications for Windows and Linux, providing a dedicated CandleX experience.
  - **Windows:** Standalone Windows desktop application.
  - **Linux (Debian-based):** Packages such as `.deb` for Debian, Ubuntu, and compatible distributions.
  - **Linux (Arch-based):** Packages compatible with Arch Linux and Arch-based distributions such as .AppImage.
 
- **Community Ideas:** A community platform where users can publish, share, discuss, and explore trading ideas and market analysis.
 
- **Broker Integrations:** Connect supported brokerage accounts and place trades directly through CandleX.
 
- **Financial News:** Integrated financial news, economic updates, and market developments.
 
- **CandleX Demo Trading & Backtesting:** Introduce a built-in simulated trading environment that allows users to practise trading and test strategies without risking real money.
    The demo trading and backtesting environment will operate independently of real brokerage accounts and will not execute actual financial transactions.
  
- **Trade Journal & Portfolio Tracking (Under Consideration):** A dedicated workspace for recording trades, tracking investments, and analysing overall portfolio performance.
  - **Manual Trade Entry:** Manually record trades with instrument, entry price, exit price, position size, fees, dates, and other relevant details.
  - **Automatic Trade Imports:** Optionally connect supported brokers or their trading terminal(ex-MT5,MT4) to automatically import executed trades and investment transactions.
  - **Portfolio Overview:** Track holdings, open positions, account balances, and overall portfolio allocation.
  - **P&L Analytics:** Monitor realized and unrealized profit and loss, returns, win rate, and overall trading performance.
  - **Trade Journal & Analytics:** Review historical trades, maintain notes, attach screenshots, and analyse trading performance over time.

(This feature is under consideration for V3. Its final scope, supported integrations, and availability have not yet been confirmed)

---

## Disclaimer

CandleX is a financial charting and market analysis project. Market data is provided through third-party providers, including OANDA.

CandleX does not guarantee the accuracy or availability of third-party market data. The platform is intended for analysis and educational purposes and does not constitute financial advice.

---

## Author//🫩

**Pratik**

GitHub: https://github.com/pr7tik

**Project:** CandleX V2
