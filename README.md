# Custom TradingView-Style Charting Platform

A web-based financial charting and technical-analysis terminal powered by TradingView Lightweight Charts v5, React, TypeScript, Node.js, WebSockets, PostgreSQL (Prisma), and the OANDA v20 API.

> **Scope Notice:** This is a market-analysis and charting platform only. Order execution, brokerage actions, deposits, and withdrawals are intentionally excluded.

## Development Roadmap

- [x] **Phase 1:** Monorepo setup, TradingView-style dark terminal UI, clean static candlestick chart (sample data)
- [ ] **Phase 2:** Node.js/Express backend, OANDA v20 REST client, real historical candles & instrument catalog
- [ ] **Phase 3:** Shared OANDA pricing stream, WebSockets, live candle updates & authoritative REST reconciliation
- [ ] **Phase 4:** Full 9-timeframe live syncing, interactive watchlist, theme & chart settings
- [ ] **Phase 5:** Custom time/price-anchored drawing engine (Lightweight Charts Primitives)
- [ ] **Phase 6:** Sandboxed Web Worker custom indicator engine, built-in indicator library & Monaco Editor
- [ ] **Phase 7:** PostgreSQL + Prisma 7 schema, user auth, saved layouts & full persistence
- [ ] **Phase 8:** Testing, performance optimization & deployment guide

## Prerequisites

- **Node.js 22+** (`node -v`)
- **npm 10+** (`npm -v`)

## Quick Start (Phase 1)

```bash
# 1. Install all workspace dependencies
npm install

# 2. Verify TypeScript types
npm run typecheck

# 3. Start the frontend development server
npm run dev