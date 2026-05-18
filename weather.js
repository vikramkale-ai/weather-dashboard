#!/usr/bin/env node
'use strict';

const readline = require('readline');
const https = require('https');

const C = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  cyan:   '\x1b[36m',
  yellow: '\x1b[33m',
  green:  '\x1b[32m',
  blue:   '\x1b[34m',
  red:    '\x1b[31m',
};

const RULE  = '─'.repeat(54);
const DRULE = '═'.repeat(54);

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let raw = '';
      res.on('data', chunk => (raw += chunk));
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch (e) { reject(new Error('Failed to parse API response')); }
      });
    }).on('error', reject);
  });
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve =>
    rl.question(question, answer => { rl.close(); resolve(answer.trim()); })
  );
}

// WMO weather interpretation codes → icon + description
function weatherIcon(code) {
  if (code === 0)  return '☀️ ';
  if (code <= 2)   return '⛅ ';
  if (code === 3)  return '☁️ ';
  if (code <= 49)  return '🌫️ ';
  if (code <= 59)  return '🌦️ ';
  if (code <= 69)  return '🌧️ ';
  if (code <= 79)  return '❄️ ';
  if (code <= 84)  return '🌨️ ';
  if (code <= 99)  return '⛈️ ';
  return '🌡️ ';
}

function weatherDesc(code) {
  if (code === 0)  return 'Clear Sky';
  if (code <= 2)   return 'Partly Cloudy';
  if (code === 3)  return 'Overcast';
  if (code <= 49)  return 'Foggy';
  if (code <= 59)  return 'Drizzle';
  if (code <= 69)  return 'Rain';
  if (code <= 79)  return 'Snow';
  if (code <= 84)  return 'Rain Showers';
  if (code <= 99)  return 'Thunderstorm';
  return 'Unknown';
}

// Returns a padded day label for the forecast rows
function dayLabel(dateStr, index) {
  if (index === 1) return 'Tomorrow    ';
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).padEnd(12);
}

function section(label) {
  console.log(`\n  ${C.bold}${C.cyan}  ${label}${C.reset}`);
  console.log(`  ${C.blue}${RULE}${C.reset}\n`);
}

async function main() {
  console.log(`\n${C.bold}${C.cyan}  Weather Dashboard${C.reset}\n`);

  const city = await ask(`${C.yellow}  City: ${C.reset}`);
  if (!city) { console.log('  No city entered.'); process.exit(1); }

  console.log(`\n${C.dim}  Looking up "${city}"...${C.reset}`);

  const geo = await httpGet(
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  );

  if (!geo.results?.length) {
    console.log(`\n${C.red}  City not found: "${city}"${C.reset}\n`);
    process.exit(1);
  }

  const { name, country, latitude, longitude, timezone } = geo.results[0];

  console.log(`${C.dim}  Fetching weather for ${name}, ${country}...${C.reset}`);

  const w = await httpGet(
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
    `&timezone=${encodeURIComponent(timezone)}&forecast_days=4`
  );

  if (w.error) {
    console.log(`\n${C.red}  API error: ${w.reason ?? 'unknown'}${C.reset}\n`);
    process.exit(1);
  }

  const cur = w.current;
  const d   = w.daily;
  const icon = weatherIcon(cur.weather_code);
  const desc = weatherDesc(cur.weather_code);

  // ── Location header ──────────────────────────────────────────────
  console.log(`\n  ${C.blue}${DRULE}${C.reset}`);
  console.log(`  ${C.bold}  ${name}, ${country}${C.reset}   ${C.dim}${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°${C.reset}`);
  console.log(`  ${C.blue}${DRULE}${C.reset}`);

  // ── Current conditions ───────────────────────────────────────────
  section('Current Conditions');

  console.log(`    ${icon}  ${C.bold}${C.yellow}${cur.temperature_2m}°C${C.reset}   ${C.dim}Feels like ${cur.apparent_temperature}°C${C.reset}`);
  console.log(`         ${C.bold}${C.cyan}${desc}${C.reset}\n`);
  console.log(`    ${C.dim}Humidity :${C.reset}  ${C.bold}${cur.relative_humidity_2m}%${C.reset}`);
  console.log(`    ${C.dim}Wind     :${C.reset}  ${C.bold}${cur.wind_speed_10m} km/h${C.reset}`);

  // ── 3-day forecast ───────────────────────────────────────────────
  section('3-Day Forecast');

  for (let i = 1; i <= 3; i++) {
    const fi   = weatherIcon(d.weather_code[i]);
    const lbl  = dayLabel(d.time[i], i);
    const hi   = `${C.yellow}↑ ${String(d.temperature_2m_max[i]).padStart(4)}°C${C.reset}`;
    const lo   = `${C.dim}↓ ${String(d.temperature_2m_min[i]).padStart(4)}°C${C.reset}`;
    const rain = `${C.blue}${(d.precipitation_sum[i] ?? 0).toFixed(1).padStart(5)} mm${C.reset}`;
    console.log(`    ${fi}  ${C.bold}${lbl}${C.reset}  ${hi}   ${lo}   ${rain}`);
  }

  // ── Footer ───────────────────────────────────────────────────────
  console.log(`\n  ${C.blue}${DRULE}${C.reset}`);
  console.log(`  ${C.dim}  open-meteo.com  ·  ${new Date(cur.time).toLocaleString()}${C.reset}\n`);
}

main().catch(err => {
  console.error(`\n${C.red}  Error: ${err.message}${C.reset}\n`);
  process.exit(1);
});
