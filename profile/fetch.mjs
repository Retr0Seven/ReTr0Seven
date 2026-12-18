import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const config = JSON.parse(await fs.readFile(new URL('config.json', import.meta.url), 'utf8'));
const login = encodeURIComponent(config.username);
const dataDir = new URL('data/', import.meta.url);
const target = new URL('github.json', dataDir);
const token = process.env.GITHUB_TOKEN;

async function request(url) {
  const headers = { 'User-Agent': 'retro-profile-cards' };
  if (url.origin === 'https://api.github.com') {
    headers.Accept = 'application/vnd.github+json';
    if (token) headers.Authorization = 'Bearer ' + token;
  }
  const response = await fetch(url, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`GitHub returned HTTP ${response.status} for ${url.pathname}`);
  }
  return response;
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1];
}

function parseCalendar(html, today) {
  const countsById = new Map();
  for (const [, tag, label] of html.matchAll(/(<tool-tip\b[^>]*>)\s*((?:No|[\d,]+) contributions? on [^<]+)<\/tool-tip>/g)) {
    const count = label.startsWith('No') ? 0 : Number(label.split(' ')[0].replaceAll(',', ''));
    countsById.set(attribute(tag, 'for'), count);
  }

  const countsByDate = new Map();
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const count = countsById.get(attribute(tag, 'id'));
    if (Number.isSafeInteger(count)) countsByDate.set(attribute(tag, 'data-date'), count);
  }

  return Array.from({ length: 365 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + index - 364);
    const key = date.toISOString().slice(0, 10);
    const count = countsByDate.get(key);
    if (count === undefined) throw new Error(`The public contribution calendar is missing ${key}`);
    return { date: key, count };
  });
}

async function publicRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const url = new URL(`/users/${login}/repos?type=owner&per_page=100&page=${page}`, 'https://api.github.com');
    const batch = await (await request(url)).json();
    repos.push(...batch.filter(repo => !repo.private && !repo.fork));
    if (batch.length < 100) return repos;
  }
}

async function publicLanguages(repos) {
  const languages = new Map();
  for (const repo of repos) {
    const name = encodeURIComponent(repo.name);
    const url = new URL(`/repos/${login}/${name}/languages`, 'https://api.github.com');
    const bytesByName = await (await request(url)).json();
    for (const [language, bytes] of Object.entries(bytesByName)) {
      languages.set(language, (languages.get(language) ?? 0) + bytes);
    }
  }
  return [...languages].map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en'));
}

function summarize(days) {
  let total = 0;
  let activeDays = 0;
  let bestWeek = 0;
  let weekTotal = 0;
  let longestStreak = 0;
  let longestStart = '';
  let longestEnd = '';
  let run = 0;

  days.forEach(({ date, count }, i) => {
    total += count;
    weekTotal += count - (i >= 7 ? days[i - 7].count : 0);
    bestWeek = Math.max(bestWeek, weekTotal);
    if (!count) {
      run = 0;
      return;
    }
    activeDays++;
    run++;
    if (run > longestStreak) {
      longestStreak = run;
      longestStart = days[i - run + 1].date;
      longestEnd = date;
    }
  });

  let currentStreak = 0;
  let index = days.length - (days.at(-1).count === 0 ? 2 : 1);
  for (; index >= 0 && days[index].count > 0; index--) currentStreak++;
  return { total, activeDays, bestWeek, currentStreak, longestStreak, longestStart, longestEnd };
}

async function main() {
  const today = new Date();
  const [calendar, repos] = await Promise.all([
    request(new URL(`https://github.com/users/${login}/contributions`)),
    publicRepos(),
  ]);
  const days = parseCalendar(await calendar.text(), today);
  const languages = await publicLanguages(repos);
  const stars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const data = { ...summarize(days), days, languages, stars, repos: repos.length };

  await fs.mkdir(dataDir, { recursive: true });
  const temporary = new URL('github.json.tmp', dataDir);
  await fs.writeFile(temporary, JSON.stringify(data) + '\n');
  await fs.rename(temporary, target);
  console.log(`Fetched ${days.length} days and ${repos.length} public, non-fork repositories.`);
}

try {
  await main();
} catch (error) {
  console.error(`Profile data refresh failed: ${error.message}`);
  process.exitCode = 1;
}
