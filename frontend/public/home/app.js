(() => {
  'use strict';

  function markPageReady() {
    if (document.body.classList.contains('is-ready')) return;
    document.body.classList.add('is-ready');
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'CANDLEX_HOME_READY' }, window.location.origin);
    }
  }

  // Always guarantee preloader clears even if external fonts/assets stall
  window.setTimeout(markPageReady, 600);

  const AUTH_TOKEN_KEY = 'candlex.authToken.v1';
  const AUTH_USER_KEY = 'candlex.authUser.v1';

  const MARKETS = [
    {
      id: 'EUR_USD',
      name: 'EUR/USD',
      ticker: 'EURUSD',
      badge: 'EU',
      color: '#2962ff',
      decimals: 5,
      price: '—',
      unit: 'USD',
      delta: '—',
      up: true,
    },
    {
      id: 'XAU_USD',
      name: 'Gold Spot',
      ticker: 'XAUUSD',
      badge: 'Au',
      color: '#f59e0b',
      decimals: 2,
      price: '—',
      unit: 'USD',
      delta: '—',
      up: true,
    },
    {
      id: 'USD_JPY',
      name: 'USD/JPY',
      ticker: 'USDJPY',
      badge: 'JP',
      color: '#f97316',
      decimals: 3,
      price: '—',
      unit: 'JPY',
      delta: '—',
      up: true,
    },
    {
      id: 'GBP_USD',
      name: 'GBP/USD',
      ticker: 'GBPUSD',
      badge: 'GB',
      color: '#6366f1',
      decimals: 5,
      price: '—',
      unit: 'USD',
      delta: '—',
      up: true,
    },
    {
      id: 'SPX500_USD',
      name: 'S&P 500',
      ticker: 'SP500',
      badge: '500',
      color: '#e11d48',
      decimals: 2,
      price: '—',
      unit: 'PTS',
      delta: '—',
      up: true,
    },
    {
      id: 'NAS100_USD',
      name: 'Nasdaq 100',
      ticker: 'NASDAQ',
      badge: '100',
      color: '#0ea5e9',
      decimals: 2,
      price: '—',
      unit: 'PTS',
      delta: '—',
      up: true,
    },
  ];

  const EXTRA_INSTRUMENTS = {
    XAG_USD: { id: 'XAG_USD', name: 'Silver Spot', decimals: 3, unit: 'USD' },
    US30_USD: { id: 'US30_USD', name: 'Dow Jones 30', decimals: 1, unit: 'PTS' },
  };

  const LIVE_QUOTES = new Map();
  const LIVE_SPARKLINES = new Map();

  function formatInstrumentPrice(instrumentId, value) {
    if (!Number.isFinite(value)) return '—';
    const meta = MARKETS.find((m) => m.id === instrumentId) || EXTRA_INSTRUMENTS[instrumentId];
    const decimals = meta ? meta.decimals : value < 10 ? 5 : 2;
    if (value >= 100 || decimals <= 2) {
      return value.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    }
    return value.toFixed(decimals);
  }

  function formatDeltaPct(changePercent) {
    if (!Number.isFinite(changePercent)) return '—';
    return `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`;
  }

  function resolveApiBaseUrl() {
    try {
      const fromQuery = new URLSearchParams(window.location.search).get('apiBase');
      if (fromQuery && /^https?:\/\/[^/\s]+/i.test(fromQuery.trim())) {
        return fromQuery.trim().replace(/\/+$/, '');
      }
    } catch {
      // Ignore query parsing errors
    }

    const fromRuntime =
      window.__CANDLEX_CONFIG__ && typeof window.__CANDLEX_CONFIG__.apiBaseUrl === 'string'
        ? window.__CANDLEX_CONFIG__.apiBaseUrl.trim().replace(/\/+$/, '')
        : '';
    if (fromRuntime && /^https?:\/\/[^/\s]+/i.test(fromRuntime)) {
      return fromRuntime;
    }

    const port = window.location.port;
    if (port && port !== '5173' && port !== '4000') {
      return 'http://127.0.0.1:4000';
    }
    return '';
  }

  const API_BASE_URL = resolveApiBaseUrl();

  function apiUrl(path) {
    return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
  }

  function resolveWsUrl() {
    const explicitWs =
      window.__CANDLEX_CONFIG__ && typeof window.__CANDLEX_CONFIG__.wsUrl === 'string'
        ? window.__CANDLEX_CONFIG__.wsUrl.trim().replace(/\/+$/, '')
        : '';
    if (explicitWs && /^wss?:\/\/[^/\s]+/i.test(explicitWs)) {
      return explicitWs.endsWith('/ws') ? explicitWs : `${explicitWs}/ws`;
    }
    if (API_BASE_URL) {
      return `${API_BASE_URL.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://')}/ws`;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  function getStoredToken() {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveAuthSession(token, user) {
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage errors
    }
  }

  function generateSeries(base, amp, count, seed, isUp, rangeScale = 1) {
    const pts = [];
    let val = base;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const wave =
        Math.sin(i * 0.24 + seed) * 0.45 +
        Math.cos(i * 0.11 + seed * 1.7) * 0.35 +
        Math.sin(i * 0.57 + seed * 0.5) * 0.2;
      const drift = (isUp ? 1 : -1) * t * amp * 0.85 * rangeScale;
      val = base + drift + wave * amp * 0.45 * rangeScale;
      pts.push(val);
    }
    return pts;
  }

  /* =========================================================
     0. Sliding Dual-Card Auth & Open Charts (Accessible Anytime)
     ========================================================= */
  const navActions = document.getElementById('navActions');
  const heroCtaBtn = document.getElementById('heroCtaBtn');

  const authModal = document.getElementById('authModal');
  const authBackdrop = document.getElementById('authBackdrop');
  const authCard = document.getElementById('authCard');
  const authCloseBtn = document.getElementById('authCloseBtn');

  const slideToSignupBtn = document.getElementById('slideToSignupBtn');
  const slideToSigninBtn = document.getElementById('slideToSigninBtn');
  const mobileToSignup = document.getElementById('mobileToSignup');
  const mobileToSignin = document.getElementById('mobileToSignin');

  const loginForm = document.getElementById('loginForm');
  const loginUserId = document.getElementById('loginUserId');
  const loginPassword = document.getElementById('loginPassword');
  const loginError = document.getElementById('loginError');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  const registerForm = document.getElementById('registerForm');
  const registerUserId = document.getElementById('registerUserId');
  const registerPassword = document.getElementById('registerPassword');
  const registerError = document.getElementById('registerError');
  const registerSubmitBtn = document.getElementById('registerSubmitBtn');

  let currentUser = getStoredUser();

  function presetAvatarGradient(avatarUrl) {
    switch (avatarUrl) {
      case 'preset:emerald': return 'linear-gradient(135deg,#059669,#34d399)';
      case 'preset:amber': return 'linear-gradient(135deg,#d97706,#fbbf24)';
      case 'preset:violet': return 'linear-gradient(135deg,#7c3aed,#c084fc)';
      case 'preset:crimson': return 'linear-gradient(135deg,#e11d48,#fb7185)';
      default: return 'linear-gradient(135deg,#2563eb,#38bdf8)';
    }
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeImageDataUrl(url) {
    if (typeof url !== 'string') return null;
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url) ? url : null;
  }

  function renderAuthUI() {
    if (!navActions) return;
    const signedIn = Boolean(currentUser && getStoredToken());

    if (signedIn && currentUser) {
      const safeUserId = escapeHtml(currentUser.userId || 'User');
      const safeAvatarDataUrl = sanitizeImageDataUrl(currentUser.avatarUrl);
      const initials = escapeHtml(String(currentUser.userId || 'U').slice(0, 2).toUpperCase());
      const avatarHtml = safeAvatarDataUrl
        ? `<img src="${safeAvatarDataUrl}" alt="${safeUserId}" class="nav-user-avatar" />`
        : `<span class="nav-user-avatar" style="display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;background:${presetAvatarGradient(currentUser.avatarUrl)}">${initials}</span>`;

      navActions.innerHTML = `
        <button type="button" class="nav-user-chip" id="navProfileChip">
          ${avatarHtml}
          <span>${safeUserId}</span>
        </button>
        <button type="button" class="btn-pill btn-pill--sm btn-glow" id="navOpenChartsBtn">
          <span>Launch Terminal</span>
        </button>
      `;
      document.getElementById('navProfileChip')?.addEventListener('click', () => enterTerminal());
      document.getElementById('navOpenChartsBtn')?.addEventListener('click', () => enterTerminal());
    } else {
      navActions.innerHTML = `
        <button type="button" class="btn-nav-ghost" id="navSignInBtn"><span>Sign in</span></button>
        <button type="button" class="btn-pill btn-pill--sm btn-glow" id="navGetStartedBtn">
          <span>Get started</span>
        </button>
      `;
      document.getElementById('navSignInBtn')?.addEventListener('click', () => openAuthModal('login'));
      document.getElementById('navGetStartedBtn')?.addEventListener('click', () => openAuthModal('register'));
    }
  }

  function setAuthCardMode(mode) {
    const isSignup = mode === 'register';
    authCard.classList.toggle('is-signup', isSignup);
    loginError.hidden = true;
    registerError.hidden = true;
    setTimeout(() => {
      if (isSignup) registerUserId.focus();
      else loginUserId.focus();
    }, 220);
  }

  function openAuthModal(mode = 'login') {
    authModal.hidden = false;
    setAuthCardMode(mode);
  }

  function closeAuthModal() {
    authModal.hidden = true;
  }

  // Open Terminal cleanly in the current full-size window on XAUUSD 1D by default (signed in OR guest!)
  function enterTerminal(instrument = 'XAU_USD', timeframe = '1D') {
    const query = `?terminal=1&instrument=${encodeURIComponent(instrument)}&timeframe=${encodeURIComponent(timeframe)}`;

    // When embedded inside the CandleX shell iframe on the same origin, navigate
    // the top-level desktop window directly instead of spawning a narrow popup.
    try {
      if (window.top && window.top !== window && window.top.location.origin === window.location.origin) {
        const targetUrl = `${window.top.location.origin}/${query}`;
        if (window.top.location.href === targetUrl) {
          window.top.location.reload();
        } else {
          window.top.location.assign(targetUrl);
        }
        return;
      }
    } catch {
      // Cross-origin frame fallback
    }

    const targetUrl =
      window.location.port && window.location.port !== '5173'
        ? `http://localhost:5173/${query}`
        : `${window.location.origin}/${query}`;

    window.location.assign(targetUrl);
  }

  async function verifyExistingToken() {
    const token = getStoredToken();
    if (!token) {
      renderAuthUI();
      return;
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await fetch(apiUrl('/api/auth/me'), {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (res.status === 401 || res.status === 403) {
        throw new Error('Session expired');
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data?.user) {
        currentUser = data.user;
        saveAuthSession(token, data.user);
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'Session expired') {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        currentUser = null;
      }
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
    renderAuthUI();
  }

  slideToSignupBtn?.addEventListener('click', () => setAuthCardMode('register'));
  slideToSigninBtn?.addEventListener('click', () => setAuthCardMode('login'));
  mobileToSignup?.addEventListener('click', () => setAuthCardMode('register'));
  mobileToSignin?.addEventListener('click', () => setAuthCardMode('login'));

  authBackdrop.addEventListener('click', closeAuthModal);
  authCloseBtn.addEventListener('click', closeAuthModal);

  heroCtaBtn?.addEventListener('click', () => enterTerminal('XAU_USD', '1D'));
  document.querySelectorAll('[data-enter-terminal]').forEach((el) => {
    el.addEventListener('click', () => enterTerminal('XAU_USD', '1D'));
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = loginUserId.value.trim();
    const password = loginPassword.value;
    if (!userId || !password) return;

    loginError.hidden = true;
    loginSubmitBtn.disabled = true;
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Sign in failed (${res.status})`);

      saveAuthSession(body.token, body.user);
      currentUser = body.user;
      renderAuthUI();
      closeAuthModal();
      enterTerminal();
    } catch (err) {
      loginError.textContent = err instanceof Error ? err.message : 'Sign in failed.';
      loginError.hidden = false;
    } finally {
      loginSubmitBtn.disabled = false;
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = registerUserId.value.trim();
    const password = registerPassword.value;
    if (!userId || !password) return;

    registerError.hidden = true;
    registerSubmitBtn.disabled = true;
    try {
      const res = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Sign up failed (${res.status})`);

      saveAuthSession(body.token, body.user);
      currentUser = body.user;
      renderAuthUI();
      closeAuthModal();
      enterTerminal();
    } catch (err) {
      registerError.textContent = err instanceof Error ? err.message : 'Sign up failed.';
      registerError.hidden = false;
    } finally {
      registerSubmitBtn.disabled = false;
    }
  });

  renderAuthUI();
  void verifyExistingToken();

  /* =========================================================
     1. Navbar Scroll, Light-Sheet & Cursor Glow
     ========================================================= */
  const navbar = document.getElementById('navbar');
  const lightSheet = document.getElementById('market-summary');

  function updateNavbarState() {
    const y = window.scrollY;
    navbar.classList.toggle('is-scrolled', y > 24);
    const sheetTop = lightSheet.getBoundingClientRect().top;
    navbar.classList.toggle('is-light', sheetTop <= 62);
  }

  window.addEventListener('scroll', updateNavbarState, { passive: true });
  updateNavbarState();

  /* =========================================================
     2. Scroll Reveal Observer
     ========================================================= */
  const revealEls = document.querySelectorAll('.reveal-up, .reveal-scale');
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14, rootMargin: '0px 0px -40px 0px' },
  );
  revealEls.forEach((el) => revealObserver.observe(el));

  /* =========================================================
     3. Hero 3D Spinning Planet Horizon Canvas
     ========================================================= */
  const heroCanvas = document.getElementById('heroCanvas');
  const heroCtx = heroCanvas.getContext('2d');
  let heroW = 0;
  let heroH = 0;
  let stars = [];
  let globeHubs = [];
  let globeDust = [];
  let globePatches = [];
  let globeChartArcs = [];
  let mouseX = 0.5;
  let mouseY = 0.5;

  function buildGlobeData() {
    // Rich, dense metropolitan city-light hubs across longitudes (wraps 360 deg as planet spins)
    const hubCenters = [
      { lat: 1.06, lon: -1.45, weight: 1.2 },
      { lat: 1.13, lon: -1.12, weight: 1.0 },
      { lat: 1.02, lon: -0.78, weight: 0.9 },
      { lat: 1.15, lon: -0.42, weight: 1.3 },
      { lat: 1.0, lon: -0.18, weight: 1.1 },
      { lat: 1.18, lon: 0.14, weight: 1.35 },
      { lat: 1.05, lon: 0.44, weight: 1.15 },
      { lat: 1.12, lon: 0.72, weight: 0.95 },
      { lat: 0.97, lon: 1.02, weight: 1.25 },
      { lat: 1.15, lon: 1.32, weight: 1.1 },
      { lat: 1.03, lon: 1.65, weight: 1.3 },
      { lat: 1.17, lon: 1.98, weight: 1.0 },
      { lat: 1.07, lon: 2.28, weight: 1.2 },
      { lat: 1.19, lon: 2.62, weight: 1.05 },
      { lat: 0.95, lon: 2.95, weight: 1.15 },
      { lat: 1.09, lon: -2.95, weight: 1.1 },
      { lat: 1.01, lon: -2.55, weight: 1.25 },
      { lat: 1.14, lon: -2.15, weight: 0.95 },
      { lat: 0.96, lon: -1.82, weight: 1.1 },
      { lat: 1.21, lon: -0.02, weight: 0.85 },
      { lat: 0.89, lon: 0.62, weight: 0.9 },
      { lat: 0.91, lon: -1.18, weight: 0.85 },
      { lat: 1.22, lon: 1.48, weight: 0.9 },
      { lat: 0.88, lon: 2.1, weight: 0.95 },
    ];

    globeHubs = [];
    for (const h of hubCenters) {
      globeHubs.push({
        lat: h.lat,
        lon: h.lon,
        glow: 1.15 * h.weight,
        size: 2.6 * h.weight,
        alpha: 0.95,
      });
      const subCount = Math.round(22 * h.weight);
      for (let k = 0; k < subCount; k++) {
        const spreadLat = (Math.random() - 0.5) * 0.19;
        const spreadLon = (Math.random() - 0.5) * 0.32;
        globeHubs.push({
          lat: h.lat + spreadLat,
          lon: h.lon + spreadLon,
          glow: k < 5 ? 0.6 : 0,
          size: 0.65 + Math.random() * 1.55,
          alpha: 0.28 + Math.random() * 0.68,
        });
      }
    }

    // Dense coastal/inland scattered night lights
    globeDust = Array.from({ length: 340 }, () => ({
      lat: 0.74 + Math.random() * 0.72,
      lon: Math.random() * Math.PI * 2,
      size: 0.45 + Math.random() * 1.25,
      alpha: 0.18 + Math.random() * 0.55,
    }));

    // Layered landmass & atmospheric cloud-band highlights
    globePatches = Array.from({ length: 34 }, (_, i) => ({
      lat: 0.82 + (i % 6) * 0.1,
      lon: (i / 34) * Math.PI * 2 + (i % 3) * 0.12,
      r: 85 + (i % 4) * 38,
      tone:
        i % 3 === 0
          ? 'rgba(56, 189, 248, 0.065)'
          : i % 3 === 1
            ? 'rgba(186, 230, 253, 0.05)'
            : 'rgba(255, 196, 138, 0.038)',
    }));

    // Glowing 3D market chart traces etched over the rotating globe
    const arcSpecs = [
      { baseLat: 1.01, startLon: -1.1, spanLon: 0.75, color: 'rgba(139, 92, 246, 0.72)', seed: 1.1 },
      { baseLat: 1.08, startLon: 0.2, spanLon: 0.72, color: 'rgba(56, 189, 248, 0.7)', seed: 2.7 },
      { baseLat: 0.96, startLon: 1.55, spanLon: 0.74, color: 'rgba(236, 72, 153, 0.65)', seed: 4.3 },
      { baseLat: 1.12, startLon: -2.5, spanLon: 0.68, color: 'rgba(99, 102, 241, 0.68)', seed: 5.9 },
      { baseLat: 0.92, startLon: -0.35, spanLon: 0.65, color: 'rgba(52, 211, 153, 0.55)', seed: 7.4 },
      { baseLat: 1.15, startLon: 2.35, spanLon: 0.7, color: 'rgba(251, 191, 36, 0.55)', seed: 8.8 },
    ];
    globeChartArcs = arcSpecs.map((spec) => {
      const pts = [];
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wiggle =
          Math.sin(i * 0.85 + spec.seed) * 0.026 +
          Math.cos(i * 1.85 + spec.seed) * 0.015;
        pts.push({
          lat: spec.baseLat + t * 0.14 + wiggle,
          lon: spec.startLon + t * spec.spanLon,
        });
      }
      return { pts, color: spec.color };
    });
  }

  function resizeHero() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    heroW = heroCanvas.clientWidth;
    heroH = heroCanvas.clientHeight;
    heroCanvas.width = heroW * dpr;
    heroCanvas.height = heroH * dpr;
    heroCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stars = Array.from({ length: 160 }, () => ({
      x: Math.random() * heroW,
      y: Math.random() * heroH * 0.8,
      r: Math.random() * 1.45 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.016,
      drift: (Math.random() - 0.5) * 0.03,
    }));

    if (!globeHubs.length) buildGlobeData();
  }

  window.addEventListener(
    'mousemove',
    (e) => {
      mouseX = e.clientX / Math.max(window.innerWidth, 1);
      mouseY = e.clientY / Math.max(window.innerHeight, 1);
      document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
      document.documentElement.style.setProperty('--my', `${e.clientY}px`);
    },
    { passive: true },
  );

  window.addEventListener('resize', resizeHero);
  resizeHero();

  // 3D spherical projection helper onto canvas screen coordinates
  function projectGlobe(lat, lon, cx, cy, radius, tiltX) {
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const x0 = radius * cosLat * Math.sin(lon);
    const y0 = -radius * sinLat;
    const z0 = radius * cosLat * Math.cos(lon);

    // Tilt forward toward viewer so polar curve creates TradingView's orbital horizon
    const cosT = Math.cos(tiltX);
    const sinT = Math.sin(tiltX);
    const y1 = y0 * cosT - z0 * sinT;
    const z1 = y0 * sinT + z0 * cosT;

    if (z1 <= -radius * 0.12) return null; // Far side of sphere
    return {
      x: cx + x0,
      y: cy + y1,
      z: z1,
      depth: Math.max(0, Math.min(1, z1 / radius)),
    };
  }

  let heroTick = 0;
  let spinAngle = 0.25;

  function renderHero() {
    heroTick += 1;
    spinAngle += 0.00065; // Slow, smooth continuous 3D Earth rotation
    heroCtx.clearRect(0, 0, heroW, heroH);

    const px = (mouseX - 0.5) * 18;
    const py = (mouseY - 0.5) * 9;

    // 1. Deep space drifting starfield
    for (const s of stars) {
      s.x = (s.x + s.drift + heroW) % heroW;
      const twinkle = 0.3 + 0.7 * Math.sin(heroTick * s.speed + s.phase);
      heroCtx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.65})`;
      heroCtx.beginPath();
      heroCtx.arc(s.x + px * 0.35, s.y + py * 0.35, s.r, 0, Math.PI * 2);
      heroCtx.fill();
    }

    // 2. Orbital 3D Sphere geometry
    const radius = Math.max(heroW * 1.18, 980);
    const cx = heroW * 0.5 + px * 0.35;
    const cy = heroH * 0.75 + radius + py * 0.2;
    const horizonTopY = cy - radius;
    const tiltX = 0.32;

    // 3. Sunrise volumetric solar flare behind horizon crest
    const flarePulse = 1 + Math.sin(heroTick * 0.02) * 0.045;
    const sunGrad = heroCtx.createRadialGradient(
      cx,
      horizonTopY - 12,
      3,
      cx,
      horizonTopY - 12,
      Math.min(heroW * 0.45, 500) * flarePulse,
    );
    sunGrad.addColorStop(0, 'rgba(255, 252, 244, 0.98)');
    sunGrad.addColorStop(0.1, 'rgba(255, 214, 165, 0.75)');
    sunGrad.addColorStop(0.28, 'rgba(249, 115, 22, 0.24)');
    sunGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    heroCtx.fillStyle = sunGrad;
    heroCtx.fillRect(0, 0, heroW, heroH);

    // Subtle horizontal lens flare streak
    const streakGrad = heroCtx.createLinearGradient(cx - 260, horizonTopY, cx + 260, horizonTopY);
    streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    streakGrad.addColorStop(0.5, 'rgba(255, 232, 200, 0.38)');
    streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    heroCtx.fillStyle = streakGrad;
    heroCtx.fillRect(cx - 260, horizonTopY - 14, 520, 4);

    // 4. Outer thick atmospheric blue halo
    const rimGrad = heroCtx.createRadialGradient(cx, cy, radius - 36, cx, cy, radius + 115);
    rimGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    rimGrad.addColorStop(0.32, 'rgba(37, 99, 235, 0.55)');
    rimGrad.addColorStop(0.52, 'rgba(56, 189, 248, 0.45)');
    rimGrad.addColorStop(0.75, 'rgba(29, 78, 216, 0.14)');
    rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    heroCtx.fillStyle = rimGrad;
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, radius + 115, Math.PI * 1.15, Math.PI * 1.85);
    heroCtx.fill();

    // 5. Planet body clipped to circle so rotating 3D features stay inside sphere
    heroCtx.save();
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    heroCtx.clip();

    const planetGrad = heroCtx.createLinearGradient(0, horizonTopY, 0, heroH);
    planetGrad.addColorStop(0, '#10284d');
    planetGrad.addColorStop(0.18, '#081226');
    planetGrad.addColorStop(0.55, '#03060f');
    planetGrad.addColorStop(1, '#000000');
    heroCtx.fillStyle = planetGrad;
    heroCtx.fillRect(0, horizonTopY, heroW, heroH - horizonTopY);

    // Subtle 3D latitude/longitude wireframe shimmer near horizon
    heroCtx.strokeStyle = 'rgba(96, 165, 250, 0.06)';
    heroCtx.lineWidth = 1;
    for (let m = 0; m < 12; m++) {
      const lon = (m / 12) * Math.PI * 2 + spinAngle;
      heroCtx.beginPath();
      let started = false;
      for (let lat = 0.72; lat <= 1.48; lat += 0.08) {
        const p = projectGlobe(lat, lon, cx, cy, radius, tiltX);
        if (!p || p.y > heroH + 20) continue;
        if (!started) {
          heroCtx.moveTo(p.x, p.y);
          started = true;
        } else {
          heroCtx.lineTo(p.x, p.y);
        }
      }
      heroCtx.stroke();
    }

    // Rotating 3D landmass / atmospheric cloud patches
    for (const patch of globePatches) {
      const p = projectGlobe(patch.lat, patch.lon + spinAngle, cx, cy, radius, tiltX);
      if (!p || p.y < horizonTopY - 20 || p.y > heroH + 40) continue;
      const rad = (patch.r || 110) * (0.55 + p.depth);
      const g = heroCtx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
      g.addColorStop(0, patch.tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      heroCtx.fillStyle = g;
      heroCtx.beginPath();
      heroCtx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      heroCtx.fill();
    }

    // Rotating 3D glowing market line traces wrapped onto sphere surface
    for (const arc of globeChartArcs) {
      const projected = arc.pts
        .map((pt) => projectGlobe(pt.lat, pt.lon + spinAngle, cx, cy, radius, tiltX))
        .filter(Boolean);
      if (projected.length < 2) continue;

      heroCtx.save();
      heroCtx.strokeStyle = arc.color;
      heroCtx.lineWidth = 1.6;
      heroCtx.shadowColor = arc.color;
      heroCtx.shadowBlur = 12;
      heroCtx.beginPath();
      projected.forEach((p, idx) => {
        if (idx === 0) heroCtx.moveTo(p.x, p.y);
        else heroCtx.lineTo(p.x, p.y);
      });
      heroCtx.stroke();
      heroCtx.restore();
    }

    // Rotating 3D City Lights (night-side golden hubs)
    for (const dot of globeDust) {
      const p = projectGlobe(dot.lat, dot.lon + spinAngle, cx, cy, radius, tiltX);
      if (!p || p.y > heroH) continue;
      const fade = Math.min(1, p.depth * 1.8);
      heroCtx.fillStyle = `rgba(255, 200, 130, ${dot.alpha * fade * 0.7})`;
      heroCtx.beginPath();
      heroCtx.arc(p.x, p.y, dot.size, 0, Math.PI * 2);
      heroCtx.fill();
    }

    for (const hub of globeHubs) {
      const p = projectGlobe(hub.lat, hub.lon + spinAngle, cx, cy, radius, tiltX);
      if (!p || p.y > heroH + 10) continue;
      const fade = Math.min(1, p.depth * 1.9);
      if (hub.glow > 0) {
        const hg = heroCtx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22 * hub.glow);
        hg.addColorStop(0, `rgba(255, 226, 175, ${0.5 * fade})`);
        hg.addColorStop(0.5, `rgba(245, 158, 11, ${0.18 * fade})`);
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        heroCtx.fillStyle = hg;
        heroCtx.beginPath();
        heroCtx.arc(p.x, p.y, 22 * hub.glow, 0, Math.PI * 2);
        heroCtx.fill();
      }
      heroCtx.fillStyle = `rgba(255, 214, 150, ${hub.alpha * fade})`;
      heroCtx.beginPath();
      heroCtx.arc(p.x, p.y, hub.size * (0.6 + fade * 0.5), 0, Math.PI * 2);
      heroCtx.fill();
    }

    // Inner atmospheric blue rim wash inside upper edge of globe
    const innerRim = heroCtx.createRadialGradient(cx, cy, radius - 45, cx, cy, radius);
    innerRim.addColorStop(0, 'rgba(14, 165, 233, 0)');
    innerRim.addColorStop(0.65, 'rgba(37, 99, 235, 0.25)');
    innerRim.addColorStop(1, 'rgba(186, 230, 253, 0.78)');
    heroCtx.fillStyle = innerRim;
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    heroCtx.fill();

    heroCtx.restore();

    // 6. Crisp bright sunrise rim highlight along outer edge
    const edgeGrad = heroCtx.createLinearGradient(cx - heroW * 0.4, horizonTopY, cx + heroW * 0.4, horizonTopY);
    edgeGrad.addColorStop(0, 'rgba(96, 165, 250, 0.25)');
    edgeGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.92)');
    edgeGrad.addColorStop(1, 'rgba(96, 165, 250, 0.25)');
    heroCtx.strokeStyle = edgeGrad;
    heroCtx.lineWidth = 2.2;
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, radius, Math.PI * 1.22, Math.PI * 1.78);
    heroCtx.stroke();

    requestAnimationFrame(renderHero);
  }
  renderHero();

  /* =========================================================
     4. Supercharts Showcase Live Preview Canvases
     ========================================================= */
  const primaryCanvas = document.getElementById('previewChartPrimary');
  const secondaryCanvas = document.getElementById('previewChartSecondary');
  const previewOhlc = document.getElementById('previewOhlc');

  function createShowcasePrng(seedNum) {
    let s = seedNum >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createShowcaseStream(config) {
    const rand = createShowcasePrng(config.seed);
    const candles = [];
    let price = config.startPrice;
    let trend = config.initialTrend;
    let ticksInBar = 0;

    function nextCandle(openPrice) {
      trend = trend * 0.65 + (rand() - 0.5) * 1.1;
      const shock = rand() > 0.85 ? (rand() - 0.45) * 2.4 : 0;
      const move = (trend + shock + (config.anchorPrice - openPrice) * config.reversion) * config.stepVol;
      const close = openPrice + move;
      const body = Math.abs(close - openPrice);
      const upperWick = ((rand() * 0.9 + 0.08) * config.stepVol + body * rand() * 0.25) * 0.75;
      const lowerWick = ((rand() * 0.9 + 0.08) * config.stepVol + body * rand() * 0.25) * 0.75;
      return {
        open: openPrice,
        close,
        high: Math.max(openPrice, close) + upperWick,
        low: Math.min(openPrice, close) - lowerWick,
      };
    }

    for (let i = 0; i < config.count; i++) {
      const c = nextCandle(price);
      candles.push(c);
      price = c.close;
    }

    return {
      candles,
      tick() {
        ticksInBar += 1;
        if (ticksInBar >= config.ticksPerBar) {
          ticksInBar = 0;
          const prev = candles[candles.length - 1];
          const open = prev.close;
          const nudge = (rand() - 0.48) * config.stepVol * 0.45;
          const close = open + nudge;
          candles.push({
            open,
            close,
            high: Math.max(open, close),
            low: Math.min(open, close),
          });
          if (candles.length > config.count) {
            candles.shift();
          }
          return;
        }

        const last = candles[candles.length - 1];
        const pull = (config.anchorPrice - last.close) * config.reversion * 0.35;
        const delta = ((rand() - 0.49) * 0.95 + pull) * config.stepVol * 0.55;
        last.close += delta;
        if (last.close > last.high) last.high = last.close;
        if (last.close < last.low) last.low = last.close;
      },
    };
  }

  const eurusdStream = createShowcaseStream({
    seed: 17429,
    count: 30,
    startPrice: 1.0835,
    anchorPrice: 1.0852,
    reversion: 0.14,
    stepVol: 0.0011,
    initialTrend: 0.45,
    ticksPerBar: 10,
  });

  const xauusdStream = createShowcaseStream({
    seed: 88317,
    count: 22,
    startPrice: 2634.0,
    anchorPrice: 2646.0,
    reversion: 0.12,
    stepVol: 3.4,
    initialTrend: -0.55,
    ticksPerBar: 8,
  });

  function drawShowcaseCandles(canvas, candles, isSecondary = false) {
    if (!canvas || !candles.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pure clean black background (zero grid/axis/indicator clutter)
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const minP = Math.min(...candles.map((c) => c.low));
    const maxP = Math.max(...candles.map((c) => c.high));
    const span = Math.max(maxP - minP, isSecondary ? 1 : 0.0005);
    const padTop = Math.round(h * 0.15);
    const padBottom = Math.round(h * 0.17);
    const usableH = Math.max(40, h - padTop - padBottom);
    const scaleY = (p) => padTop + ((maxP - p) / span) * usableH;

    // Leave generous empty breathing room on the right like the clean terminal view
    const padLeft = 12;
    const rightSpace = Math.round(w * 0.18);
    const plotW = Math.max(80, w - padLeft - rightSpace);
    const step = plotW / candles.length;
    const bodyW = Math.max(4, Math.min(11, Math.floor(step * 0.56)));

    // Minimalist crimson-red (bullish) & neutral slate-gray (bearish) candles
    candles.forEach((c, i) => {
      const centerX = Math.round(padLeft + i * step + step * 0.5);
      const wickX = centerX + 0.5;
      const up = c.close >= c.open;
      const col = up ? '#b42632' : '#787b86';

      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1;

      const yHigh = Math.round(scaleY(c.high)) + 0.5;
      const yLow = Math.round(scaleY(c.low)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(wickX, yHigh);
      ctx.lineTo(wickX, yLow);
      ctx.stroke();

      const yOpen = scaleY(c.open);
      const yClose = scaleY(c.close);
      const top = Math.round(Math.min(yOpen, yClose));
      const bodyH = Math.max(2, Math.round(Math.abs(yClose - yOpen)));
      const left = Math.round(centerX - bodyW / 2);
      ctx.fillRect(left, top, bodyW, bodyH);
    });

    // Subtle dotted horizontal line at live close price
    const last = candles[candles.length - 1];
    const lastY = Math.round(Math.max(8, Math.min(h - 8, scaleY(last.close)))) + 0.5;
    const lastUp = last.close >= last.open;
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = lastUp ? 'rgba(180, 38, 50, 0.58)' : 'rgba(120, 123, 134, 0.58)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, lastY);
    ctx.lineTo(w, lastY);
    ctx.stroke();
    ctx.restore();

    if (!isSecondary && previewOhlc) {
      previewOhlc.textContent = `O ${last.open.toFixed(4)} H ${last.high.toFixed(4)} L ${last.low.toFixed(4)} C ${last.close.toFixed(4)}`;
    }
  }

  function refreshShowcaseCharts() {
    drawShowcaseCandles(primaryCanvas, eurusdStream.candles, false);
    drawShowcaseCandles(secondaryCanvas, xauusdStream.candles, true);
  }
  window.addEventListener('resize', refreshShowcaseCharts);
  refreshShowcaseCharts();

  setInterval(() => {
    eurusdStream.tick();
    xauusdStream.tick();
    refreshShowcaseCharts();
  }, 200);

  /* =========================================================
     5. Market Summary Interactive Chart & List
     ========================================================= */
  const indicesList = document.getElementById('indicesList');
  const activeBadge = document.getElementById('activeBadge');
  const activeName = document.getElementById('activeName');
  const activeTicker = document.getElementById('activeTicker');
  const activePrice = document.getElementById('activePrice');
  const activeUnit = document.getElementById('activeUnit');
  const activeDelta = document.getElementById('activeDelta');

  const areaWrap = document.getElementById('areaChartWrap');
  const areaCanvas = document.getElementById('summaryAreaChart');
  const areaCtx = areaCanvas.getContext('2d');
  const tooltip = document.getElementById('chartTooltip');
  const tooltipPrice = document.getElementById('tooltipPrice');
  const tooltipTime = document.getElementById('tooltipTime');

  let activeMarket = MARKETS[0];
  let activeRange = '1D';
  let activeCandles = [];
  let hoverIdx = -1;
  let areaLoadNonce = 0;

  function applyLiveQuote(rawQuote) {
    if (!rawQuote || !rawQuote.instrument) return;
    const nextPrice = Number.isFinite(rawQuote.price) ? rawQuote.price : rawQuote.mid;
    if (!Number.isFinite(nextPrice)) return;

    const existing = LIVE_QUOTES.get(rawQuote.instrument);
    const prevClose = Number.isFinite(rawQuote.prevClose)
      ? rawQuote.prevClose
      : existing?.prevClose;

    let changePercent = Number.isFinite(rawQuote.changePercent)
      ? rawQuote.changePercent
      : undefined;
    if (!Number.isFinite(changePercent) && Number.isFinite(prevClose) && prevClose !== 0) {
      changePercent = ((nextPrice - prevClose) / prevClose) * 100;
    } else if (!Number.isFinite(changePercent)) {
      changePercent = existing?.changePercent;
    }

    const normalized = {
      ...existing,
      ...rawQuote,
      price: nextPrice,
      prevClose,
      changePercent,
    };
    LIVE_QUOTES.set(rawQuote.instrument, normalized);

    const hasPct = Number.isFinite(changePercent);
    const isUp = hasPct ? changePercent >= 0 : existing ? existing.changePercent >= 0 : true;

    const market = MARKETS.find((m) => m.id === rawQuote.instrument);
    if (market) {
      market.price = formatInstrumentPrice(rawQuote.instrument, nextPrice);
      if (hasPct) {
        market.delta = formatDeltaPct(changePercent);
        market.up = isUp;
      }
    }

    if (rawQuote.instrument === activeMarket.id) {
      activePrice.textContent = formatInstrumentPrice(rawQuote.instrument, nextPrice);
      if (hasPct) {
        activeDelta.textContent = formatDeltaPct(changePercent);
        activeDelta.className = `asset-delta ${isUp ? 'up' : 'down'}`;
      }
      if (activeCandles.length > 0) {
        activeCandles[activeCandles.length - 1] = {
          ...activeCandles[activeCandles.length - 1],
          close: nextPrice,
        };
      }
    }

    const spark = LIVE_SPARKLINES.get(rawQuote.instrument);
    if (spark && spark.points.length > 0) {
      spark.points[spark.points.length - 1] = nextPrice;
      if (hasPct) spark.up = isUp;
    }
  }

  function renderIndicesList() {
    indicesList.innerHTML = '';
    MARKETS.forEach((m) => {
      const li = document.createElement('li');
      // Never pre-select EUR/USD (or any row) by default; clicking transfers to 1D chart
      li.className = 'index-item';
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.title = `Open ${m.name} (1D chart)`;
      li.innerHTML = `
        <div class="index-left">
          <span class="index-badge" style="background:${m.color}">${m.badge}</span>
          <div class="index-meta">
            <strong>${m.name}</strong>
            <span>${m.ticker}</span>
          </div>
        </div>
        <div class="index-right">
          <strong>${m.price}</strong>
          <span class="${m.up ? 'up' : 'down'}">${m.delta}</span>
        </div>
      `;
      const openChart = () => enterTerminal(m.id, '1D');
      li.addEventListener('click', openChart);
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openChart();
        }
      });
      indicesList.appendChild(li);
    });
  }

  function renderMiniCardsValues() {
    document.querySelectorAll('.card-mini[data-instrument]').forEach((card) => {
      const inst = card.dataset.instrument;
      const quote = inst ? LIVE_QUOTES.get(inst) : null;
      const priceEl = card.querySelector('.mini-price');
      const deltaEl = card.querySelector('.mini-delta');
      if (quote && priceEl && deltaEl) {
        priceEl.textContent = formatInstrumentPrice(inst, quote.price);
        deltaEl.textContent = formatDeltaPct(quote.changePercent);
        deltaEl.className = `mini-delta ${quote.changePercent >= 0 ? 'up' : 'down'}`;
      }
    });
  }

  async function loadRealAreaCandles() {
    const nonce = ++areaLoadNonce;
    const tfMap = {
      '1D': { tf: '15m', count: 96 },
      '1W': { tf: '1h', count: 168 },
      '1M': { tf: '1D', count: 30 },
    };
    const cfg = tfMap[activeRange] || tfMap['1D'];
    try {
      const res = await fetch(
        apiUrl(`/api/market/candles?instrument=${encodeURIComponent(activeMarket.id)}&timeframe=${cfg.tf}&count=${cfg.count}`),
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) return;
      const data = await res.json();
      if (nonce !== areaLoadNonce || !Array.isArray(data?.candles)) return;
      activeCandles = data.candles.map((c) => ({ time: c.time, close: c.close }));
      const q = LIVE_QUOTES.get(activeMarket.id);
      if (q && activeCandles.length > 0) {
        activeCandles[activeCandles.length - 1].close = q.price;
      }
      drawAreaChart();
    } catch {
      // Keep last drawn candles cleanly if offline
    }
  }

  function syncActiveMarket(reloadCandles = true) {
    activeBadge.textContent = activeMarket.badge;
    activeBadge.style.background = activeMarket.color;
    activeName.textContent = activeMarket.name;
    activeTicker.textContent = activeMarket.ticker;
    activePrice.textContent = activeMarket.price;
    activeUnit.textContent = activeMarket.unit;
    activeDelta.textContent = activeMarket.delta;
    activeDelta.className = `asset-delta ${activeMarket.up ? 'up' : 'down'}`;

    renderIndicesList();
    drawAreaChart();
    if (reloadCandles) {
      void loadRealAreaCandles();
    }
  }

  function formatMarketVal(val) {
    return formatInstrumentPrice(activeMarket.id, val);
  }

  function drawAreaChart() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = areaCanvas.clientWidth;
    const h = areaCanvas.clientHeight;
    if (!w || !h || !activeCandles.length) return;
    areaCanvas.width = w * dpr;
    areaCanvas.height = h * dpr;
    areaCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const activePoints = activeCandles.map((c) => c.close);
    const padRight = 64;
    const padTop = 14;
    const padBottom = 26;
    const plotW = w - padRight;
    const plotH = h - padTop - padBottom;

    const minV = Math.min(...activePoints);
    const maxV = Math.max(...activePoints);
    const span = Math.max(maxV - minV, 0.0001);

    const getX = (i) => (activePoints.length <= 1 ? plotW : (i / (activePoints.length - 1)) * plotW);
    const getY = (v) => padTop + (1 - (v - minV) / span) * plotH;

    areaCtx.font = '500 11px Inter, sans-serif';
    areaCtx.textAlign = 'left';
    for (let i = 0; i <= 4; i++) {
      const y = padTop + (plotH / 4) * i;
      const val = maxV - (span / 4) * i;
      areaCtx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
      areaCtx.lineWidth = 1;
      areaCtx.beginPath();
      areaCtx.moveTo(0, y);
      areaCtx.lineTo(plotW, y);
      areaCtx.stroke();

      areaCtx.fillStyle = '#64748b';
      areaCtx.fillText(formatMarketVal(val), plotW + 8, y + 4);
    }

    const strokeCol = activeMarket.up ? '#089981' : '#e11d48';
    const fillTop = activeMarket.up ? 'rgba(8, 153, 129, 0.22)' : 'rgba(225, 29, 72, 0.2)';
    const fillBot = activeMarket.up ? 'rgba(8, 153, 129, 0.0)' : 'rgba(225, 29, 72, 0.0)';

    const grad = areaCtx.createLinearGradient(0, padTop, 0, padTop + plotH);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, fillBot);

    areaCtx.beginPath();
    activePoints.forEach((v, i) => {
      const x = getX(i);
      const y = getY(v);
      if (i === 0) areaCtx.moveTo(x, y);
      else areaCtx.lineTo(x, y);
    });
    areaCtx.lineTo(plotW, padTop + plotH);
    areaCtx.lineTo(0, padTop + plotH);
    areaCtx.closePath();
    areaCtx.fillStyle = grad;
    areaCtx.fill();

    areaCtx.beginPath();
    activePoints.forEach((v, i) => {
      const x = getX(i);
      const y = getY(v);
      if (i === 0) areaCtx.moveTo(x, y);
      else areaCtx.lineTo(x, y);
    });
    areaCtx.strokeStyle = strokeCol;
    areaCtx.lineWidth = 2;
    areaCtx.stroke();

    if (hoverIdx >= 0 && hoverIdx < activeCandles.length) {
      const candle = activeCandles[hoverIdx];
      const hx = getX(hoverIdx);
      const hy = getY(candle.close);

      areaCtx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      areaCtx.lineWidth = 1;
      areaCtx.setLineDash([4, 4]);
      areaCtx.beginPath();
      areaCtx.moveTo(hx, padTop);
      areaCtx.lineTo(hx, padTop + plotH);
      areaCtx.stroke();
      areaCtx.setLineDash([]);

      areaCtx.fillStyle = strokeCol;
      areaCtx.beginPath();
      areaCtx.arc(hx, hy, 4.5, 0, Math.PI * 2);
      areaCtx.fill();
      areaCtx.strokeStyle = '#ffffff';
      areaCtx.lineWidth = 2;
      areaCtx.stroke();

      tooltip.hidden = false;
      tooltip.style.left = `${Math.min(Math.max(hx, 52), plotW - 40)}px`;
      tooltip.style.top = `${Math.max(hy, 44)}px`;
      tooltipPrice.textContent = formatMarketVal(candle.close);
      const dt = new Date(candle.time * 1000);
      const timeLabel =
        activeRange === '1M'
          ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
          : `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')} UTC`;
      tooltipTime.textContent = timeLabel;
    } else {
      tooltip.hidden = true;
    }
  }

  areaWrap.addEventListener('mousemove', (e) => {
    if (activeCandles.length < 2) return;
    const rect = areaWrap.getBoundingClientRect();
    const plotW = rect.width - 64;
    const relX = Math.min(Math.max(e.clientX - rect.left, 0), plotW);
    hoverIdx = Math.round((relX / Math.max(plotW, 1)) * (activeCandles.length - 1));
    drawAreaChart();
  });

  areaWrap.addEventListener('mouseleave', () => {
    hoverIdx = -1;
    drawAreaChart();
  });

  areaWrap.addEventListener('click', () => enterTerminal(activeMarket.id, '1D'));
  document.querySelector('.asset-identity')?.addEventListener('click', () => {
    enterTerminal(activeMarket.id, '1D');
  });

  document.querySelectorAll('.card-mini[data-instrument]').forEach((card) => {
    const inst = card.dataset.instrument;
    if (!inst) return;
    const open = () => enterTerminal(inst, '1D');
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });

  document.querySelectorAll('.range-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.range-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeRange = btn.dataset.range || '1D';
      syncActiveMarket(true);
    });
  });

  window.addEventListener('resize', drawAreaChart);
  syncActiveMarket(true);

  /* =========================================================
     6. Real Mini Sparklines & Live OANDA Quote Streaming
     ========================================================= */
  function drawSparklines() {
    document.querySelectorAll('.mini-spark[data-instrument]').forEach((canvas) => {
      const inst = canvas.dataset.instrument;
      const entry = inst ? LIVE_SPARKLINES.get(inst) : null;
      const pts = entry?.points;
      if (!pts || pts.length < 2) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const minV = Math.min(...pts);
      const maxV = Math.max(...pts);
      const span = Math.max(maxV - minV, 0.0001);

      const col = entry.up ? '#089981' : '#e11d48';
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, entry.up ? 'rgba(8, 153, 129, 0.22)' : 'rgba(225, 29, 72, 0.2)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.beginPath();
      pts.forEach((v, i) => {
        const x = (i / (pts.length - 1)) * w;
        const y = h - 6 - ((v - minV) / span) * (h - 12);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      pts.forEach((v, i) => {
        const x = (i / (pts.length - 1)) * w;
        const y = h - 6 - ((v - minV) / span) * (h - 12);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.75;
      ctx.stroke();
    });
  }

  async function loadMiniCardSparklines() {
    const canvases = Array.from(document.querySelectorAll('.mini-spark[data-instrument]'));
    await Promise.allSettled(
      canvases.map(async (canvas) => {
        const inst = canvas.dataset.instrument;
        if (!inst) return;
        const res = await fetch(
          apiUrl(`/api/market/candles?instrument=${encodeURIComponent(inst)}&timeframe=1h&count=36`),
          { headers: { Accept: 'application/json' } },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!Array.isArray(data?.candles) || data.candles.length < 2) return;
        const points = data.candles.map((c) => c.close);
        const q = LIVE_QUOTES.get(inst);
        if (q) {
          points[points.length - 1] = q.price;
        }
        const first = points[0];
        const last = points[points.length - 1];
        LIVE_SPARKLINES.set(inst, {
          points,
          up: q ? q.changePercent >= 0 : last >= first,
        });
      }),
    );
    drawSparklines();
  }

  const SUMMARY_INSTRUMENTS = [
    ...MARKETS.map((m) => m.id),
    ...Object.keys(EXTRA_INSTRUMENTS),
  ];

  async function refreshLiveSummaryQuotes() {
    try {
      const res = await fetch(
        apiUrl(`/api/market/quotes?instruments=${encodeURIComponent(SUMMARY_INSTRUMENTS.join(','))}`),
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data?.quotes)) return;
      data.quotes.forEach(applyLiveQuote);
      renderIndicesList();
      renderMiniCardsValues();
      drawAreaChart();
      drawSparklines();
    } catch {
      // Ignore transient network errors
    }
  }

  function connectLiveQuotesSocket() {
    let ws = null;
    let reconnectTimer = null;

    const connect = () => {
      const wsUrl = resolveWsUrl();

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'subscribe_quotes', instruments: SUMMARY_INSTRUMENTS }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg?.type === 'tick' && msg.quote) {
            applyLiveQuote(msg.quote);
            renderIndicesList();
            renderMiniCardsValues();
            drawAreaChart();
            drawSparklines();
            if (!searchModal.hidden) {
              renderSearch(searchInput.value);
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        ws = null;
        if (!reconnectTimer) {
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 3000);
        }
      };
    };

    connect();
  }

  window.addEventListener('resize', drawSparklines);
  void refreshLiveSummaryQuotes();
  void loadMiniCardSparklines();
  connectLiveQuotesSocket();
  window.setInterval(() => {
    void refreshLiveSummaryQuotes();
  }, 15000);

  /* =========================================================
     7. Quick Search Modal (Ctrl+K)
     ========================================================= */
  const searchModal = document.getElementById('searchModal');
  const openSearchBtn = document.getElementById('openSearchBtn');
  const searchBackdrop = document.getElementById('searchBackdrop');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');

  const ALL_SUPPORTED_ASSETS = [
    // Forex Majors & Crosses
    { id: 'EUR_USD', name: 'EUR/USD', ticker: 'EURUSD', category: 'forex', aliases: ['EURUSD'] },
    { id: 'GBP_USD', name: 'GBP/USD', ticker: 'GBPUSD', category: 'forex', aliases: ['GBPUSD'] },
    { id: 'USD_JPY', name: 'USD/JPY', ticker: 'USDJPY', category: 'forex', aliases: ['USDJPY'] },
    { id: 'AUD_USD', name: 'AUD/USD', ticker: 'AUDUSD', category: 'forex', aliases: ['AUDUSD'] },
    { id: 'NZD_USD', name: 'NZD/USD', ticker: 'NZDUSD', category: 'forex', aliases: ['NZDUSD'] },
    { id: 'USD_CAD', name: 'USD/CAD', ticker: 'USDCAD', category: 'forex', aliases: ['USDCAD'] },
    { id: 'USD_CHF', name: 'USD/CHF', ticker: 'USDCHF', category: 'forex', aliases: ['USDCHF'] },
    { id: 'AUD_CAD', name: 'AUD/CAD', ticker: 'AUDCAD', category: 'forex', aliases: ['AUDCAD'] },
    { id: 'CAD_JPY', name: 'CAD/JPY', ticker: 'CADJPY', category: 'forex', aliases: ['CADJPY'] },
    { id: 'EUR_AUD', name: 'EUR/AUD', ticker: 'EURAUD', category: 'forex', aliases: ['EURAUD'] },
    { id: 'EUR_CAD', name: 'EUR/CAD', ticker: 'EURCAD', category: 'forex', aliases: ['EURCAD'] },
    { id: 'EUR_CHF', name: 'EUR/CHF', ticker: 'EURCHF', category: 'forex', aliases: ['EURCHF'] },
    { id: 'EUR_GBP', name: 'EUR/GBP', ticker: 'EURGBP', category: 'forex', aliases: ['EURGBP'] },
    { id: 'EUR_JPY', name: 'EUR/JPY', ticker: 'EURJPY', category: 'forex', aliases: ['EURJPY'] },
    { id: 'EUR_NZD', name: 'EUR/NZD', ticker: 'EURNZD', category: 'forex', aliases: ['EURNZD'] },
    { id: 'GBP_AUD', name: 'GBP/AUD', ticker: 'GBPAUD', category: 'forex', aliases: ['GBPAUD'] },
    { id: 'GBP_CAD', name: 'GBP/CAD', ticker: 'GBPCAD', category: 'forex', aliases: ['GBPCAD'] },
    { id: 'GBP_JPY', name: 'GBP/JPY', ticker: 'GBPJPY', category: 'forex', aliases: ['GBPJPY'] },
    { id: 'GBP_NZD', name: 'GBP/NZD', ticker: 'GBPNZD', category: 'forex', aliases: ['GBPNZD'] },
    { id: 'NZD_CAD', name: 'NZD/CAD', ticker: 'NZDCAD', category: 'forex', aliases: ['NZDCAD'] },
    { id: 'NZD_JPY', name: 'NZD/JPY', ticker: 'NZDJPY', category: 'forex', aliases: ['NZDJPY'] },
    { id: 'AUD_JPY', name: 'AUD/JPY', ticker: 'AUDJPY', category: 'forex', aliases: ['AUDJPY'] },
    { id: 'AUD_CHF', name: 'AUD/CHF', ticker: 'AUDCHF', category: 'forex', aliases: ['AUDCHF'] },
    { id: 'AUD_NZD', name: 'AUD/NZD', ticker: 'AUDNZD', category: 'forex', aliases: ['AUDNZD'] },
    { id: 'CHF_JPY', name: 'CHF/JPY', ticker: 'CHFJPY', category: 'forex', aliases: ['CHFJPY'] },
    { id: 'GBP_CHF', name: 'GBP/CHF', ticker: 'GBPCHF', category: 'forex', aliases: ['GBPCHF'] },
    { id: 'CAD_CHF', name: 'CAD/CHF', ticker: 'CADCHF', category: 'forex', aliases: ['CADCHF'] },
    { id: 'NZD_CHF', name: 'NZD/CHF', ticker: 'NZDCHF', category: 'forex', aliases: ['NZDCHF'] },
    { id: 'USD_SGD', name: 'USD/SGD', ticker: 'USDSGD', category: 'forex', aliases: ['USDSGD'] },
    { id: 'EUR_SGD', name: 'EUR/SGD', ticker: 'EURSGD', category: 'forex', aliases: ['EURSGD'] },
    { id: 'GBP_SGD', name: 'GBP/SGD', ticker: 'GBPSGD', category: 'forex', aliases: ['GBPSGD'] },
    { id: 'USD_CNH', name: 'USD/CNH', ticker: 'USDCNH', category: 'forex', aliases: ['USDCNH'] },
    { id: 'USD_THB', name: 'USD/THB', ticker: 'USDTHB', category: 'forex', aliases: ['USDTHB'] },
    { id: 'USD_MXN', name: 'USD/MXN', ticker: 'USDMXN', category: 'forex', aliases: ['USDMXN'] },
    { id: 'USD_HUF', name: 'USD/HUF', ticker: 'USDHUF', category: 'forex', aliases: ['USDHUF'] },
    { id: 'USD_ZAR', name: 'USD/ZAR', ticker: 'USDZAR', category: 'forex', aliases: ['USDZAR'] },
    { id: 'USD_CZK', name: 'USD/CZK', ticker: 'USDCZK', category: 'forex', aliases: ['USDCZK'] },
    // Metals
    { id: 'XAU_USD', name: 'Gold Spot', ticker: 'XAUUSD', category: 'metals', aliases: ['XAU/USD', 'GOLD'] },
    { id: 'XAG_USD', name: 'Silver Spot', ticker: 'XAGUSD', category: 'metals', aliases: ['XAG/USD', 'SILVER'] },
    // Indices
    { id: 'NAS100_USD', name: 'Nasdaq 100', ticker: 'NAS100', category: 'indices', aliases: ['NASDAQ', 'NAS100USD'] },
    { id: 'SPX500_USD', name: 'S&P 500', ticker: 'SPX500', category: 'indices', aliases: ['SP500', 'SPX500USD'] },
    { id: 'US30_USD', name: 'US 30', ticker: 'US30', category: 'indices', aliases: ['US30USD', 'DOW'] },
    { id: 'DE30_EUR', name: 'Germany 30', ticker: 'DE30', category: 'indices', aliases: ['DE30EUR', 'DAX'] },
    { id: 'JP225_USD', name: 'Japan 225 (USD)', ticker: 'JP225', category: 'indices', aliases: ['JP225USD', 'NIKKEI'] },
    { id: 'UK100_GBP', name: 'UK 100', ticker: 'UK100', category: 'indices', aliases: ['UK100GBP', 'FTSE'] },
    { id: 'AU200_AUD', name: 'Australia 200', ticker: 'AU200', category: 'indices', aliases: ['AU200AUD'] },
    { id: 'JP225Y_JPY', name: 'Japan 225 (JPY)', ticker: 'JP225Y', category: 'indices', aliases: ['JP225YJPY', 'JP225JPY'] },
    { id: 'FR40_EUR', name: 'France 40', ticker: 'FR40', category: 'indices', aliases: ['FR40EUR', 'CAC40'] },
    { id: 'US2000_USD', name: 'US Russ 2000', ticker: 'US2000', category: 'indices', aliases: ['US2000USD', 'RUSSELL'] },
    { id: 'HK33_HKD', name: 'Hong Kong 33', ticker: 'HK33', category: 'indices', aliases: ['HK33HKD', 'HSI'] },
    { id: 'SG30_SGD', name: 'Singapore 30', ticker: 'SG30', category: 'indices', aliases: ['SG30SGD'] },
    { id: 'NL25_EUR', name: 'Netherlands 25', ticker: 'NL25', category: 'indices', aliases: ['NL25EUR', 'AEX'] },
    { id: 'CN50_USD', name: 'China A50', ticker: 'CN50', category: 'indices', aliases: ['CN50USD'] },
    { id: 'EU50_EUR', name: 'Europe 50', ticker: 'EU50', category: 'indices', aliases: ['EU50EUR', 'STOXX50'] },
    { id: 'ESPIX_EUR', name: 'Spain 35', ticker: 'ESPIX', category: 'indices', aliases: ['ESPIXEUR', 'IBEX35'] },
    { id: 'CH20_CHF', name: 'Swiss 20', ticker: 'CH20', category: 'indices', aliases: ['CH20CHF', 'SMI'] },
    { id: 'CHINAH_HKD', name: 'China H Shares', ticker: 'CHINAH', category: 'indices', aliases: ['CHINAHHKD'] },
  ];

  function renderSearch(query = '') {
    const q = query.trim().toLowerCase();
    const marketById = new Map(MARKETS.map((m) => [m.id, m]));
    const matches = ALL_SUPPORTED_ASSETS.filter((asset) => {
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.ticker.toLowerCase().includes(q) ||
        asset.id.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.aliases.some((alias) => alias.toLowerCase().includes(q))
      );
    });

    searchResults.innerHTML = '';
    if (matches.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.style.cssText = 'padding:16px 12px;text-align:center;opacity:0.55;font-size:0.85rem;';
      emptyLi.textContent = 'No matching instruments';
      searchResults.appendChild(emptyLi);
      return;
    }

    matches.forEach((asset) => {
      const liveMarket = marketById.get(asset.id);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-item';
      const rightHtml =
        liveMarket && liveMarket.price !== '—'
          ? `<span class="${liveMarket.up ? 'up' : 'down'}">${liveMarket.price} (${liveMarket.delta})</span>`
          : `<span style="opacity:0.65;font-size:0.72rem;text-transform:uppercase;letter-spacing:0.05em;">${asset.category}</span>`;
      btn.innerHTML = `
        <span><strong>${asset.name}</strong> <small style="opacity:0.55;margin-left:6px;">${asset.ticker}</small></span>
        ${rightHtml}
      `;
      btn.addEventListener('click', () => {
        closeSearch();
        enterTerminal(asset.id, '1D');
      });
      li.appendChild(btn);
      searchResults.appendChild(li);
    });
  }

  function openSearch() {
    searchModal.hidden = false;
    searchInput.value = '';
    renderSearch('');
    setTimeout(() => searchInput.focus(), 10);
  }

  function closeSearch() {
    searchModal.hidden = true;
  }

  openSearchBtn.addEventListener('click', openSearch);
  searchBackdrop.addEventListener('click', closeSearch);
  searchInput.addEventListener('input', (e) => renderSearch(e.target.value));

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchModal.hidden) openSearch();
      else closeSearch();
    } else if (e.key === 'Escape') {
      if (!searchModal.hidden) closeSearch();
      if (!authModal.hidden) closeAuthModal();
    }
  });

  const initialAuth = new URLSearchParams(window.location.search).get('auth');
  if ((initialAuth === 'login' || initialAuth === 'register') && !getStoredToken()) {
    openAuthModal(initialAuth);
  }

  const domReady =
    document.readyState === 'interactive' || document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  const fontsReady =
    document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const safetyTimeout = new Promise((resolve) => setTimeout(resolve, 400));

  Promise.race([Promise.all([domReady, fontsReady]), safetyTimeout]).then(markPageReady);
})();
