#!/usr/bin/env node
/*
 * Rebuild the GitHub fields in data.json from the public GitHub API.
 * Freebuff fields (tokens, burn, watchers, alerts, artifacts, rules) are kept as they are.
 * Also updates the inline snapshot in index.html so the page works when opened from disk.
 *
 * Run: node scripts/refresh.mjs
 * Optional env: GITHUB_USER (default BlizzardVSCODE), GITHUB_TOKEN (raises the rate limit).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = process.env.GITHUB_USER || 'BlizzardVSCODE';
const TOKEN = process.env.GITHUB_TOKEN || '';
const API = 'https://api.github.com';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'
];

/* Extra facts that the GitHub API does not carry. */
const EXTRAS = {
  'mouse-manager-pro': {
    kind: 'Windows app',
    site: 'https://mouse-manager-pro-dashboard.vercel.app',
    siteLabel: 'App and dashboard'
  },
  'freebuff-stats': {
    kind: 'This ledger',
    site: 'https://blizzardvscode.github.io/freebuff-stats/',
    siteLabel: 'Live ledger',
    description: "Srijan's Freebuff ledger: a calm, public single-page ledger of Freebuff and GitHub activity."
  }
};

const HERO_NOTE = "A calm, public count of Srijan's work on GitHub and in Freebuff. GitHub numbers refresh from the API. Freebuff-only numbers say Not yet until they are pasted in from the app.";

function pad2(value) {
  return String(value).padStart(2, '0');
}

function isoDay(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

async function gh(url) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${OWNER}-freebuff-ledger`
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 180);
    throw new Error(`GitHub ${response.status} for ${url}: ${body}`);
  }
  return response.json();
}

async function paginate(pathname, maxPages = 10) {
  const items = [];
  const joiner = pathname.includes('?') ? '&' : '?';
  for (let page = 1; page <= maxPages; page += 1) {
    const batch = await gh(`${API}${pathname}${joiner}per_page=100&page=${page}`);
    if (!Array.isArray(batch) || !batch.length) break;
    items.push(...batch);
    if (batch.length < 100) break;
  }
  return items;
}

function countStreaks(activeDays, endDate) {
  const sorted = activeDays.slice().sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  sorted.forEach((iso) => {
    const date = new Date(`${iso}T00:00:00Z`);
    if (prev && Math.round((date - prev) / 86400000) === 1) run += 1;
    else run = 1;
    if (run > longest) longest = run;
    prev = date;
  });

  let current = 0;
  if (sorted.length) {
    const last = new Date(`${sorted[sorted.length - 1]}T00:00:00Z`);
    const gap = Math.round((endDate - last) / 86400000);
    if (gap === 0 || gap === 1) {
      current = 1;
      let cursor = last;
      for (let index = sorted.length - 2; index >= 0; index -= 1) {
        const day = new Date(`${sorted[index]}T00:00:00Z`);
        if (Math.round((cursor - day) / 86400000) === 1) {
          current += 1;
          cursor = day;
        } else {
          break;
        }
      }
    }
  }
  return { current, longest };
}

async function main() {
  const dataPath = path.join(ROOT, 'data.json');
  const htmlPath = path.join(ROOT, 'index.html');
  const data = JSON.parse(await readFile(dataPath, 'utf8'));
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const reposRaw = (await paginate(`/users/${OWNER}/repos?type=owner&sort=pushed`))
    .filter((repo) => !repo.private);

  const activityMap = new Map();
  let totalCommits = 0;
  let totalReleases = 0;
  let totalPRs = 0;
  let totalIssues = 0;
  const repoItems = [];

  for (const repo of reposRaw) {
    const base = `/repos/${OWNER}/${repo.name}`;
    const commits = await paginate(`${base}/commits?author=${encodeURIComponent(OWNER)}`);
    const releases = await paginate(`${base}/releases`);
    const pulls = await paginate(`${base}/pulls?state=all`);
    const issues = await paginate(`${base}/issues?state=all`);

    const ownPulls = pulls.filter((item) => item.user && item.user.login === OWNER).length;
    const ownIssues = issues.filter((item) => !item.pull_request && item.user && item.user.login === OWNER).length;
    const commitDays = new Set();
    commits.forEach((commit) => {
      const date = (commit.commit && commit.commit.author && commit.commit.author.date) || '';
      const day = date.slice(0, 10);
      if (!day) return;
      commitDays.add(day);
      activityMap.set(day, (activityMap.get(day) || 0) + 1);
    });

    const latest = releases.slice().sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')))[0] || null;
    const extra = EXTRAS[repo.name] || {};

    totalCommits += commits.length;
    totalReleases += releases.length;
    totalPRs += ownPulls;
    totalIssues += ownIssues;

    repoItems.push({
      name: repo.name,
      description: extra.description || repo.description || '',
      language: repo.language || '',
      fork: Boolean(repo.fork),
      kind: extra.kind || (repo.fork ? 'Fork' : 'Repository'),
      url: repo.html_url,
      site: extra.site || repo.homepage || '',
      siteLabel: extra.siteLabel || (repo.homepage ? 'Homepage' : ''),
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      commits: commits.length,
      releases: releases.length,
      pullRequests: ownPulls,
      issues: ownIssues,
      created: (repo.created_at || '').slice(0, 10),
      pushed: (repo.pushed_at || '').slice(0, 10),
      latestRelease: latest
        ? {
            tag: latest.tag_name || latest.name || '',
            name: latest.name || latest.tag_name || '',
            date: (latest.published_at || '').slice(0, 10),
            url: latest.html_url || ''
          }
        : null,
      commitDays: commitDays.size
    });
  }

  repoItems.sort((a, b) => (b.commits - a.commits) || a.name.localeCompare(b.name));
  repoItems.forEach((item) => delete item.commitDays);

  const projects = repoItems
    .filter((item) => item.commits > 0)
    .map((item) => ({ name: item.name, commits: item.commits }));

  const activityByDay = Array.from(activityMap.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const activeDays = activityByDay.filter((day) => day.count > 0).map((day) => day.date);
  const streaks = countStreaks(activeDays, today);

  const githubIds = new Set(['repos', 'commits', 'releases', 'pullRequests']);
  const extraGlance = (Array.isArray(data.glance) ? data.glance : [])
    .filter((item) => item && !githubIds.has(item.id))
    .map((item) => (item.id === 'chats' && item.value === null ? { ...item, note: '' } : item));
  const glance = [
    { id: 'repos', value: repoItems.length, label: 'public repositories' },
    { id: 'commits', value: totalCommits, label: 'commits by Srijan' },
    { id: 'releases', value: totalReleases, label: 'releases' },
    { id: 'pullRequests', value: totalPRs, label: 'pull requests' },
    ...extraGlance
  ];
  if (!glance.some((item) => item.id === 'chats')) {
    glance.push({ id: 'chats', value: null, label: 'Freebuff chats', note: '' });
  }

  const meta = data.meta || {};
  data.meta = {
    ...meta,
    title: meta.title || "Srijan's Freebuff ledger",
    owner: meta.owner || 'Srijan',
    handle: OWNER,
    date: isoDay(today),
    dateLabel: `${today.getUTCDate()} ${MONTHS[today.getUTCMonth()]} ${today.getUTCFullYear()}`,
    dateShort: `${pad2(today.getUTCDate())}.${pad2(today.getUTCMonth() + 1)}.${today.getUTCFullYear()}`,
    snapshotTime: `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())} UTC`,
    cadence: 'Refreshed from GitHub',
    heroNote: meta.heroNote || HERO_NOTE,
    refreshedAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z')
  };
  data.glance = glance;
  data.projects = projects;
  data.activityByDay = activityByDay;
  data.streaks = streaks;
  data.repos = {
    items: repoItems,
    totals: {
      repos: repoItems.length,
      commits: totalCommits,
      releases: totalReleases,
      pullRequests: totalPRs,
      issues: totalIssues
    },
    source: `GitHub API for @${OWNER} at snapshot time`
  };

  const json = `${JSON.stringify(data, null, 2)}\n`;
  if (/[\u2013\u2014]/.test(json)) {
    throw new Error('data.json contains an en dash or em dash. Remove it and run again.');
  }

  await writeFile(dataPath, json, 'utf8');

  const html = await readFile(htmlPath, 'utf8');
  const pattern = /(<script id="data-fallback" type="application\/json">)[\s\S]*?(<\/script>)/;
  if (!pattern.test(html)) throw new Error('index.html has no data-fallback block.');
  const inline = JSON.stringify(data).replace(/</g, '\\u003c');
  await writeFile(htmlPath, html.replace(pattern, (match, open, close) => `${open}${inline}${close}`), 'utf8');

  console.log(`Snapshot ${data.meta.date} ${data.meta.snapshotTime}`);
  console.log(`Repos: ${repoItems.length}, commits: ${totalCommits}, releases: ${totalReleases}, PRs: ${totalPRs}, issues: ${totalIssues}`);
  console.log(`Active days: ${activeDays.length}, current streak: ${streaks.current}, longest: ${streaks.longest}`);
  repoItems.forEach((item) => console.log(`  ${item.name}: ${item.commits} commits, ${item.releases} releases, ${item.pullRequests} PRs, ${item.issues} issues`));
}

main().catch((error) => {
  console.error('Refresh failed:', error.message);
  process.exit(1);
});
