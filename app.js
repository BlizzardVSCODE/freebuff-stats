/* Srijan's Freebuff ledger: data renderer and interactions */
(() => {
  'use strict';

  document.documentElement.classList.add('js');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const SMALL_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen', 'twenty'
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'
  ];
  const DAY_MS = 86400000;
  const GRID_WEEKS = 26;

  function pad2(value) {
    return String(Math.max(0, Math.round(Number(value) || 0))).padStart(2, '0');
  }

  function fmtCount(value, pad = 0) {
    const number = Math.max(0, Math.round(Number(value) || 0));
    if (pad) return String(number).padStart(pad, '0');
    return number.toLocaleString('en-US');
  }

  function word(value, upper = false) {
    const number = Math.round(Number(value) || 0);
    const text = number >= 0 && number < SMALL_WORDS.length ? SMALL_WORDS[number] : fmtCount(number);
    return upper ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  function plural(value, singular, many) {
    return Number(value) === 1 ? singular : many;
  }

  function isNumeric(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function upperFirst(text) {
    const value = String(text || '');
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setText(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text === undefined || text === null ? '' : String(text);
  }

  function parseISO(iso) {
    const parts = String(iso || '').split('-').map(Number);
    const year = parts[0] || 1970;
    const month = parts[1] || 1;
    const day = parts[2] || 1;
    return new Date(Date.UTC(year, month - 1, day));
  }

  function isoOf(date) {
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  }

  function shortMonth(date) {
    return MONTHS_SHORT[date.getUTCMonth()] || '';
  }

  function longMonth(date) {
    return MONTHS_LONG[date.getUTCMonth()] || '';
  }

  function longDate(date) {
    return `${date.getUTCDate()} ${longMonth(date)} ${date.getUTCFullYear()}`;
  }

  function makeCount(target, className = '', pad = 0) {
    const value = Number(target) || 0;
    const node = create('span', ('count ' + className).trim());
    node.dataset.count = String(value);
    if (pad) node.dataset.pad = String(pad);
    node.textContent = fmtCount(reduceMotion.matches ? value : 0, pad);
    return node;
  }

  function resetCount(node, target, pad = 0) {
    if (!node) return;
    const value = Number(target) || 0;
    node.dataset.count = String(value);
    node.dataset.counted = '';
    if (pad) node.dataset.pad = String(pad);
    node.textContent = fmtCount(reduceMotion.matches ? value : 0, pad);
  }

  function readFallback() {
    const node = document.getElementById('data-fallback');
    if (!node) return null;
    try {
      return JSON.parse(node.textContent);
    } catch (error) {
      console.error('The embedded snapshot could not be parsed.', error);
      return null;
    }
  }

  async function loadData() {
    const fallback = readFallback();
    if (window.location.protocol === 'file:') return fallback;

    try {
      const response = await fetch('data.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`data.json returned ${response.status}`);
      return await response.json();
    } catch (error) {
      console.warn('data.json could not be loaded. The embedded snapshot is used instead.', error);
      return fallback;
    }
  }

  function statCard(item, index) {
    const card = create('article', 'stat reveal');
    card.setAttribute('role', 'listitem');
    card.style.setProperty('--delay', `${60 + index * 55}ms`);

    let value;
    if (isNumeric(item.value)) {
      value = makeCount(item.value, 'stat__value');
    } else {
      value = create('span', 'stat__value stat__value--empty', 'Not yet');
      card.classList.add('stat--empty');
    }

    const label = create('span', 'stat__label');
    label.append(document.createTextNode(String(item.label || '') + (item.note ? ' ' : '')));
    if (item.note) label.append(create('span', 'stat__note', item.note));

    card.append(create('span', 'stat__index', pad2(index + 1)), value, label);
    return card;
  }

  function initMeta(data) {
    const meta = data.meta || {};
    const date = parseISO(meta.date);
    const year = meta.date ? String(date.getUTCFullYear()) : '';
    const heroDate = document.getElementById('heroDate');
    if (heroDate) {
      heroDate.textContent = meta.dateLabel || '';
      if (meta.date) heroDate.dateTime = meta.date;
    }
    setText('heroTime', meta.snapshotTime ? `At ${meta.snapshotTime}` : '');
    setText('heroCadence', meta.cadence || '');
    setText('heroNote', meta.heroNote || '');
    setText('topbarMeta', [meta.owner || 'Srijan', meta.handle ? `@${meta.handle}` : '', year].filter(Boolean).join(' / '));
    setText('footDate', meta.dateLabel || '');
    setText('footCadence', meta.cadence || '');
    setText('glanceSide', meta.snapshotTime ? `Snapshot / ${meta.snapshotTime}` : 'Snapshot');
    setText('watchSide', meta.snapshotTime ? `Snapshot / ${meta.snapshotTime}` : 'Snapshot');
    setText('rulesStampDate', meta.dateShort || '');
    if (meta.title || meta.dateLabel) {
      document.title = [meta.title || "Srijan's Freebuff ledger", meta.dateLabel].filter(Boolean).join(' / ');
    }
  }

  function initGlance(data) {
    const wrap = document.getElementById('glanceStats');
    if (!wrap) return;
    wrap.textContent = '';
    (data.glance || []).forEach((item, index) => {
      const card = statCard(item, index);
      if (item.id === 'running') card.classList.add('stat--running');
      wrap.append(card);
    });
  }

  function initProjects(data) {
    const projects = Array.isArray(data.projects) ? data.projects : [];
    const list = document.getElementById('projectChart');
    if (!list) return;

    const shownCommits = projects.reduce((sum, project) => sum + (Number(project.commits) || 0), 0);

    const deck = document.getElementById('projectsDeck');
    if (deck) {
      if (projects.length) {
        deck.textContent = `${word(projects.length, true)} public ${plural(projects.length, 'repository', 'repositories')} ${plural(projects.length, 'holds', 'hold')} ${fmtCount(shownCommits)} commits by Srijan. The bar length shows commits per repository.`;
      } else {
        deck.textContent = 'No repository commits in this snapshot yet.';
      }
    }

    const freebuff = document.getElementById('projectsFreebuff');
    if (freebuff && data.projectsNotYet) freebuff.textContent = data.projectsNotYet;

    const cap = document.getElementById('projectCap');
    if (cap) cap.textContent = `${projects.length} ${plural(projects.length, 'repository', 'repositories')} / ${fmtCount(shownCommits)} commits shown`;

    const note = document.getElementById('projectNote');
    if (note) note.textContent = projects.length
      ? `Counted from commits authored by @${(data.meta && data.meta.handle) || 'BlizzardVSCODE'} on public repositories.`
      : '';

    const lead = projects.reduce((best, project) => (
      !best || (Number(project.commits) || 0) > (Number(best.commits) || 0) ? project : best
    ), null);
    if (lead) {
      setText('projectLeadName', lead.name);
      resetCount(document.getElementById('projectLeadCount'), lead.commits);
    }

    const maxCommits = Math.max(1, ...projects.map((project) => Number(project.commits) || 0));
    list.textContent = '';
    projects.forEach((project, index) => {
      const commits = Number(project.commits) || 0;
      const row = create('li', 'hbar');
      row.style.setProperty('--i', String(index));
      row.style.setProperty('--w', `${((commits / maxCommits) * 100).toFixed(2)}%`);
      row.setAttribute('aria-label', `${project.name}: ${commits} ${plural(commits, 'commit', 'commits')}`);

      const track = create('span', 'hbar__track');
      track.setAttribute('aria-hidden', 'true');
      track.append(create('span', 'hbar__fill'));

      row.append(
        create('span', 'hbar__rank', pad2(index + 1)),
        create('span', 'hbar__name', project.name),
        track,
        makeCount(commits, 'hbar__value')
      );
      list.append(row);
    });
  }

  function computeStreaks(activeDays, endDate) {
    const sorted = activeDays.slice().sort();
    let longest = 0;
    let run = 0;
    let prev = null;
    sorted.forEach((iso) => {
      const date = parseISO(iso);
      if (prev && Math.round((date - prev) / DAY_MS) === 1) run += 1;
      else run = 1;
      if (run > longest) longest = run;
      prev = date;
    });

    let current = 0;
    if (sorted.length) {
      const last = parseISO(sorted[sorted.length - 1]);
      const gapToEnd = Math.round((endDate - last) / DAY_MS);
      if (gapToEnd === 0 || gapToEnd === 1) {
        current = 1;
        let cursor = last;
        for (let index = sorted.length - 2; index >= 0; index -= 1) {
          const day = parseISO(sorted[index]);
          if (Math.round((cursor - day) / DAY_MS) === 1) {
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

  function initActivity(data) {
    const days = (Array.isArray(data.activityByDay) ? data.activityByDay : [])
      .filter((day) => day && typeof day.date === 'string')
      .map((day) => ({ date: day.date, count: Number(day.count) || 0 }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

    const meta = data.meta || {};
    const endDate = meta.date ? parseISO(meta.date) : new Date();
    const endIso = isoOf(endDate);
    const countByDate = new Map();
    days.forEach((day) => countByDate.set(day.date, day.count));

    const totalCommits = days.reduce((sum, day) => sum + day.count, 0);
    const activeDays = days.filter((day) => day.count > 0);
    const computed = computeStreaks(activeDays.map((day) => day.date), endDate);
    const declared = data.streaks || {};
    const current = isNumeric(declared.current) ? declared.current : computed.current;
    const longest = isNumeric(declared.longest) ? declared.longest : computed.longest;
    const busiest = activeDays.reduce((best, day) => (!best || day.count > best.count ? day : best), null);

    const stats = document.getElementById('streakStats');
    if (stats) {
      stats.textContent = '';
      [
        { value: totalCommits, label: 'commits by Srijan' },
        { value: activeDays.length, label: 'active days' },
        { value: current, label: 'day current streak' },
        { value: longest, label: 'day longest streak' },
        { value: busiest ? busiest.count : null, label: 'commits on the busiest day', note: busiest ? longDate(parseISO(busiest.date)) : 'no commits yet' }
      ].forEach((item, index) => stats.append(statCard(item, index)));
    }

    const deck = document.getElementById('activityDeck');
    if (deck) {
      if (days.length) {
        const first = parseISO(days[0].date);
        const lastDay = activeDays.length ? activeDays[activeDays.length - 1] : days[days.length - 1];
        const last = parseISO(lastDay.date);
        const span = first.getTime() === last.getTime()
          ? `${word(activeDays.length, true)} ${plural(activeDays.length, 'day', 'days')} with commits: ${longDate(last)}.`
          : `${word(activeDays.length, true)} ${plural(activeDays.length, 'day', 'days')} with commits between ${longDate(first)} and ${longDate(last)}.`;
        deck.textContent = `${span} Current streak: ${fmtCount(current)} ${plural(current, 'day', 'days')}. Longest: ${fmtCount(longest)} ${plural(longest, 'day', 'days')}.`;
      } else {
        deck.textContent = 'No commits by Srijan in this snapshot yet. The grid fills in on the next refresh.';
      }
    }

    const grid = document.getElementById('dayGrid');
    const months = document.getElementById('dayGridMonths');
    if (!grid || !months) return;

    const gridEnd = new Date(endDate.getTime() + (6 - endDate.getUTCDay()) * DAY_MS);
    const gridStart = new Date(gridEnd.getTime() - (GRID_WEEKS * 7 - 1) * DAY_MS);

    const cells = [];
    let maxCount = 0;
    for (let index = 0; index < GRID_WEEKS * 7; index += 1) {
      const date = new Date(gridStart.getTime() + index * DAY_MS);
      const iso = isoOf(date);
      const future = iso > endIso;
      const count = future ? 0 : (countByDate.get(iso) || 0);
      if (count > maxCount) maxCount = count;
      cells.push({ date, iso, count, future });
    }

    function levelOf(count) {
      if (!count || !maxCount) return 0;
      const ratio = count / maxCount;
      if (ratio <= 0.25) return 1;
      if (ratio <= 0.5) return 2;
      if (ratio <= 0.75) return 3;
      return 4;
    }

    grid.textContent = '';
    cells.forEach((cell) => {
      const level = levelOf(cell.count);
      const node = create('i', `day-cell is-${level}${cell.future ? ' is-future' : ''}${cell.iso === endIso ? ' is-today' : ''}`);
      node.dataset.date = cell.iso;
      node.dataset.count = String(cell.count);
      const label = cell.future ? '' : `${longDate(cell.date)}: ${fmtCount(cell.count)} ${plural(cell.count, 'commit', 'commits')}`;
      if (label) {
        node.setAttribute('title', label);
        node.setAttribute('aria-label', label);
      }
      grid.append(node);
    });

    grid.setAttribute('aria-label', `Commits per day over the last ${GRID_WEEKS} weeks. ${fmtCount(totalCommits)} commits on ${activeDays.length} active ${plural(activeDays.length, 'day', 'days')}.`);

    months.textContent = '';
    let lastMonth = -1;
    for (let week = 0; week < GRID_WEEKS; week += 1) {
      const sunday = new Date(gridStart.getTime() + week * 7 * DAY_MS);
      const month = sunday.getUTCMonth();
      if (month !== lastMonth) {
        const label = create('span', '', `${shortMonth(sunday)}${week === 0 ? ` ${String(sunday.getUTCFullYear()).slice(2)}` : ''}`);
        label.style.left = `${((week / GRID_WEEKS) * 100).toFixed(3)}%`;
        months.append(label);
        lastMonth = month;
      }
    }

    setText('dayGridRange', `Commits per day, ${longDate(gridStart)} to ${longDate(endDate)}. Darker cells are busier.`);
    setText('activitySide', `${pad2(gridStart.getUTCDate())} ${shortMonth(gridStart)} to ${pad2(endDate.getUTCDate())} ${shortMonth(endDate)} ${endDate.getUTCFullYear()}`);
    const note = document.getElementById('activityNote');
    if (note) {
      note.textContent = busiest
        ? `Busiest day: ${longDate(parseISO(busiest.date))} with ${fmtCount(busiest.count)} ${plural(busiest.count, 'commit', 'commits')}. Today's cell has a ring.`
        : 'No commits yet. Today\'s cell has a ring.';
    }
  }

  function initRepos(data) {
    const list = document.getElementById('repoList');
    if (!list) return;
    const repos = (data.repos && Array.isArray(data.repos.items)) ? data.repos.items : [];
    const handle = (data.meta && data.meta.handle) || 'BlizzardVSCODE';

    const deck = document.getElementById('repoDeck');
    if (deck) {
      deck.textContent = repos.length
        ? `${repos.length} public ${plural(repos.length, 'repository', 'repositories')} on github.com/${handle}. Counts come from the GitHub API at snapshot time.`
        : `No public repositories were found for @${handle}.`;
    }

    list.textContent = '';
    repos.forEach((repo) => {
      const card = create('article', 'repo-card');

      const head = create('div', 'repo-card__head');
      const title = create('h3');
      const link = create('a', '', repo.name);
      link.href = repo.url || `https://github.com/${handle}/${repo.name}`;
      link.target = '_blank';
      link.rel = 'noopener';
      title.append(link);
      head.append(title);
      if (repo.language) head.append(create('span', 'chip', repo.language));
      if (repo.fork) head.append(create('span', 'chip', 'fork'));
      if (repo.kind) head.append(create('span', 'chip', repo.kind));
      card.append(head);

      if (repo.description) card.append(create('p', 'repo-card__desc', repo.description));

      const stats = create('dl', 'repo-stats');
      [
        ['Commits', repo.commits],
        ['Releases', repo.releases],
        ['Pull requests', repo.pullRequests],
        ['Issues', repo.issues],
        ['Stars', repo.stars],
        ['Forks', repo.forks]
      ].forEach(([label, value]) => {
        const wrap = create('div');
        wrap.append(create('dt', '', label), create('dd', '', isNumeric(value) ? fmtCount(value) : 'Not yet'));
        stats.append(wrap);
      });
      card.append(stats);

      const foot = create('div', 'repo-card__foot');
      if (repo.latestRelease && repo.latestRelease.tag) {
        const date = repo.latestRelease.date ? parseISO(repo.latestRelease.date) : null;
        foot.append(create('span', '', `Latest release: ${repo.latestRelease.tag}${date ? `, ${longDate(date)}` : ''}`));
      } else {
        foot.append(create('span', '', 'No releases yet'));
      }
      if (repo.created) foot.append(create('span', '', `Created ${longDate(parseISO(repo.created))}`));
      if (repo.pushed) foot.append(create('span', '', `Updated ${longDate(parseISO(repo.pushed))}`));
      card.append(foot);

      const links = create('div', 'repo-links');
      const repoLink = create('a', '', 'Repository');
      repoLink.href = repo.url || `https://github.com/${handle}/${repo.name}`;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener';
      links.append(repoLink);
      if (repo.site) {
        const siteLink = create('a', '', repo.siteLabel || 'Live site');
        siteLink.href = repo.site;
        siteLink.target = '_blank';
        siteLink.rel = 'noopener';
        links.append(siteLink);
      }
      if (repo.latestRelease && repo.latestRelease.url) {
        const releaseLink = create('a', '', 'Latest release');
        releaseLink.href = repo.latestRelease.url;
        releaseLink.target = '_blank';
        releaseLink.rel = 'noopener';
        links.append(releaseLink);
      }
      card.append(links);

      list.append(card);
    });
  }

  function initWatch(data) {
    const watchers = data.watchers || {};
    const items = Array.isArray(watchers.items) ? watchers.items : [];
    const watcherTotal = isNumeric(watchers.total) ? watchers.total : null;

    const watcherNode = document.getElementById('watcherTotal');
    if (watcherNode) {
      if (watcherTotal === null) {
        watcherNode.textContent = 'Not yet';
        watcherNode.classList.add('is-empty');
      }
    }

    const watcherList = document.getElementById('watcherList');
    if (watcherList) {
      watcherList.textContent = '';
      if (items.length) {
        items.forEach((item) => {
          const count = Math.max(0, Number(item.count) || 0);
          const row = create('li', 'watcher');
          const pips = create('span', 'watcher__pips');
          pips.setAttribute('aria-hidden', 'true');
          for (let index = 0; index < Math.min(10, count); index += 1) pips.append(create('i'));
          row.append(
            create('span', 'watcher__name', item.name || ''),
            pips,
            makeCount(count, 'watcher__count', 2)
          );
          watcherList.append(row);
        });
      } else {
        watcherList.append(create('li', 'empty-note', watchers.note || 'Watcher details are not in this snapshot yet.'));
      }
    }
    setText('watcherSource', watchers.source || '');

    const sources = data.alerts && Array.isArray(data.alerts.sources) ? data.alerts.sources : [];
    const hasAlerts = sources.length > 0;
    const alertTotal = sources.reduce((sum, source) => sum + (Number(source.count) || 0), 0);
    const alertTotalNode = document.getElementById('alertTotal');
    if (alertTotalNode && !hasAlerts) {
      alertTotalNode.textContent = 'Not yet';
      alertTotalNode.classList.add('is-empty');
    } else if (alertTotalNode && isNumeric(alertTotal)) {
      resetCount(alertTotalNode, alertTotal);
    }

    const alertBrief = document.getElementById('alertBrief');
    const alertList = document.getElementById('alertList');
    if (alertList) {
      alertList.textContent = '';
      if (hasAlerts) {
        const top = sources.reduce((best, source) => (
          !best || (Number(source.count) || 0) > (Number(best.count) || 0) ? source : best
        ), null);
        const zero = sources.find((source) => Number(source.count) === 0);
        if (alertBrief) {
          const parts = [];
          if (top && (Number(top.count) || 0) > 0) parts.push(`${upperFirst(top.name)} carries ${fmtCount(top.count)} of them.`);
          if (zero) parts.push(`${upperFirst(zero.name)} fired none.`);
          alertBrief.textContent = parts.join(' ') || 'No alerts fired in this snapshot.';
        }
        const maxAlerts = Math.max(1, ...sources.map((source) => Number(source.count) || 0));
        sources.forEach((source, index) => {
          const count = Math.max(0, Number(source.count) || 0);
          const row = create('li', 'alert' + (count === 0 ? ' is-zero' : ''));
          row.style.setProperty('--i', String(index));
          row.style.setProperty('--w', `${((count / maxAlerts) * 100).toFixed(2)}%`);
          row.setAttribute('aria-label', `${upperFirst(source.name)}: ${fmtCount(count)} ${plural(count, 'alert', 'alerts')}`);
          const head = create('div', 'alert__top');
          head.append(create('span', 'alert__source', source.name || ''), create('span', 'alert__count', fmtCount(count)));
          const track = create('span', 'alert__track');
          track.setAttribute('aria-hidden', 'true');
          track.append(create('span', 'alert__bar'));
          row.append(head, track);
          alertList.append(row);
        });
      } else {
        if (alertBrief) alertBrief.textContent = (data.alerts && data.alerts.note) || 'Alert sources are not in this snapshot yet.';
        alertList.append(create('li', 'empty-note', (data.alerts && data.alerts.note) || 'No alert sources yet.'));
      }
    }
    setText('alertSource', data.alerts && data.alerts.source ? data.alerts.source : '');

    const deck = document.getElementById('watchDeck');
    if (deck && (watcherTotal !== null || hasAlerts)) {
      const parts = [];
      if (watcherTotal !== null) parts.push(`${word(items.length, true)} ${plural(items.length, 'kind', 'kinds')} of watcher, ${fmtCount(watcherTotal)} on in total.`);
      if (hasAlerts) parts.push(`${word(sources.length, true)} alert ${plural(sources.length, 'source', 'sources')} fired ${fmtCount(alertTotal)} alerts.`);
      else parts.push('Alert sources are not in this snapshot yet.');
      deck.textContent = parts.join(' ');
    }
  }

  function initArtifacts(data) {
    const art = data.artifacts || {};
    const hasDocuments = isNumeric(art.documents);
    const documents = hasDocuments ? Math.max(0, art.documents) : 0;
    const recapCards = isNumeric(art.dailyRecapCards) ? Math.max(0, art.dailyRecapCards) : 0;
    const otherDocuments = Math.max(0, documents - recapCards);
    const days = Array.isArray(art.recapsByDay) ? art.recapsByDay : [];

    const docNode = document.getElementById('docTotal');
    const recapNode = document.getElementById('recapTotalBig');
    if (docNode) {
      if (hasDocuments) resetCount(docNode, documents);
      else {
        docNode.textContent = 'Not yet';
        docNode.classList.add('is-empty');
      }
    }
    if (recapNode) {
      if (isNumeric(art.dailyRecapCards)) resetCount(recapNode, recapCards);
      else {
        recapNode.textContent = 'Not yet';
        recapNode.classList.add('is-empty');
      }
    }
    setText('recapOfDocs', hasDocuments ? `of the ${fmtCount(documents)} documents` : 'not yet counted');
    setText('legendRecap', fmtCount(recapCards));
    setText('legendOther', fmtCount(otherDocuments));

    const deck = document.getElementById('artifactsDeck');
    if (deck && hasDocuments) {
      deck.textContent = `${fmtCount(documents)} documents kept. ${fmtCount(recapCards)} of them are daily recap cards, gathered across ${word(days.length)} ${plural(days.length, 'evening', 'evenings')}.`;
    } else if (deck && art.note) {
      deck.textContent = art.note;
    }

    const grid = document.getElementById('docGrid');
    if (grid) {
      grid.textContent = '';
      for (let index = 0; index < documents; index += 1) {
        const cell = create('i', 'doc' + (index < recapCards ? ' is-recap' : ''));
        cell.style.setProperty('--i', String(index));
        grid.append(cell);
      }
    }
    setText('artifactsNote', art.source || '');

    const recapSum = days.reduce((sum, day) => sum + (Number(day.count) || 0), 0);
    setText('recapsMeta', days.length ? `${days.length} ${plural(days.length, 'day', 'days')} / ${fmtCount(recapSum)} cards` : 'No days yet');
    setText('recapTotalFoot', fmtCount(recapSum));

    const list = document.getElementById('recapList');
    if (!list) return;
    list.textContent = '';

    if (!days.length) {
      list.append(create('li', 'empty-note', art.note || 'Recap cards are not in this snapshot yet.'));
      return;
    }

    days.forEach((day, index) => {
      const count = Math.max(0, Number(day.count) || 0);
      const date = parseISO(day.date);
      const item = create('li', 'recap-day');
      item.style.setProperty('--i', String(index));

      const pips = create('span', 'recap-day__pips');
      pips.setAttribute('aria-hidden', 'true');
      for (let pip = 0; pip < count; pip += 1) pips.append(create('i'));

      const time = create('time', 'recap-day__date');
      time.dateTime = day.date || '';
      time.append(create('b', '', String(date.getUTCDate())), create('span', '', shortMonth(date)));

      item.append(makeCount(count, 'recap-day__count'), pips, time);
      list.append(item);
    });
  }

  function initRules(data) {
    const rules = Array.isArray(data.rules) ? data.rules : [];
    resetCount(document.getElementById('rulesCount'), rules.length);
    setText('rulesDeck', `${rules.length} standing instructions behind every session. They travel with the work, from the first brief to the last check.`);

    const list = document.getElementById('rulesList');
    if (!list) return;
    list.textContent = '';

    rules.forEach((rule, index) => {
      const item = create('li', 'rule reveal');
      item.style.setProperty('--i', String(index));
      item.style.setProperty('--delay', `${50 + index * 35}ms`);

      const text = create('p', 'rule__text');
      const full = String(rule.text || '');
      const highlight = String(rule.em || '');
      const at = highlight ? full.indexOf(highlight) : -1;
      if (at >= 0) {
        text.append(
          document.createTextNode(full.slice(0, at)),
          create('em', '', highlight),
          document.createTextNode(full.slice(at + highlight.length))
        );
      } else {
        text.textContent = full;
      }

      const mark = create('span', 'rule__mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

      item.append(create('span', 'rule__num', pad2(index + 1)), text, mark);
      list.append(item);
    });
  }

  function runCount(node) {
    if (node.dataset.counted === 'done') return;
    node.dataset.counted = 'done';

    const target = Math.max(0, Math.round(Number(node.dataset.count) || 0));
    const pad = Number(node.dataset.pad || 0);
    if (reduceMotion.matches || target === 0) {
      node.textContent = fmtCount(target, pad);
      return;
    }

    const duration = target > 100 ? 1400 : target > 20 ? 1000 : 650;
    const start = performance.now();
    const ease = (value) => 1 - Math.pow(1 - value, 3);

    const tick = (now) => {
      if (reduceMotion.matches) {
        node.textContent = fmtCount(target, pad);
        return;
      }
      const progress = Math.min(1, (now - start) / duration);
      node.textContent = fmtCount(Math.round(target * ease(progress)), pad);
      if (progress < 1) requestAnimationFrame(tick);
      else node.textContent = fmtCount(target, pad);
    };
    requestAnimationFrame(tick);
  }

  function initCounters() {
    const nodes = $$('[data-count]');
    const finish = (node) => {
      node.textContent = fmtCount(node.dataset.count, Number(node.dataset.pad || 0));
    };

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach(finish);
      return;
    }

    const visibleNodes = nodes.filter((node) => {
      if (node.getClientRects().length) return true;
      finish(node);
      return false;
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        runCount(entry.target);
      });
    }, { threshold: 0.3, rootMargin: '0px 0px -4% 0px' });

    visibleNodes.forEach((node) => observer.observe(node));
  }

  function initReveals() {
    const nodes = $$('.reveal');
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });

    nodes.forEach((node) => observer.observe(node));
  }

  function initCharts() {
    const nodes = $$('[data-chart]');
    const draw = (node) => node.classList.add('is-drawn');

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach(draw);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        draw(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });

    nodes.forEach((node) => observer.observe(node));
  }

  function initTheme() {
    const button = document.getElementById('themeToggle');
    if (!button) return;
    const root = document.documentElement;

    function sync() {
      const theme = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      button.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme === 'light' ? '#EFEDE8' : '#171614');
    }

    button.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem('srijan-ledger-theme', next);
      } catch (error) {}
      sync();
    });
    sync();
  }

  function initSidebar() {
    const toggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const scrim = document.getElementById('sidebarScrim');
    if (!toggle || !sidebar) return;
    const isMobile = window.matchMedia('(max-width: 1023px)');

    function setOpen(open) {
      document.body.classList.toggle('sidebar-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (scrim) scrim.hidden = !open;
      if (isMobile.matches) sidebar.setAttribute('aria-hidden', String(!open));
      else sidebar.removeAttribute('aria-hidden');
    }

    toggle.addEventListener('click', () => {
      setOpen(!document.body.classList.contains('sidebar-open'));
    });
    if (scrim) scrim.addEventListener('click', () => setOpen(false));
    sidebar.addEventListener('click', (event) => {
      if (event.target.closest && event.target.closest('a[href^="#"]') && isMobile.matches) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
        setOpen(false);
        toggle.focus({ preventScroll: true });
      }
    });
    window.addEventListener('resize', () => {
      if (!isMobile.matches) {
        document.body.classList.remove('sidebar-open');
        toggle.setAttribute('aria-expanded', 'false');
        if (scrim) scrim.hidden = true;
        sidebar.removeAttribute('aria-hidden');
      }
    });
    setOpen(false);
  }

  function initProgress() {
    const sections = $$('main section.page');
    const links = $$('[data-nav]');
    const title = document.getElementById('topbarTitle');
    if (!sections.length) return;

    let ticking = false;
    let lastId = '';

    function update() {
      ticking = false;
      const focusLine = window.innerHeight * 0.32;
      let current = sections[0];
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= focusLine) current = section;
      });
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (nearBottom) current = sections[sections.length - 1];
      const id = current.id;
      if (id === lastId) return;
      lastId = id;
      links.forEach((link) => link.classList.toggle('is-active', link.dataset.nav === id));
      if (title) title.textContent = current.dataset.label || '';
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    update();
  }

  async function init() {
    const data = await loadData();
    if (!data) {
      document.documentElement.classList.remove('js');
      return;
    }

    initMeta(data);
    initGlance(data);
    initProjects(data);
    initActivity(data);
    initRepos(data);
    initWatch(data);
    initArtifacts(data);
    initRules(data);
    initReveals();
    initCharts();
    initCounters();
    initTheme();
    initSidebar();
    initProgress();

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        if (!reduceMotion.matches) return;
        $$('.reveal').forEach((node) => node.classList.add('is-visible'));
        $$('[data-chart]').forEach((node) => node.classList.add('is-drawn'));
        $$('[data-count]').forEach((node) => {
          node.textContent = fmtCount(node.dataset.count, Number(node.dataset.pad || 0));
        });
      });
    }
  }

  init().catch((error) => {
    console.error('Ledger failed to start.', error);
    document.documentElement.classList.remove('js');
  });
})();
