import fs from 'node:fs';


const profile = new URL('./', import.meta.url);
const root = new URL('../', profile);
const config = JSON.parse(fs.readFileSync(new URL('config.json', profile), 'utf8'));
const dataFile = new URL('data/github.json', profile);
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const portrait = fs.readFileSync(new URL('assets/portrait.txt', root), 'utf8').trimEnd().split(/\r?\n/);
const palettes = {
  dark: { bg: '#0e1717', panel: '#142422', border: '#274039', text: '#e5f7ef', muted: '#9abfb0', accent: '#65e5ac', levels: ['#1b302a', '#2b6850', '#36a578', '#54c999', '#83f9be'] },
  light: { bg: '#f3f8f5', panel: '#e5f1e9', border: '#b8d2c1', text: '#132e21', muted: '#426b57', accent: '#087347', levels: ['#dcebe1', '#a6d9b9', '#5ebf8a', '#248657', '#075e38'] },
};
const glyphs = {
  R: '11110 10001 10001 11110 10100 10010 10001',
  E: '11111 10000 10000 11110 10000 10000 11111',
  T: '11111 00100 00100 00100 00100 00100 00100',
  O: '01110 10001 10001 10001 10001 10001 01110',
};
const font = 'ui-monospace,SFMono-Regular,Consolas,Liberation Mono,monospace';
const formatter = new Intl.NumberFormat('en-US');
const format = value => Number.isFinite(value) ? formatter.format(value) : '—';
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const motion = '<style>@media(prefers-reduced-motion:no-preference){.cursor{animation:blink .7s step-end 3}@keyframes blink{50%{opacity:0}}}</style>';
const cards = new Map();
const square = (x, y, size) => 'M' + x + ' ' + y + 'h' + size + 'v' + size + 'h-' + size + 'z';
const path = (d, fill, extra = '') => d ? '<path d="' + d + '" fill="' + fill + '"' + extra + '/>' : '';
const rect = (x, y, w, h, fill, radius = 0, extra = '') =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + radius + '" fill="' + fill + '"' + extra + '/>';
const text = (x, y, label, size, color, weight = 400, anchor = 'start') =>
  '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + color + '"' +
  (weight === 400 ? '' : ' font-weight="' + weight + '"') +
  (anchor === 'start' ? '' : ' text-anchor="' + anchor + '"') + '>' + escape(label) + '</text>';

function save(file, content) {
  const url = new URL(file, root);
  if (!fs.existsSync(url) || fs.readFileSync(url, 'utf8') !== content) fs.writeFileSync(url, content);
}

function write(name, theme, p, width, height, body, alt) {
  const bg = rect(1, 1, width - 2, height - 2, p.bg, 22, ' stroke="' + p.border + '" stroke-width="2"');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' +
    width + ' ' + height + '" role="img" font-family="' + font + '"><title>' + escape(alt) + '</title>' + bg + body + '</svg>\n';
  save('profile/cards/' + name + '-' + theme + '.svg', svg);
  cards.set(name, alt);
}

function heading(p, label, width) {
  return text(34, 48, label, 32, p.text, 700) + rect(34, 65, width - 68, 2, p.border, 1);
}

function pixelPortrait(p) {
  const dimension = 32;
  const levels = Array(5).fill('');
  const shades = ' .:-=+*cCsS#%@';
  const columns = Math.max(...portrait.map(row => row.length));
  for (let y = 0; y < dimension; y++) {
    const row = portrait[Math.floor((y + .5) * portrait.length / dimension)] ?? '';
    for (let x = 0; x < dimension; x++) {
      const value = Math.max(0, shades.indexOf(row[Math.floor((x + .5) * columns / dimension)]));
      const level = Math.round(4 * value / (shades.length - 1));
      if (level > 0) levels[level] += square(41 + x * 8, 41 + y * 8, 7);
    }
  }
  return rect(35, 35, 267, 267, p.panel, 18) + levels.map((d, i) => path(d, p.levels[i])).join('');
}

function header(p) {
  const size = 28;
  const x = 346;
  const y = 84;
  let pixels = '';
  Array.from(config.displayName).forEach((letter, index) => {
    glyphs[letter]?.split(' ').forEach((row, r) => {
      Array.from(row).forEach((bit, column) => {
        if (bit === '1') pixels += square(x + (index * 6 + column) * size, y + r * size, size - 3);
      });
    });
  });
  return pixelPortrait(p) + text(x, 56, '@' + config.username, 28, p.muted, 500) +
    path(pixels, p.accent) + motion +
    rect(x + config.displayName.length * 6 * size, y + 6 * size, size - 3, size - 3, p.accent, 2, ' class="cursor"') +
    text(x, 339, config.role, 32, p.text, 600) + text(x, 382, config.location, 28, p.muted);
}

function about(p) {
  let s = heading(p, 'git log --graph', 1280) + rect(54, 112, 3, 198, p.levels[2], 1);
  config.about.forEach(([label, message], i) => {
    const y = 120 + i * 62;
    s += rect(45, y - 14, 21, 21, p.accent, 4) +
      text(85, y + 4, label, 27, p.accent, 700) + text(255, y + 4, message, 30, p.text, 500);
  });
  return s;
}

function stack(p) {
  let s = heading(p, 'Toolkit', 1280);
  config.stack.forEach(([abbr, label], i) => {
    const x = 34 + (i % 8) * 152;
    const y = 90 + Math.floor(i / 8) * 113;
    s += rect(x, y, 142, 100, p.panel, 11) + rect(x + 10, y + 12, 43, 43, p.bg, 6) +
      text(x + 32, y + 41, abbr, 22, p.accent, 700, 'middle') + text(x + 10, y + 81, label, label.length > 12 ? 16 : 18, p.text, 500);
  });
  return s;
}

function stats(p) {
  let s = heading(p, 'GitHub activity', 630);
  const rows = [
    ['Contributions', data?.total],
    ['Active days', data?.activeDays],
    ['Best 7-day stretch', data?.bestWeek],
    ['Public repositories', data?.repos],
    ['Stars on public repositories', data?.stars],
  ];
  rows.forEach(([label, count], i) => {
    const y = 88 + i * 50;
    s += rect(34, y, 562, 43, p.panel, 8) + text(48, y + 29, label, 22, p.text, 500) +
      text(580, y + 29, format(count), 25, p.accent, 700, 'end');
  });
  return s + text(34, 380, '365-day activity · owned, non-fork repos', 19, p.muted);
}

const languageColors = {
  dark: ['#83f9be', '#40be9f', '#74a8dc', '#d0ad75', '#c9a0d5', '#a2b68a', '#879b95'],
  light: ['#075e38', '#248657', '#3f82b3', '#9c6d23', '#8d5da3', '#607d42', '#637871'],
};

function languageData() {
  const all = data?.languages ?? [];
  const total = all.reduce((sum, item) => sum + item.bytes, 0);
  if (!total) return [];
  const visible = all.slice(0, 6);
  const others = total - visible.reduce((sum, item) => sum + item.bytes, 0);
  if (others) visible.push({ name: 'Other', bytes: others });
  return visible.map(item => ({ name: item.name, percent: 100 * item.bytes / total }));
}

function languages(p, theme, entries) {
  let s = heading(p, 'Languages', 630);
  const colors = languageColors[theme];
  const segments = Array(entries.length || 1).fill('');
  const quotas = entries.map(item => Math.floor(item.percent));
  const remainders = entries.map((item, i) => [i, item.percent - quotas[i]]).sort((a, b) => b[1] - a[1]);
  const remaining = 100 - quotas.reduce((sum, size) => sum + size, 0);
  remainders.slice(0, remaining).forEach(([i]) => quotas[i]++);
  const segmentAt = quotas.flatMap((quota, i) => Array(quota).fill(i));
  for (let i = 0; i < 100; i++) {
    segments[segmentAt[i] ?? 0] += square(34 + i % 10 * 24, 94 + Math.floor(i / 10) * 24, 19);
  }
  s += segments.map((d, i) => path(d, entries.length ? colors[i] : p.levels[0])).join('');
  entries.forEach((entry, i) => {
    const y = 116 + i * 33;
    s += rect(292, y - 17, 18, 18, colors[i], 3) + text(324, y, entry.name, 22, p.text, 600) +
      text(596, y, entry.percent.toFixed(1) + '%', 20, p.muted, 600, 'end');
  });
  const note = data ? 'Source bytes · owned public, non-fork repos' : 'Awaiting the first GitHub refresh';
  if (data && !entries.length) s += text(291, 116, 'No source bytes reported', 21, p.muted);
  return s + text(34, 380, note, 19, p.muted);
}

function streak(p) {
  let s = heading(p, 'Contribution calendar', 1280);
  const days = data?.days ?? [];
  const peak = Math.max(1, ...days.map(day => day.count));
  const offset = days.length ? new Date(days[0].date + 'T00:00:00Z').getUTCDay() : 0;
  const levels = Array(5).fill('');
  let longest = '';
  const count = days.length || 365;
  for (let i = 0; i < count; i++) {
    const day = days[i];
    const j = i + offset;
    const x = 34 + Math.floor(j / 7) * 16;
    const y = 112 + j % 7 * 16;
    const level = day?.count ? Math.min(4, Math.ceil(day.count / peak * 4)) : 0;
    levels[level] += square(x, y, 13);
    if (day?.count && day.date >= data.longestStart && day.date <= data.longestEnd) {
      longest += square(x + 2, y + 2, 9);
    }
  }
  s += levels.map((d, i) => path(d, p.levels[i])).join('');
  s += path(longest, 'none', ' stroke="' + p.text + '" stroke-width="1.5"');
  s += text(34, 96, data ? days[0].date + ' → ' + days.at(-1).date : 'Awaiting the first GitHub refresh', 21, p.muted);
  s += text(34, 268, '365-day calendar · outlines mark the longest streak', 22, p.muted);
  [['Contributions', data?.total], ['Current streak', data?.currentStreak], ['Longest streak', data?.longestStreak]]
    .forEach(([label, value], i) => {
      const y = 116 + i * 49;
      s += text(923, y, label, 23, p.muted) +
        text(1246, y, format(value) + (i && Number.isFinite(value) ? ' d' : ''), 30, p.text, 700, 'end');
    });
  return s;
}

function project(p, item) {
  let s = rect(34, 31, 14, 14, p.accent, 3) + text(60, 45, item.status.toUpperCase(), 18, p.muted, 600) +
    text(34, 95, item.title, 38, p.text, 700);
  item.description.forEach((line, i) => { s += text(34, 137 + i * 30, line, 24, p.muted); });
  let x = 34;
  item.tags.forEach(tag => {
    const width = tag.length * 12 + 27;
    s += rect(x, 197, width, 40, p.panel, 8) + text(x + 13, 224, tag, 20, p.accent, 600);
    x += width + 10;
  });
  return s + (item.url ? text(596, 228, '↗', 30, p.accent, 700, 'end') : '');
}

function footer(p) {
  return text(34, 44, '$ git status', 27, p.text, 600) +
    text(34, 83, 'Working tree clean', 25, p.accent, 600) +
    text(1246, 83, 'RETRO / ' + config.username, 25, p.muted, 500, 'end');
}

const entries = languageData();
const activityAlt = data ? 'GitHub activity in 365 days: ' + format(data.total) + ' contributions across ' +
  format(data.activeDays) + ' active days; best 7-day stretch ' + format(data.bestWeek) + '; ' +
  format(data.repos) + ' owned public non-fork repositories and ' + format(data.stars) + ' stars.' :
  'GitHub activity awaiting its first refresh';
const streakAlt = data ? '365-day contribution calendar. Current streak ' + data.currentStreak +
  ' days. Longest streak ' + data.longestStreak + ' days.' : 'Contribution calendar awaiting its first refresh';
const languageAlt = entries.length ? 'Public repository languages by source bytes: ' +
  entries.map(item => item.name + ' ' + item.percent.toFixed(1) + '%').join(', ') : 'Public repository languages';

fs.mkdirSync(new URL('cards/', profile), { recursive: true });
for (const [theme, p] of Object.entries(palettes)) {
  const card = (name, width, height, body, alt) => write(name, theme, p, width, height, body, alt);
  card('header', 1280, 420, header(p), config.displayName + ' · ' + config.fullName + ', ' + config.role);
  card('about', 1280, 342, about(p), config.about.map(([, message]) => message).join(' '));
  card('stack', 1280, 320, stack(p), 'Toolkit: ' + config.stack.map(([, name]) => name).join(', '));
  card('stats', 630, 407, stats(p), activityAlt);
  card('languages', 630, 407, languages(p, theme, entries), languageAlt);
  card('streak', 1280, 293, streak(p), streakAlt);
  config.projects.forEach((item, i) => card('project-' + (i + 1), 630, 260, project(p, item),
    item.title + ': ' + item.description.join(' ')));
  config.links.forEach((link, i) => card('link-' + (i + 1), 320, 66,
    rect(20, 25, 15, 15, p.accent, 3) + text(47, 41, link.label, 20, p.text, 700) +
    text(295, 41, '↗', 22, p.accent, 700, 'end'), link.label));
  card('footer', 1280, 114, footer(p), 'Working tree clean');
}

function picture(name, width) {
  const base = 'profile/cards/' + name;
  return '<picture><source media="(prefers-color-scheme: dark)" srcset="' + base + '-dark.svg">' +
    '<source media="(prefers-color-scheme: light)" srcset="' + base + '-light.svg">' +
    '<img alt="' + escape(cards.get(name)) + '" src="' + base + '-dark.svg" width="' + width + '"></picture>';
}

const link = (url, body) => url ? '<a href="' + escape(url) + '">' + body + '</a>' : body;
const center = body => '<div align="center">\n' + body + '\n</div>';
const projectRow = items => center(items.map((item, i) => link(item.url, picture('project-' + (i + 1), '49%'))).join('\n'));
const bio = '<p><strong>' + escape(config.fullName) + '</strong>' +
  '<br>' + escape(config.bio) + '</p>';
const markdown = [
  '<!-- Generated by profile/render.mjs. Edit profile/config.json. -->',
  center(picture('header', '100%') + '\n' + bio),
  center(picture('about', '100%')) + '\n\n' +
    'Google Cybersecurity Professional Certificate · CS50 Introduction to Cybersecurity',
  center(picture('stack', '100%')),
  center(picture('stats', '49%') + '\n' + picture('languages', '49%')),
  center(picture('streak', '100%')),
  '## Selected projects',
  projectRow(config.projects),
  '## Contact and links',
  center(config.links.map((item, i) => link(item.url, picture('link-' + (i + 1), '31%'))).join('\n')),
  '<sub>GitHub data refreshed daily · [How the cards work](profile/README.md) · [Credits](CREDITS.md)</sub>',
  center(picture('footer', '100%')),
].join('\n\n') + '\n';
save('README.md', markdown);

const previewImage = (theme, name) =>
  '<img src="cards/' + name + '-' + theme + '.svg" alt="' + escape(cards.get(name)) + '">';
const previewSection = theme => {
  const img = name => previewImage(theme, name);
  const grid = (children, columns = 'two') => '<div class="' + columns + '">' + children.join('') + '</div>';
  return '<section class="' + theme + '"><h2>' + (theme === 'dark' ? 'Dark' : 'Light') + ' mode</h2>' +
    img('header') + bio + img('about') + img('stack') + grid([img('stats'), img('languages')]) +
    img('streak') + '<h3>Selected projects</h3>' + grid(config.projects.map((item, i) => link(item.url, img('project-' + (i + 1))))) +
    '<h3>Contact and links</h3>' + grid(config.links.map((item, i) => link(item.url, img('link-' + (i + 1)))), 'three') +
    img('footer') + '</section>';
};
save('profile/preview.html', '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>RETRO cards preview</title>' +
  '<style>body{margin:0;font:16px system-ui;background:#172525}section{max-width:900px;margin:24px auto;padding:20px}' +
  '.light{color:#132e21;background:#fff}.dark{background:#0d1117;color:#e5f7ef}' +
  'img{width:100%;height:auto;display:block;margin:8px 0}p{text-align:center}h2,h3{margin:12px 0}' +
  '.two,.three{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}' +
  '.three{grid-template-columns:repeat(3,minmax(0,1fr))}' +
  '@media(max-width:580px){.two,.three{grid-template-columns:1fr;gap:0}section{padding:12px}}</style>' +
  '</head><body>' + ['dark', 'light'].map(previewSection).join('') + '</body></html>\n');

console.log('Rendered ' + cards.size * Object.keys(palettes).length + ' SVG cards and README.');