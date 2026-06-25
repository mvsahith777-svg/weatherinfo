/* ═══════════════════════════════════════════════════════════════
   AETHER WEATHER — Application Logic
   ═══════════════════════════════════════════════════════════════ */

'use strict';

// ─── STATE ──────────────────────────────────────────────────────
const state = {
  city: null,
  lat: null,
  lon: null,
  timezone: null,
  unit: 'C',          // 'C' or 'F'
  weather: null,      // Raw API response
  aqi: null,          // Air quality data
  chart: null,        // Chart.js instance
  chartRange: 'today',
  panelExpanded: false,
  isDragging: false,
  dragStartY: 0,
  dragCurrentY: 0,
  dragVelocity: 0,
  dragLastY: 0,
  dragLastTime: 0,
  sunUpdater: null,
};

// ─── API ─────────────────────────────────────────────────────────
const API = {
  geocode: (q) =>
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`,

  weather: (lat, lon, tz) =>
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=${encodeURIComponent(tz)}`
    + `&current=temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,visibility`
    + `&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max`
    + `&wind_speed_unit=kmh&forecast_days=7`,

  aqi: (lat, lon) =>
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi`,
};

// ─── WEATHER CODES MAP ───────────────────────────────────────────
const WMO = {
  0:  { label: 'Clear Sky',        icon: 'sun' },
  1:  { label: 'Mainly Clear',     icon: 'sun-cloud' },
  2:  { label: 'Partly Cloudy',    icon: 'sun-cloud' },
  3:  { label: 'Overcast',         icon: 'cloud' },
  45: { label: 'Foggy',            icon: 'fog' },
  48: { label: 'Icy Fog',          icon: 'fog' },
  51: { label: 'Light Drizzle',    icon: 'rain' },
  53: { label: 'Drizzle',          icon: 'rain' },
  55: { label: 'Heavy Drizzle',    icon: 'rain' },
  61: { label: 'Slight Rain',      icon: 'rain' },
  63: { label: 'Rain',             icon: 'rain' },
  65: { label: 'Heavy Rain',       icon: 'rain-heavy' },
  71: { label: 'Slight Snow',      icon: 'snow' },
  73: { label: 'Snow',             icon: 'snow' },
  75: { label: 'Heavy Snow',       icon: 'snow' },
  77: { label: 'Snow Grains',      icon: 'snow' },
  80: { label: 'Rain Showers',     icon: 'rain' },
  81: { label: 'Rain Showers',     icon: 'rain' },
  82: { label: 'Heavy Showers',    icon: 'rain-heavy' },
  85: { label: 'Snow Showers',     icon: 'snow' },
  86: { label: 'Heavy Snow Showers', icon: 'snow' },
  95: { label: 'Thunderstorm',     icon: 'thunder' },
  96: { label: 'Thunderstorm',     icon: 'thunder' },
  99: { label: 'Thunderstorm',     icon: 'thunder' },
};

function getWMO(code) {
  return WMO[code] || { label: 'Unknown', icon: 'cloud' };
}

// ─── WEATHER SVG ICONS ──────────────────────────────────────────
function getWeatherIconSVG(iconType) {
  const icons = {
    sun: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="14" fill="url(#g-sun)" />
      <defs>
        <radialGradient id="g-sun" cx="40%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fff7d6"/>
          <stop offset="100%" stop-color="#f9a826"/>
        </radialGradient>
      </defs>
      <g stroke="#ffd97d" stroke-width="3" stroke-linecap="round" opacity="0.7">
        <line x1="32" y1="6" x2="32" y2="13"/>
        <line x1="32" y1="51" x2="32" y2="58"/>
        <line x1="6" y1="32" x2="13" y2="32"/>
        <line x1="51" y1="32" x2="58" y2="32"/>
        <line x1="13.4" y1="13.4" x2="18.5" y2="18.5"/>
        <line x1="45.5" y1="45.5" x2="50.6" y2="50.6"/>
        <line x1="50.6" y1="13.4" x2="45.5" y2="18.5"/>
        <line x1="18.5" y1="45.5" x2="13.4" y2="50.6"/>
      </g>
    </svg>`,

    'sun-cloud': `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="22" r="10" fill="url(#g-sun2)" opacity="0.9"/>
      <defs>
        <radialGradient id="g-sun2" cx="40%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fff7d6"/>
          <stop offset="100%" stop-color="#f9a826"/>
        </radialGradient>
        <linearGradient id="g-cloud1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c8d8f0"/>
          <stop offset="100%" stop-color="#98b4d4"/>
        </linearGradient>
      </defs>
      <g stroke="#ffd97d" stroke-width="2" stroke-linecap="round" opacity="0.5">
        <line x1="24" y1="5" x2="24" y2="9"/>
        <line x1="8" y1="22" x2="12" y2="22"/>
        <line x1="11" y1="11" x2="14" y2="14"/>
        <line x1="37" y1="11" x2="34" y2="14"/>
      </g>
      <rect x="10" y="34" width="44" height="20" rx="10" fill="url(#g-cloud1)" opacity="0.9"/>
      <ellipse cx="28" cy="34" rx="12" ry="11" fill="url(#g-cloud1)" opacity="0.95"/>
      <ellipse cx="40" cy="36" rx="10" ry="9" fill="url(#g-cloud1)" opacity="0.95"/>
    </svg>`,

    cloud: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-cloud2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b0c4de"/>
          <stop offset="100%" stop-color="#7a97b5"/>
        </linearGradient>
      </defs>
      <rect x="8" y="30" width="48" height="22" rx="11" fill="url(#g-cloud2)"/>
      <ellipse cx="24" cy="30" rx="14" ry="13" fill="url(#g-cloud2)"/>
      <ellipse cx="40" cy="32" rx="12" ry="11" fill="url(#g-cloud2)"/>
    </svg>`,

    fog: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c8d8e8"/>
          <stop offset="100%" stop-color="#8aA0b8"/>
        </linearGradient>
      </defs>
      <rect x="6" y="20" width="52" height="18" rx="9" fill="url(#g-fog)" opacity="0.7"/>
      <rect x="12" y="33" width="40" height="6" rx="3" fill="url(#g-fog)" opacity="0.5"/>
      <rect x="8" y="42" width="48" height="6" rx="3" fill="url(#g-fog)" opacity="0.4"/>
      <rect x="16" y="50" width="32" height="6" rx="3" fill="url(#g-fog)" opacity="0.3"/>
    </svg>`,

    rain: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-cloud3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8090a8"/>
          <stop offset="100%" stop-color="#5a6880"/>
        </linearGradient>
      </defs>
      <rect x="8" y="14" width="48" height="22" rx="11" fill="url(#g-cloud3)"/>
      <ellipse cx="22" cy="14" rx="13" ry="12" fill="url(#g-cloud3)"/>
      <ellipse cx="38" cy="16" rx="11" ry="10" fill="url(#g-cloud3)"/>
      <g stroke="#29d0ff" stroke-width="2.5" stroke-linecap="round" opacity="0.85">
        <line x1="20" y1="42" x2="16" y2="54"/>
        <line x1="32" y1="42" x2="28" y2="54"/>
        <line x1="44" y1="42" x2="40" y2="54"/>
      </g>
    </svg>`,

    'rain-heavy': `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-cloud4" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#606878"/>
          <stop offset="100%" stop-color="#3a4858"/>
        </linearGradient>
      </defs>
      <rect x="6" y="12" width="52" height="22" rx="11" fill="url(#g-cloud4)"/>
      <ellipse cx="20" cy="12" rx="13" ry="12" fill="url(#g-cloud4)"/>
      <ellipse cx="40" cy="14" rx="12" ry="11" fill="url(#g-cloud4)"/>
      <g stroke="#29d0ff" stroke-width="2.5" stroke-linecap="round" opacity="0.9">
        <line x1="16" y1="40" x2="12" y2="52"/>
        <line x1="26" y1="40" x2="22" y2="52"/>
        <line x1="36" y1="40" x2="32" y2="52"/>
        <line x1="46" y1="40" x2="42" y2="52"/>
        <line x1="21" y1="46" x2="18" y2="56"/>
        <line x1="41" y1="46" x2="38" y2="56"/>
      </g>
    </svg>`,

    snow: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-cloud5" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8090a8"/>
          <stop offset="100%" stop-color="#5a6880"/>
        </linearGradient>
      </defs>
      <rect x="8" y="12" width="48" height="22" rx="11" fill="url(#g-cloud5)"/>
      <ellipse cx="22" cy="12" rx="13" ry="12" fill="url(#g-cloud5)"/>
      <ellipse cx="38" cy="14" rx="11" ry="10" fill="url(#g-cloud5)"/>
      <g fill="#b8d4f0" opacity="0.9">
        <circle cx="20" cy="46" r="3"/>
        <circle cx="32" cy="50" r="3"/>
        <circle cx="44" cy="46" r="3"/>
        <circle cx="26" cy="56" r="2.5"/>
        <circle cx="38" cy="56" r="2.5"/>
      </g>
    </svg>`,

    thunder: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g-cloud6" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#404858"/>
          <stop offset="100%" stop-color="#282e3a"/>
        </linearGradient>
      </defs>
      <rect x="6" y="10" width="52" height="22" rx="11" fill="url(#g-cloud6)"/>
      <ellipse cx="20" cy="10" rx="13" ry="12" fill="url(#g-cloud6)"/>
      <ellipse cx="40" cy="12" rx="12" ry="11" fill="url(#g-cloud6)"/>
      <path d="M 36 34 L 28 48 L 34 48 L 28 60 L 42 44 L 35 44 Z" fill="#ffd97d" stroke="#f9a826" stroke-width="1" stroke-linejoin="round"/>
    </svg>`,
  };
  return icons[iconType] || icons['cloud'];
}

// ─── UTILITY FUNCTIONS ──────────────────────────────────────────
function celsiusToFahrenheit(c) { return (c * 9/5) + 32; }
function fahrenheitToCelsius(f) { return (f - 32) * 5/9; }

function convertTemp(tempC, unit) {
  return unit === 'F' ? celsiusToFahrenheit(tempC) : tempC;
}

function roundTemp(t) { return Math.round(t); }

function windDegToDir(deg) {
  const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

function formatTime(isoString) {
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function minutesBetween(a, b) {
  return (new Date(b) - new Date(a)) / 60000;
}

function durationToHHMM(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

// ─── DEBOUNCE ────────────────────────────────────────────────────
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// ─── TEMPERATURE TWEEN ───────────────────────────────────────────
function tweenNumber(el, from, to, duration = 500) {
  const start = performance.now();
  const diff = to - from;

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out expo
    const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    el.textContent = roundTemp(from + diff * eased);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ─── OPENING ANIMATION ───────────────────────────────────────────
function playOpeningAnimation() {
  const overlay   = document.getElementById('opening-overlay');
  const logo      = document.getElementById('opening-logo');
  const cloudLeft = document.querySelector('.cloud-left');
  const cloudRight= document.querySelector('.cloud-right');
  const app       = document.getElementById('app');

  // Phase 1: Logo fades in
  setTimeout(() => {
    logo.style.transition = 'opacity 700ms cubic-bezier(0.16,1,0.3,1), transform 700ms cubic-bezier(0.16,1,0.3,1)';
    logo.style.opacity = '1';
    logo.style.transform = 'scale(1) translateY(0)';
  }, 200);

  // Phase 2: Logo fades out
  setTimeout(() => {
    logo.style.opacity = '0';
    logo.style.transform = 'scale(0.95) translateY(-6px)';
  }, 1100);

  // Phase 3: Clouds part
  setTimeout(() => {
    cloudLeft.style.transition  = 'transform 1100ms cubic-bezier(0.16,1,0.3,1)';
    cloudRight.style.transition = 'transform 1100ms cubic-bezier(0.16,1,0.3,1)';
    cloudLeft.style.transform   = 'translateX(-105%) skewX(-3deg)';
    cloudRight.style.transform  = 'translateX(105%) skewX(3deg)';
  }, 1450);

  // Phase 4: App reveals
  setTimeout(() => {
    overlay.classList.add('hidden');
    app.classList.add('visible');
  }, 2300);
}

// ─── SEARCH ──────────────────────────────────────────────────────
const searchContainer = document.getElementById('search-container');
const searchInput     = document.getElementById('search-input');
const searchResults   = document.getElementById('search-results');
const searchSpinner   = document.getElementById('search-spinner');

async function fetchCities(query) {
  if (query.length < 2) {
    hideResults();
    return;
  }
  searchSpinner.classList.add('active');
  try {
    const res = await fetch(API.geocode(query));
    const data = await res.json();
    renderResults(data.results || []);
  } catch (e) {
    renderResults([]);
  } finally {
    searchSpinner.classList.remove('active');
  }
}

const debouncedSearch = debounce(fetchCities, 320);

function renderResults(results) {
  searchResults.innerHTML = '';
  if (results.length === 0) {
    searchResults.innerHTML = '<li class="no-results">No cities found</li>';
  } else {
    results.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = 'result-item';
      li.setAttribute('role', 'option');
      li.setAttribute('tabindex', '0');
      li.style.animationDelay = `${i * 40}ms`;
      li.dataset.lat = r.latitude;
      li.dataset.lon = r.longitude;
      li.dataset.tz  = r.timezone || 'auto';
      li.dataset.name = r.name;
      li.innerHTML = `
        <span class="city-name">${r.name}${r.admin1 ? `, ${r.admin1}` : ''}</span>
        <span class="country-name">${r.country || ''}</span>`;
      li.addEventListener('click', () => selectCity(r));
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') selectCity(r); });
      searchResults.appendChild(li);
    });
  }
  showResults();
}

function showResults() {
  searchResults.classList.add('visible');
  searchContainer.classList.add('active');
}

function hideResults() {
  searchResults.classList.remove('visible');
  searchContainer.classList.remove('active');
}

searchInput.addEventListener('input', (e) => {
  debouncedSearch(e.target.value.trim());
});

searchInput.addEventListener('focus', () => {
  if (searchResults.children.length > 0) showResults();
});

document.addEventListener('click', (e) => {
  if (!searchContainer.contains(e.target)) hideResults();
});

searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideResults();
    searchInput.blur();
  }
});

// ─── CITY SELECTION ──────────────────────────────────────────────
async function selectCity(cityData) {
  state.city = cityData.name;
  state.lat  = cityData.latitude;
  state.lon  = cityData.longitude;
  state.timezone = cityData.timezone || 'auto';

  searchInput.value = `${cityData.name}${cityData.admin1 ? `, ${cityData.admin1}` : ''}`;
  hideResults();
  searchInput.blur();

  showLoadingState();
  await fetchWeatherData();
}

function showLoadingState() {
  const emptyState    = document.getElementById('empty-state');
  const weatherContent = document.getElementById('weather-content');
  if (emptyState) emptyState.style.display = 'none';
  if (weatherContent) {
    weatherContent.removeAttribute('hidden');
    weatherContent.style.opacity = '0.4';
  }
}

// ─── FETCH WEATHER ───────────────────────────────────────────────
async function fetchWeatherData() {
  try {
    const [weatherRes, aqiRes] = await Promise.allSettled([
      fetch(API.weather(state.lat, state.lon, state.timezone)).then(r => r.json()),
      fetch(API.aqi(state.lat, state.lon)).then(r => r.json()),
    ]);

    if (weatherRes.status === 'fulfilled') {
      state.weather = weatherRes.value;
    }
    if (aqiRes.status === 'fulfilled') {
      state.aqi = aqiRes.value;
    }

    renderWeather();
  } catch (e) {
    console.error('Failed to fetch weather:', e);
  }
}

// ─── RENDER WEATHER ──────────────────────────────────────────────
function renderWeather() {
  const w = state.weather;
  if (!w || !w.current) return;

  const cur    = w.current;
  const daily  = w.daily;
  const today  = daily?.time?.[0];
  const unit   = state.unit;

  // Show content
  const weatherContent = document.getElementById('weather-content');
  weatherContent.removeAttribute('hidden');
  weatherContent.style.opacity = '1';

  // City / date
  document.getElementById('city-title').textContent = state.city;
  document.getElementById('local-date').textContent = formatDate(new Date().toISOString());

  // Weather condition
  const wmoData = getWMO(cur.weather_code);
  document.getElementById('weather-condition-text').textContent = wmoData.label;

  // Weather icon
  document.getElementById('weather-icon-large').innerHTML = getWeatherIconSVG(wmoData.icon);

  // Temperature
  const tempC   = cur.temperature_2m;
  const feelsC  = cur.apparent_temperature;
  const tempOut = roundTemp(convertTemp(tempC, unit));
  const feelsOut= roundTemp(convertTemp(feelsC, unit));

  const tempEl  = document.getElementById('temp-number');
  const feelsEl = document.getElementById('feels-like-temp');
  tempEl.textContent  = tempOut;
  feelsEl.textContent = feelsOut;

  // Unit toggle render
  renderUnitToggle();

  // Feels like comparison
  const diff = roundTemp(feelsC - tempC);
  const pill = document.getElementById('comparison-pill');
  if (Math.abs(diff) < 1) {
    pill.textContent = 'Same as actual';
    pill.className = 'comparison-pill same';
  } else if (diff > 0) {
    const d = roundTemp(convertTemp(feelsC, unit) - convertTemp(tempC, unit));
    pill.textContent = `${Math.abs(d)}° Warmer than actual`;
    pill.className = 'comparison-pill warmer';
  } else {
    const d = roundTemp(convertTemp(tempC, unit) - convertTemp(feelsC, unit));
    pill.textContent = `${Math.abs(d)}° Cooler than actual`;
    pill.className = 'comparison-pill cooler';
  }

  // Forecast graph
  renderForecastChart(state.chartRange);

  // Detail cards (if panel expanded)
  renderDetailCards();

  // Sun arc
  if (daily?.sunrise && daily?.sunset) {
    renderSunArc(daily.sunrise[0], daily.sunset[0]);
  }

  // Recommendations
  renderRecommendations();
}

// ─── UNIT TOGGLE ─────────────────────────────────────────────────
function renderUnitToggle() {
  const toggle = document.getElementById('unit-toggle');
  const cEl    = document.getElementById('unit-c');
  const fEl    = document.getElementById('unit-f');

  toggle.setAttribute('data-active', state.unit);

  if (state.unit === 'C') {
    cEl.classList.add('active');
    fEl.classList.remove('active');
  } else {
    fEl.classList.add('active');
    cEl.classList.remove('active');
  }
}

function setupUnitToggle() {
  const toggle  = document.getElementById('unit-toggle');

  function doToggle() {
    if (!state.weather) return;
    const cur    = state.weather.current;
    const oldUnit = state.unit;
    const newUnit = oldUnit === 'C' ? 'F' : 'C';

    const oldTemp   = roundTemp(convertTemp(cur.temperature_2m, oldUnit));
    const newTemp   = roundTemp(convertTemp(cur.temperature_2m, newUnit));
    const oldFeels  = roundTemp(convertTemp(cur.apparent_temperature, oldUnit));
    const newFeels  = roundTemp(convertTemp(cur.apparent_temperature, newUnit));

    state.unit = newUnit;
    renderUnitToggle();

    // Tween both numbers
    tweenNumber(document.getElementById('temp-number'), oldTemp, newTemp, 500);
    tweenNumber(document.getElementById('feels-like-temp'), oldFeels, newFeels, 500);

    // Update chart
    renderForecastChart(state.chartRange);

    // Update feels like pill
    const diff = cur.apparent_temperature - cur.temperature_2m;
    const pill = document.getElementById('comparison-pill');
    if (Math.abs(diff) < 1) {
      pill.textContent = 'Same as actual';
      pill.className = 'comparison-pill same';
    } else if (diff > 0) {
      const d = Math.abs(roundTemp(convertTemp(cur.apparent_temperature, newUnit) - convertTemp(cur.temperature_2m, newUnit)));
      pill.textContent = `${d}° Warmer than actual`;
      pill.className = 'comparison-pill warmer';
    } else {
      const d = Math.abs(roundTemp(convertTemp(cur.apparent_temperature, newUnit) - convertTemp(cur.temperature_2m, newUnit)));
      pill.textContent = `${d}° Cooler than actual`;
      pill.className = 'comparison-pill cooler';
    }

    // Update detail cards
    renderDetailCards();
  }

  toggle.addEventListener('click', doToggle);
  toggle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doToggle(); }
  });
}

// ─── FORECAST CHART ──────────────────────────────────────────────
function renderForecastChart(range) {
  if (!state.weather) return;
  state.chartRange = range;

  const w = state.weather;
  const { time: hourlyTimes, temperature_2m: hourlyTemps } = w.hourly;
  const { time: dailyTimes, temperature_2m_max: maxTemps, temperature_2m_min: minTemps, weather_code: dailyCodes } = w.daily;

  let labels = [];
  let data   = [];
  let minData = null;

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  if (range === 'today') {
    const todayHours = hourlyTimes
      .map((t, i) => ({ t, val: hourlyTemps[i] }))
      .filter(({ t }) => t.startsWith(todayStr));

    labels  = todayHours.map(({ t }) => {
      const h = parseInt(t.split('T')[1]);
      return h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h-12}pm`;
    });
    data    = todayHours.map(({ val }) => roundTemp(convertTemp(val, state.unit)));

  } else if (range === 'tomorrow') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomStr = tomorrow.toISOString().split('T')[0];
    const tomHours = hourlyTimes
      .map((t, i) => ({ t, val: hourlyTemps[i] }))
      .filter(({ t }) => t.startsWith(tomStr));

    labels  = tomHours.map(({ t }) => {
      const h = parseInt(t.split('T')[1]);
      return h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h-12}pm`;
    });
    data    = tomHours.map(({ val }) => roundTemp(convertTemp(val, state.unit)));

  } else {
    // Week
    labels  = dailyTimes.map(t => {
      const d = new Date(t + 'T12:00:00');
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    });
    data    = maxTemps.map(v => roundTemp(convertTemp(v, state.unit)));
    minData = minTemps.map(v => roundTemp(convertTemp(v, state.unit)));
  }

  const canvas = document.getElementById('forecast-canvas');
  const ctx    = canvas.getContext('2d');

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 160);
  gradient.addColorStop(0, 'rgba(41, 208, 255, 0.3)');
  gradient.addColorStop(1, 'rgba(41, 208, 255, 0.0)');

  const unitLabel = state.unit === 'C' ? '°C' : '°F';

  const chartData = {
    labels,
    datasets: [{
      label: range === 'week' ? `High ${unitLabel}` : `Temp ${unitLabel}`,
      data,
      borderColor: '#29d0ff',
      backgroundColor: gradient,
      borderWidth: 2.5,
      fill: true,
      tension: 0.42,
      pointRadius: 3,
      pointHoverRadius: 6,
      pointBackgroundColor: '#29d0ff',
      pointBorderColor: 'rgba(255,255,255,0.8)',
      pointBorderWidth: 1.5,
    }],
  };

  if (minData) {
    chartData.datasets.push({
      label: `Low ${unitLabel}`,
      data: minData,
      borderColor: 'rgba(91,140,255,0.7)',
      backgroundColor: 'transparent',
      borderWidth: 2,
      fill: false,
      tension: 0.42,
      pointRadius: 3,
      pointHoverRadius: 6,
      pointBackgroundColor: '#5b8cff',
      pointBorderColor: 'rgba(255,255,255,0.6)',
      pointBorderWidth: 1.5,
      borderDash: [5, 4],
    });
  }

  if (state.chart) {
    state.chart.data = chartData;
    state.chart.update({ duration: 600, easing: 'easeInOutCubic' });
    return;
  }

  state.chart = new Chart(ctx, {
    type: 'line',
    data: chartData,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 700,
        easing: 'easeOutQuart',
      },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(10, 16, 30, 0.95)',
          borderColor: 'rgba(41, 208, 255, 0.3)',
          borderWidth: 1,
          titleColor: 'rgba(255,255,255,0.8)',
          bodyColor: 'rgba(255,255,255,0.6)',
          padding: 10,
          cornerRadius: 10,
          titleFont: { family: 'Outfit', size: 12, weight: '500' },
          bodyFont:  { family: 'Outfit', size: 12 },
          callbacks: {
            title: (items) => items[0].label,
            label: (item) => ` ${item.dataset.label}: ${item.formattedValue}`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: {
            color: 'rgba(255,255,255,0.35)',
            font: { family: 'Outfit', size: 10 },
            maxRotation: 0,
            maxTicksLimit: 8,
          },
          border: { display: false },
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: {
            color: 'rgba(255,255,255,0.35)',
            font: { family: 'Outfit', size: 10 },
            callback: (v) => `${v}°`,
            maxTicksLimit: 5,
          },
          border: { display: false },
        },
      },
    },
  });
}

// Forecast tab switching
function setupForecastTabs() {
  document.querySelectorAll('.forecast-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.forecast-tab').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      renderForecastChart(btn.dataset.range);
    });
  });
}

// ─── VIEW MORE PANEL ─────────────────────────────────────────────
function setupViewMorePanel() {
  const panel   = document.getElementById('view-more-panel');
  const handle  = document.getElementById('drag-handle-bar');
  const content = document.getElementById('panel-content-scroll');

  // Click toggle
  handle.addEventListener('click', () => {
    togglePanel();
  });

  handle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePanel();
    }
  });

  // Touch drag
  let startY = 0, startTranslate = 0, currentTranslate = 0;
  let lastY = 0, lastTime = 0, velocity = 0;

  function getTranslate() {
    if (state.panelExpanded) return 0;
    const panelH = panel.offsetHeight;
    return panelH - 70; // collapsed: show only handle
  }

  function applyTranslate(y) {
    panel.style.transform = `translateY(${y}px)`;
  }

  handle.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
    startTranslate = currentTranslate;
    lastY = startY;
    lastTime = Date.now();
    velocity = 0;
    panel.style.transition = 'none';
  }, { passive: true });

  handle.addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    const now = Date.now();
    const dt = now - lastTime;
    if (dt > 0) velocity = (y - lastY) / dt;
    lastY = y;
    lastTime = now;

    const delta = y - startY;
    const newT = Math.max(0, startTranslate + delta);
    currentTranslate = newT;
    applyTranslate(newT);
  }, { passive: true });

  handle.addEventListener('touchend', () => {
    const panelH = panel.offsetHeight;
    const threshold = panelH * 0.3;

    panel.style.transition = 'transform 500ms cubic-bezier(0.16,1,0.3,1)';

    if (velocity > 0.5 || currentTranslate > threshold) {
      collapsePanel();
    } else {
      expandPanel();
    }
  });

  // Initial state (collapsed)
  currentTranslate = getTranslate();
}

function expandPanel() {
  const panel = document.getElementById('view-more-panel');
  state.panelExpanded = true;
  panel.classList.add('expanded');
  panel.setAttribute('aria-expanded', 'true');
  panel.style.transition = 'transform 500ms cubic-bezier(0.16,1,0.3,1)';
  panel.style.transform  = 'translateY(0)';
  panel.style.maxHeight  = '';
  triggerCardAnimations();
  updateSunArc();
}

function collapsePanel() {
  const panel = document.getElementById('view-more-panel');
  state.panelExpanded = false;
  panel.classList.remove('expanded');
  panel.setAttribute('aria-expanded', 'false');
  panel.style.transition = 'transform 500ms cubic-bezier(0.16,1,0.3,1)';
  panel.style.transform  = '';
}

function togglePanel() {
  if (state.panelExpanded) collapsePanel();
  else expandPanel();
}

// ─── DETAIL CARDS ─────────────────────────────────────────────────
function renderDetailCards() {
  if (!state.weather) return;
  const cur   = state.weather.current;
  const daily = state.weather.daily;
  const unit  = state.unit;

  // Real Feel
  const feelsC  = cur.apparent_temperature;
  const feelsOut = roundTemp(convertTemp(feelsC, unit));
  document.getElementById('realfeel-value').textContent = `${feelsOut}°`;
  const feelsDiff = feelsC - cur.temperature_2m;
  document.getElementById('realfeel-desc').textContent =
    Math.abs(feelsDiff) < 1 ? 'Same as temperature' :
    feelsDiff > 0 ? 'Feels warmer' : 'Feels cooler';

  // Wind
  const windKmh = cur.wind_speed_10m;
  const windDeg = cur.wind_direction_10m;
  const windDir = windDegToDir(windDeg);
  document.getElementById('wind-value').textContent = `${Math.round(windKmh)} km/h`;
  document.getElementById('wind-dir-text').textContent = `Direction: ${windDir}`;
  const needle = document.getElementById('compass-needle');
  if (needle) {
    needle.style.transform = `translateX(-50%) translateY(-100%) rotate(${windDeg}deg)`;
  }

  // Humidity
  const humidity = cur.relative_humidity_2m;
  document.getElementById('humidity-value').textContent = `${humidity}%`;
  document.getElementById('humidity-desc').textContent =
    humidity < 30 ? 'Very dry air' : humidity < 60 ? 'Comfortable' :
    humidity < 80 ? 'Moderately humid' : 'Very humid';
  // Arc
  const arc = document.getElementById('humidity-arc');
  if (arc) {
    const circumference = 201;
    const offset = circumference * (1 - humidity / 100);
    setTimeout(() => { arc.style.strokeDashoffset = offset; }, 300);
  }

  // UV
  const uvMax = daily?.uv_index_max?.[0] || 0;
  document.getElementById('uv-value').textContent = `UV ${Math.round(uvMax)}`;
  const uvLabels = ['Low', 'Low', 'Low', 'Moderate', 'Moderate', 'High', 'High', 'Very High', 'Very High', 'Very High', 'Extreme'];
  document.getElementById('uv-desc').textContent = uvLabels[Math.min(Math.round(uvMax), 10)] || 'Extreme';
  const uvPct = Math.min(uvMax / 11, 1) * 100;
  const uvInd = document.getElementById('uv-indicator');
  if (uvInd) { setTimeout(() => { uvInd.style.left = `${uvPct}%`; }, 300); }

  // Visibility (meters to km)
  const visMet = cur.visibility || 10000;
  const visKm  = (visMet / 1000).toFixed(1);
  document.getElementById('visibility-value').textContent = `${visKm} km`;
  document.getElementById('visibility-desc').textContent =
    visMet >= 10000 ? 'Excellent visibility' :
    visMet >= 5000  ? 'Good visibility' :
    visMet >= 1000  ? 'Moderate visibility' : 'Poor visibility';

  // Vis bars
  const visBars = document.getElementById('vis-bars');
  if (visBars) {
    visBars.innerHTML = '';
    const numBars = 8;
    const visRatio = Math.min(visMet / 10000, 1);
    for (let i = 0; i < numBars; i++) {
      const bar = document.createElement('div');
      bar.className = 'vis-bar';
      const active = i < Math.ceil(visRatio * numBars);
      const heightPct = 30 + (i / numBars) * 70;
      bar.style.height = `${heightPct}%`;
      bar.style.background = active
        ? `rgba(41, 208, 255, ${0.4 + (i / numBars) * 0.6})`
        : 'rgba(255,255,255,0.06)';
      setTimeout(() => { bar.style.height = `${heightPct}%`; }, 200 + i * 60);
      visBars.appendChild(bar);
    }
  }

  // Pressure
  const pressureHpa = cur.surface_pressure;
  document.getElementById('pressure-value').textContent = `${Math.round(pressureHpa)} hPa`;
  const normalPressure = 1013;
  const pressureDiff   = pressureHpa - normalPressure;
  document.getElementById('pressure-desc').textContent =
    Math.abs(pressureDiff) < 5 ? 'Normal pressure' :
    pressureDiff > 0 ? 'High pressure — clear skies likely' :
    'Low pressure — stormy weather possible';

  // Gauge
  const pressureRatio = Math.min(Math.max((pressureHpa - 950) / (1060 - 950), 0), 1);
  const pressureArc = document.getElementById('pressure-arc');
  const pressureNeedle = document.getElementById('pressure-needle');
  if (pressureArc) {
    const circumference = 126;
    setTimeout(() => {
      pressureArc.style.strokeDashoffset = circumference * (1 - pressureRatio);
    }, 300);
  }
  if (pressureNeedle) {
    const angle = (pressureRatio * 180) - 90;
    setTimeout(() => {
      pressureNeedle.setAttribute('transform', `rotate(${angle} 50 55)`);
    }, 300);
  }

  // AQI
  const aqiVal = state.aqi?.current?.european_aqi;
  if (aqiVal != null) {
    const aqiLevels = [
      { max: 20,  label: 'Good',      color: '#22c55e', pct: 10  },
      { max: 40,  label: 'Fair',      color: '#eab308', pct: 30  },
      { max: 60,  label: 'Moderate',  color: '#f97316', pct: 50  },
      { max: 80,  label: 'Poor',      color: '#ef4444', pct: 70  },
      { max: 100, label: 'Very Poor', color: '#7c3aed', pct: 90  },
    ];
    const level = aqiLevels.find(l => aqiVal <= l.max) || aqiLevels[aqiLevels.length - 1];
    const aqiBadge = document.getElementById('aqi-value');
    aqiBadge.textContent = level.label;
    aqiBadge.style.background  = `${level.color}22`;
    aqiBadge.style.color        = level.color;
    aqiBadge.style.border       = `1px solid ${level.color}44`;
    document.getElementById('aqi-desc').textContent = `AQI: ${Math.round(aqiVal)}`;
    const aqiInd = document.getElementById('aqi-indicator');
    if (aqiInd) { setTimeout(() => { aqiInd.style.left = `${level.pct}%`; }, 300); }
  } else {
    document.getElementById('aqi-value').textContent = 'N/A';
    document.getElementById('aqi-desc').textContent = 'Data unavailable';
  }
}

function triggerCardAnimations() {
  document.querySelectorAll('.detail-card').forEach(card => {
    card.classList.remove('animated');
    void card.offsetWidth; // force reflow
    card.classList.add('animated');
  });
}

// ─── SUN ARC ─────────────────────────────────────────────────────
function renderSunArc(sunriseISO, sunsetISO) {
  const sunriseFmt = formatTime(sunriseISO);
  const sunsetFmt  = formatTime(sunsetISO);

  document.getElementById('sunrise-time').textContent = sunriseFmt;
  document.getElementById('sunset-time').textContent  = sunsetFmt;
  document.getElementById('sunrise-svg-label').textContent = sunriseFmt;
  document.getElementById('sunset-svg-label').textContent  = sunsetFmt;

  const totalMins   = minutesBetween(sunriseISO, sunsetISO);
  document.getElementById('daylight-duration').textContent = durationToHHMM(totalMins);

  if (state.sunUpdater) clearInterval(state.sunUpdater);
  updateSunArc(sunriseISO, sunsetISO);
  state.sunUpdater = setInterval(() => updateSunArc(sunriseISO, sunsetISO), 60000);
}

function updateSunArc(sunriseISO, sunsetISO) {
  if (!sunriseISO) {
    const daily = state.weather?.daily;
    if (!daily?.sunrise) return;
    sunriseISO = daily.sunrise[0];
    sunsetISO  = daily.sunset[0];
  }

  const now          = new Date();
  const sunrise      = new Date(sunriseISO);
  const sunset       = new Date(sunsetISO);
  const totalMins    = minutesBetween(sunriseISO, sunsetISO);
  const elapsedMins  = (now - sunrise) / 60000;
  const ratio        = Math.max(0, Math.min(1, elapsedMins / totalMins));

  const sunNode      = document.getElementById('sun-node');
  const sunGlowOuter = document.getElementById('sun-glow-outer-circle');
  const sunPath      = document.getElementById('sun-path');

  if (!sunPath || !sunNode) return;

  const totalLength  = sunPath.getTotalLength();
  const point        = sunPath.getPointAtLength(totalLength * ratio);

  // Check if sun is below horizon (before sunrise or after sunset)
  const isBelowHorizon = now < sunrise || now > sunset;

  if (isBelowHorizon) {
    sunNode.setAttribute('cx', '-999');
    sunNode.setAttribute('cy', '-999');
    sunGlowOuter.setAttribute('cx', '-999');
    sunGlowOuter.setAttribute('cy', '-999');
  } else {
    sunNode.setAttribute('cx', point.x);
    sunNode.setAttribute('cy', point.y);
    sunGlowOuter.setAttribute('cx', point.x);
    sunGlowOuter.setAttribute('cy', point.y);
  }
}

// ─── RECOMMENDATIONS ─────────────────────────────────────────────
function renderRecommendations() {
  if (!state.weather) return;
  const cur   = state.weather.current;
  const daily = state.weather.daily;
  const aqi   = state.aqi?.current?.european_aqi;

  const temp     = cur.temperature_2m;
  const humidity = cur.relative_humidity_2m;
  const windKmh  = cur.wind_speed_10m;
  const uvMax    = daily?.uv_index_max?.[0] || 0;
  const code     = cur.weather_code;

  const dos   = [];
  const donts = [];

  // Temperature-based
  if (temp >= 30) {
    dos.push('Stay in shaded or air-conditioned areas during peak hours.');
    dos.push('Drink at least 3 liters of water throughout the day.');
    donts.push('Avoid intense outdoor exercise between 11 AM and 4 PM.');
  } else if (temp >= 20) {
    dos.push('Perfect weather for outdoor activities and walks.');
    dos.push('Light clothing is ideal for today\'s conditions.');
  } else if (temp >= 10) {
    dos.push('Layer up with a light jacket for comfort outdoors.');
    dos.push('Great day for a jog or cycling — moderate cool temps.');
  } else {
    dos.push('Wear a warm coat, gloves, and scarf when heading outside.');
    donts.push('Avoid prolonged outdoor exposure without proper warm clothing.');
  }

  // Humidity
  if (humidity > 85) {
    dos.push('Choose breathable, light-colored, loose-fitting clothing.');
    donts.push('Avoid strenuous outdoor exercise — high humidity increases heat stress.');
  } else if (humidity < 25) {
    dos.push('Apply moisturizer and stay hydrated to combat dry air.');
    donts.push('Avoid prolonged sun exposure — dry air can cause skin irritation.');
  }

  // Wind
  if (windKmh > 40) {
    dos.push('Secure outdoor furniture, plants, and loose objects.');
    donts.push('Avoid cycling or activities where gusts can be hazardous.');
    donts.push('Drive with extra caution — high winds can affect vehicles.');
  } else if (windKmh > 25) {
    dos.push('Wind-resistant clothing is recommended for outdoor outings.');
  }

  // UV
  if (uvMax >= 8) {
    dos.push('Apply SPF 50+ sunscreen and reapply every 2 hours.');
    dos.push('Wear UV-blocking sunglasses and a hat with a wide brim.');
    donts.push('Avoid direct sun exposure between 10 AM and 4 PM — extreme UV.');
  } else if (uvMax >= 5) {
    dos.push('Apply SPF 30+ sunscreen if spending time outdoors.');
    donts.push('Don\'t skip sunscreen even on partially cloudy days.');
  }

  // Rain / storms
  if ([51,53,55,61,63,65,80,81,82].includes(code)) {
    dos.push('Carry an umbrella or waterproof jacket.');
    donts.push('Avoid flood-prone areas and stay off unpaved roads after rain.');
  }
  if ([95,96,99].includes(code)) {
    dos.push('Stay indoors and avoid open fields or tall trees.');
    donts.push('Do not use electrical appliances unnecessarily during a thunderstorm.');
    donts.push('Avoid taking shelter under trees or near metal structures.');
  }

  // Fog
  if ([45,48].includes(code)) {
    dos.push('Use headlights when driving and maintain extra distance from vehicles.');
    donts.push('Avoid high-speed driving — fog significantly reduces visibility.');
  }

  // AQI
  if (aqi != null) {
    if (aqi > 80) {
      dos.push('Wear an N95 or P100 mask if going outdoors.');
      donts.push('Limit outdoor activities — air quality is poor today.');
      donts.push('Keep windows closed and use an air purifier indoors.');
    } else if (aqi > 40) {
      dos.push('Sensitive individuals should reduce prolonged outdoor exertion.');
    }
  }

  // General always-on tips
  if (dos.length === 0) dos.push('Enjoy the pleasant weather conditions today!');
  if (donts.length === 0) donts.push('No major weather concerns — have a great day!');

  // Render
  const dosList   = document.getElementById('dos-list');
  const dontsList = document.getElementById('donts-list');

  dosList.innerHTML   = '';
  dontsList.innerHTML = '';

  dos.slice(0, 4).forEach((text, i) => {
    const li = document.createElement('li');
    li.className = 'rec-item';
    li.style.animationDelay = `${i * 80}ms`;
    li.innerHTML = `<div class="rec-bullet-do">✓</div><span>${text}</span>`;
    dosList.appendChild(li);
  });

  donts.slice(0, 4).forEach((text, i) => {
    const li = document.createElement('li');
    li.className = 'rec-item';
    li.style.animationDelay = `${i * 80}ms`;
    li.innerHTML = `<div class="rec-bullet-dont">✕</div><span>${text}</span>`;
    dontsList.appendChild(li);
  });
}

// ─── INIT ────────────────────────────────────────────────────────
function init() {
  playOpeningAnimation();
  setupUnitToggle();
  setupForecastTabs();
  setupViewMorePanel();
}

document.addEventListener('DOMContentLoaded', init);
