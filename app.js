// Torrent Arcade for phones. Built by build/phone.js from phone/app.js, src/igdb.js, src/family.js, src/library.js, src/cloud.js, renderer/events.js, phone/config.js.
(() => {
const process = { env: {} };
const defs = [
// ---- phone/app.js
[function (require, module, exports) {
'use strict';
// Torrent Arcade for phones (docs/PRODUCT.md, "The phone app"): browse PC games, keep your wishlist and
// My status, and follow events. Signed in, its Library is the one on your PC: the same account and
// rows, the newest change wins, and the PC picks changes up within five minutes. Downloads, Find
// downloads and Play stay on the PC.
//
// build/phone.js puts this together with the app's own rules: src/igdb.js (every IGDB question, PC
// games only), src/library.js (the wishlist and My status), src/cloud.js (the account) and
// renderer/events.js (On now / Coming up / Recently). Names match the desktop's (docs/features.js).

const { IgdbClient } = require('../src/igdb');
const { Library } = require('../src/library');
const { Cloud, toRow } = require('../src/cloud');
const { eventGroups, eventsInOrder, eventWhen, onPcOrUnknown } = require('../renderer/events');
const CONFIG = require('./config'); // { url, key, version }: written by build/phone.js

// ---------- where things are kept on the phone ----------
const local = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null; // storage turned off: nothing is kept between visits
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private browsing, or full */
    }
  },
  remove(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* nothing to remove */
    }
  },
};
const textStore = (k) => ({ read: () => local.get(k), write: (v) => local.set(k, v), clear: () => local.remove(k) });
const jsonStore = (k) => ({ read: () => JSON.parse(local.get(k) || 'null'), write: (d) => local.set(k, JSON.stringify(d)) });
const readJson = (k, fallback) => {
  try {
    return JSON.parse(local.get(k)) ?? fallback;
  } catch {
    return fallback;
  }
};

// ---------- the app's own services ----------
const igdb = new IgdbClient(() => ({ hosted: { url: CONFIG.url, key: CONFIG.key } }));
const cloud = new Cloud({ getConfig: () => ({ url: CONFIG.url, anonKey: CONFIG.key }), store: textStore('ta.session') });
// Signed out, the Library is kept on this phone; on signing in it moves into the account (like the PC).
const anonLib = new Library(null, jsonStore('ta.library')).load();
const accountLib = (uid) => new Library(null, jsonStore(`ta.library.${uid}`)).load();
let lib = cloud.loadSession() ? accountLib(cloud.session.user.id) : anonLib;

// ---------- small helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

// Puts these in place of what `el` holds: lists are flattened; null, false and undefined are left out.
const put = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  heart: '<path d="M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.6 2.6l1 1.4 1-1.4C14 6.2 15.5 5 17.6 5 21 5 22.7 8.4 21.2 11.4 19 15.6 12 20 12 20z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  next: '<path d="M9 6l6 6-6 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" class="fill"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
};
function icon(name, cls = '') {
  const el = h('i', { class: `ic ${cls}`.trim(), 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`;
  return el;
}

const IMG = (id, size) => `https://images.igdb.com/igdb/image/upload/t_${size}/${id}.jpg`;
const img = (id, size, attrs = {}) => h('img', { src: IMG(id, size), alt: '', loading: 'lazy', decoding: 'async', ...attrs });
const msDate = (ms) => (ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const yearOf = (ts) => new Date(ts * 1000).getFullYear();
function releaseLabel(ts) {
  if (!ts) return { text: 'TBA', soon: false };
  const ms = ts * 1000 - Date.now();
  if (ms <= 0) return { text: String(yearOf(ts)), soon: false };
  const days = Math.ceil(ms / 86400000);
  if (days <= 60) return { text: `In ${days}d`, soon: true };
  return { text: new Date(ts * 1000).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), soon: true };
}
function ago(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return msDate(ms);
}

const STATUS = {
  backlog: { label: 'Backlog', verb: 'in your backlog' },
  playing: { label: 'Playing', verb: 'as Playing' },
  finished: { label: 'Finished', verb: 'as Finished' },
  dropped: { label: 'Dropped', verb: 'as Dropped' },
};
const VIEWS = {
  popular: { tab: 'Popular', title: 'Popular right now', sub: 'The most visited games on IGDB this week.' },
  top: { tab: 'Top rated', title: 'Top rated games', sub: 'Highest rated by critics and players on IGDB.' },
  new: { tab: 'New', title: 'New releases', sub: 'Games released in the last four months.' },
  upcoming: { tab: 'Upcoming', title: 'Coming soon', sub: 'The most anticipated games that aren’t out yet.' },
};
const LIB_TABS = [
  ['wishlist', 'Wishlist', 'Tap Add to wishlist on any game to keep it here.'],
  ['backlog', 'Backlog', 'Games you own but haven’t started. Set “My status” on a game page.'],
  ['playing', 'Playing', 'Games you’re playing right now.'],
  ['finished', 'Finished', 'Games you’ve finished. Set “My status” to Finished on a game page.'],
  ['dropped', 'Dropped', 'Games you stopped playing.'],
];
// The Library's sorts, as on the desktop (Size is for games on a PC, so it isn't here).
const LIB_SORTS = {
  recent: (tab) => (a, b) => (tab === 'wishlist' ? (b.wishlistedAt || 0) - (a.wishlistedAt || 0) : (b.statusAt || 0) - (a.statusAt || 0)),
  release: () => (a, b) => {
    const now = Date.now() / 1000;
    const rank = (g) => (!g.first_release_date ? 2 : g.first_release_date > now ? 0 : 1);
    return rank(a) - rank(b) || (rank(a) === 0 ? a.first_release_date - b.first_release_date : (b.first_release_date || 0) - (a.first_release_date || 0));
  },
  name: () => (a, b) => a.name.localeCompare(b.name),
  rating: () => (a, b) => (b.total_rating || -1) - (a.total_rating || -1),
};

// ---------- messages ----------
function toast(text, { action, error = false } = {}) {
  const box = $('#toasts');
  const t = h('div', { class: `toast${error ? ' error' : ''}`, role: error ? 'alert' : 'status' }, h('span', { text }));
  const close = () => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 250);
  };
  if (action) {
    t.append(h('button', { type: 'button', class: 'toast-act', text: action.label, onclick: () => {
      close();
      action.run();
    } }));
  }
  put(box, t);
  setTimeout(close, action ? 6000 : 3500);
}
// The service's messages talk about the PC app's Settings; the phone has none.
function friendly(e) {
  if (e?.code === 'NO_CREDS') return 'Torrent Arcade’s game service isn’t available right now. Try again in a while.';
  return e?.message || 'Something went wrong.';
}
function errorBox(e, retry) {
  return h('div', { class: 'state error' },
    h('p', { text: friendly(e) }),
    retry ? h('button', { type: 'button', class: 'btn', text: 'Try again', onclick: retry }) : null);
}
const empty = (title, text, ...actions) => h('div', { class: 'state' }, h('p', { class: 'state-title', text: title }), text ? h('p', { text }) : null, actions);
const skeletonCards = (n, cls = 'card') => Array.from({ length: n }, () => h('div', { class: `${cls} skeleton` }, h('div', { class: 'cover' }), h('div', { class: 'line' }), h('div', { class: 'line short' })));

// ---------- the Library (wishlist + My status) and the account ----------
const entry = (id) => {
  const e = lib.entries.get(Number(id));
  return e && (e.wishlisted || e.status) ? e : null;
};
const activeCount = () => lib.list().length;

const sync = {
  status: 'idle',
  lastAt: null,
  error: null,
  running: null,
  again: false,
  timer: null,
  schedule(delay = 800) {
    if (!cloud.session) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(), delay);
  },
  // The same as the PC's: the account's newer rows come down, this phone's newer changes go up.
  run() {
    if (!cloud.session) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      this.status = 'syncing';
      accountChanged();
      try {
        const uid = cloud.session.user.id;
        const changed = lib.mergeRemote(await cloud.pullGames());
        const dirty = lib.dirty();
        if (dirty.length) {
          await cloud.pushGames(dirty.map((e) => toRow(uid, e)));
          lib.markClean(dirty);
        }
        this.status = 'synced';
        this.lastAt = Date.now();
        this.error = null;
        if (changed) libraryChanged();
      } catch (e) {
        if (e.code === 'SESSION_EXPIRED' || e.code === 'SIGNED_OUT') {
          signedOut();
          toast(e.message, { error: true });
        } else {
          this.status = e.code === 'OFFLINE' ? 'offline' : 'error';
          this.error = e.message;
        }
      } finally {
        this.running = null;
        accountChanged();
        if (this.again) {
          this.again = false;
          this.schedule(300);
        }
      }
    })();
    return this.running;
  },
  text() {
    if (!cloud.session) return '';
    if (this.status === 'syncing') return 'Syncing…';
    if (this.status === 'offline') return 'Offline: changes will sync when you’re back online.';
    if (this.status === 'error') return this.error || 'Couldn’t sync.';
    return this.lastAt ? `Synced ${ago(this.lastAt)}` : 'Not synced yet';
  },
};

async function afterSignIn() {
  const user = cloud.user();
  const account = accountLib(user.id);
  const moved = anonLib.activeCount() ? account.absorb(anonLib) : 0;
  if (moved) anonLib.clear();
  lib = account;
  libraryChanged();
  await sync.run();
  return moved;
}
function signedOut() {
  cloud.clearSession();
  lib = anonLib;
  sync.status = 'idle';
  sync.lastAt = null;
  libraryChanged();
  accountChanged();
}

function setWish(g, on, { quiet = false } = {}) {
  lib.setWish(g, on);
  sync.schedule();
  libraryChanged();
  if (quiet) return;
  if (on) toast(`Added “${g.name}” to your wishlist.`);
  else toast(`Removed “${g.name}” from your wishlist.`, { action: { label: 'Undo', run: () => setWish(g, true, { quiet: true }) } });
}
function setStatus(g, status) {
  const prev = entry(g.id) || {};
  lib.setStatus(g, status);
  sync.schedule();
  libraryChanged();
  // Undo: the status it had, and back on the wishlist if the new status took it off.
  const undo = {
    label: 'Undo',
    run: () => {
      lib.setStatus(g, prev.status || null);
      if (prev.wishlisted && !entry(g.id)?.wishlisted) lib.setWish(g, true);
      sync.schedule();
      libraryChanged();
    },
  };
  if (status) toast(`Marked “${g.name}” ${STATUS[status].verb}.`, { action: undo });
  else toast(`Cleared the status of “${g.name}”.`, { action: undo });
}

// Everything on screen that shows a game's place in the Library follows it.
function libraryChanged() {
  const n = activeCount();
  const count = $('#libCount');
  count.textContent = n > 99 ? '99+' : String(n);
  count.hidden = !n;
  for (const p of pages.values()) {
    p.el.querySelectorAll('[data-game-id]').forEach((card) => paintCard(card));
    p.onLibrary?.();
  }
}
function accountChanged() {
  const user = cloud.user();
  const btn = $('#accountBtn');
  put(btn, user ? h('span', { class: 'initial', text: (user.display_name || user.email || '?').trim().charAt(0).toUpperCase() }) : icon('user'));
  btn.classList.toggle('signed-in', !!user);
  for (const p of pages.values()) p.onAccount?.();
}

// ---------- game cards and rows ----------
function cardMeta(g) {
  const r = releaseLabel(g.first_release_date);
  const parts = [r.text];
  if (g.total_rating) parts.push(`★ ${Math.round(g.total_rating)}`);
  return parts.join(' · ');
}
function paintCard(card) {
  const e = entry(card.dataset.gameId);
  const tag = $('.cover-tag', card);
  if (!tag) return;
  put(tag, e?.wishlisted ? icon('heart', 'on') : e?.status ? STATUS[e.status].label : '');
  tag.className = `cover-tag ${e?.wishlisted ? 'wish' : e?.status || ''}`;
  tag.hidden = !e;
}
function gameCard(g, { because } = {}) {
  const card = h('a', { class: 'card', href: `#/game/${g.id}`, 'data-game-id': String(g.id) },
    h('div', { class: 'cover' },
      g.cover?.image_id ? img(g.cover.image_id, 'cover_big', { srcset: `${IMG(g.cover.image_id, 'cover_big')} 1x, ${IMG(g.cover.image_id, 'cover_big_2x')} 2x` }) : h('span', { class: 'no-cover', text: g.name }),
      h('span', { class: 'cover-tag', hidden: true })),
    h('span', { class: 'card-name', text: g.name }),
    h('span', { class: 'card-meta', text: because ? `Like ${because}` : cardMeta(g) }));
  paintCard(card);
  return card;
}
function section(title, href, body, { iconName } = {}) {
  return h('section', { class: 'sec' },
    h('div', { class: 'sec-head' },
      h('h2', null, iconName ? icon(iconName) : null, title),
      href ? h('a', { class: 'see-all', href }, 'See all', icon('next')) : null),
    body);
}
const row = (cards) => h('div', { class: 'row' }, cards);

// A grid that asks for more as you scroll to its end (or tap More games).
function gameGrid(load, { emptyTitle = 'No games here', emptyText = '' } = {}) {
  const grid = h('div', { class: 'grid' }, skeletonCards(9));
  const more = h('button', { type: 'button', class: 'btn more', text: 'More games', hidden: true });
  let nextOffset = 0;
  let busy = false;
  const seen = new Set();
  async function next() {
    if (busy) return;
    busy = true;
    more.disabled = true;
    const first = nextOffset === 0;
    try {
      const r = await load(nextOffset);
      if (first) put(grid);
      grid.append(...r.games.filter((g) => !seen.has(g.id) && seen.add(g.id)).map((g) => gameCard(g)));
      nextOffset = r.nextOffset;
      more.hidden = !r.hasMore;
      if (first && !r.games.length) put(grid, empty(emptyTitle, emptyText));
    } catch (e) {
      if (first) put(grid, errorBox(e, () => {
        put(grid, ...skeletonCards(9));
        next();
      }));
      else toast(friendly(e), { error: true });
    } finally {
      busy = false;
      more.disabled = false;
    }
  }
  more.addEventListener('click', next);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((list) => list.some((x) => x.isIntersecting) && !more.hidden && next(), { rootMargin: '800px 0px' }).observe(more);
  }
  next();
  return h('div', { class: 'grid-wrap' }, grid, more);
}

// IGDB answers kept for a few minutes, so going back and forth doesn't ask again.
const answers = new Map();
function remember(key, ms, ask) {
  const hit = answers.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.promise;
  const promise = ask();
  answers.set(key, { at: Date.now(), promise });
  promise.catch(() => answers.get(key)?.promise === promise && answers.delete(key));
  return promise;
}
const browse = (view, offset = 0) => remember(`browse:${view}:${offset}`, 10 * 60e3, () => igdb.browse(view, offset));
const loadGame = (id) => remember(`game:${id}`, 30 * 60e3, () => igdb.game(id));
const loadEvents = () => remember('events', 10 * 60e3, () => igdb.events());
const loadEvent = (id) => remember(`event:${id}`, 10 * 60e3, () => igdb.event(id));

// ---------- events ----------
function eventCard(e, { wide = false } = {}) {
  const w = eventWhen(e);
  return h('a', { class: `event-card${wide ? ' wide' : ''} ${w.phase}`, href: `#/event/${e.id}` },
    h('div', { class: 'event-pic' }, e.logo ? img(e.logo, wide ? 'screenshot_big' : 'screenshot_med') : h('span', { class: 'no-cover', text: e.name })),
    h('div', { class: 'event-text' },
      h('span', { class: `pill ${w.phase}` }, w.phase === 'live' ? h('i', { class: 'live-dot' }) : null, w.tag),
      h('span', { class: 'event-name', text: e.name }),
      h('span', { class: 'event-when', text: w.when })));
}
function streamButton(e) {
  if (!e.stream) return null;
  const w = eventWhen(e);
  const label = w.phase === 'live' ? 'Watch live' : w.phase === 'soon' ? 'Open the stream' : 'Watch the stream';
  return h('a', { class: `btn ${w.phase === 'live' ? 'accent' : ''}`, href: e.stream, target: '_blank', rel: 'noopener noreferrer' }, icon(w.phase === 'live' ? 'play' : 'external'), label);
}

// ---------- pages ----------
function homePage() {
  const signInTip = h('div', { class: 'tip', hidden: true },
    h('p', null, h('b', { text: 'Use your PC’s Library here. ' }), 'Sign in with your Torrent Arcade account to see and change the same wishlist and My status as on your PC.'),
    h('a', { class: 'btn primary', href: '#/account', text: 'Sign in' }));
  const install = installTip();
  const eventsBody = h('div', { class: 'row events' }, skeletonCards(3, 'event-card'));
  const eventsSec = section('Events', '#/events', eventsBody, { iconName: 'calendar' });
  const comingBody = row(skeletonCards(6));
  const wishBody = h('div');
  const wishSec = section('Your wishlist', '#/library/wishlist', wishBody, { iconName: 'heart' });
  const topBody = row(skeletonCards(6));

  loadEvents()
    .then((list) => {
      const shown = eventsInOrder(list).filter((e) => eventWhen(e).phase !== 'past' || Date.now() - e.start < 21 * 864e5).slice(0, 12);
      if (!shown.length) return eventsSec.remove();
      put(eventsBody, ...shown.map((e) => eventCard(e)));
    })
    .catch(() => eventsSec.remove());
  const fill = (body, view) =>
    browse(view)
      .then((r) => put(body, ...r.games.slice(0, 18).map((g) => gameCard(g))))
      .catch((e) => body.replaceWith(errorBox(e, () => location.reload())));
  fill(comingBody, 'upcoming');
  fill(topBody, 'top');

  const paintWish = () => {
    const list = lib.list().filter((e) => e.wishlisted).sort(LIB_SORTS.recent('wishlist'));
    put(wishBody, list.length
      ? row(list.slice(0, 18).map((g) => gameCard(g)))
      : h('p', { class: 'muted pad', text: 'Nothing on your wishlist yet. Tap Add to wishlist on a game to keep it here.' }));
    signInTip.hidden = !!cloud.session;
  };
  paintWish();

  const el = h('div', { class: 'page home' },
    signInTip,
    install,
    eventsSec,
    section('Coming soon', '#/explore/upcoming', comingBody, { iconName: 'clock' }),
    wishSec,
    section('Top rated', '#/explore/top', topBody, { iconName: 'star' }),
    h('p', { class: 'footnote', text: 'Find downloads and Play are in Torrent Arcade on your PC.' }));
  return { el, onLibrary: paintWish, onAccount: paintWish };
}

// "Add to Home Screen": iPhone has no button for it, Android Chrome does.
let installPrompt = null;
function installTip() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const tip = h('div', { class: 'tip', hidden: true });
  const dismiss = () => {
    local.set('ta.installTip', 'no');
    tip.hidden = true;
  };
  const paint = () => {
    if (standalone || local.get('ta.installTip') === 'no' || !(ios || installPrompt)) return (tip.hidden = true);
    tip.hidden = false;
    put(tip, 
      h('p', null, h('b', { text: 'Keep Torrent Arcade on your home screen. ' }),
        ios ? ['Tap ', icon('share', 'inline'), ' Share, then Add to Home Screen.'] : 'It opens like an app, full screen.'),
      h('div', { class: 'tip-actions' },
        !ios ? h('button', { type: 'button', class: 'btn primary', text: 'Add to Home Screen', onclick: async () => {
          installPrompt.prompt();
          await installPrompt.userChoice.catch(() => null);
          installPrompt = null;
          paint();
        } }) : null,
        h('button', { type: 'button', class: 'btn ghost', text: 'Not now', onclick: dismiss })));
  };
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    installPrompt = ev;
    paint();
  });
  paint();
  return tip;
}

function explorePage(view) {
  const v = VIEWS[view];
  const tabs = h('div', { class: 'tabs', role: 'tablist' },
    Object.entries(VIEWS).map(([k, x]) => h('a', { href: `#/explore/${k}`, role: 'tab', 'aria-selected': String(k === view), class: k === view ? 'on' : '', 'data-replace': '', text: x.tab })));
  const el = h('div', { class: 'page explore' },
    h('div', { class: 'page-head sticky' }, tabs),
    h('div', { class: 'page-title' }, h('h1', { text: v.title }), h('p', { class: 'muted', text: v.sub })),
    gameGrid((offset) => browse(view, offset)));
  return { el };
}

function searchPage() {
  const input = h('input', { type: 'search', class: 'search-input', placeholder: 'Search PC games', 'aria-label': 'Search games', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search' });
  const results = h('div');
  const recentBox = h('div', { class: 'recent' });
  let query = '';
  let timer = null;
  const recent = () => readJson('ta.recentSearches', []);
  const keep = (q) => {
    if (!q) return;
    local.set('ta.recentSearches', JSON.stringify([q, ...recent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)));
  };
  const paintRecent = () => {
    const list = recent();
    recentBox.hidden = !!query || !list.length;
    put(recentBox, 
      h('div', { class: 'sec-head' }, h('h2', { text: 'Recent searches' }),
        h('button', { type: 'button', class: 'link-btn', text: 'Clear search history', onclick: () => {
          local.remove('ta.recentSearches');
          paintRecent();
        } })),
      h('ul', { class: 'recent-list' }, list.map((q) => h('li', null,
        h('button', { type: 'button', class: 'recent-q', onclick: () => run(q, true) }, icon('clock'), h('span', { text: q })),
        h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `Forget “${q}”`, onclick: () => {
          local.set('ta.recentSearches', JSON.stringify(recent().filter((x) => x !== q)));
          paintRecent();
        } }, icon('x'))))));
  };
  function run(q, save = false) {
    query = q.trim();
    if (input.value !== q) input.value = q;
    history.replaceState(null, '', query ? `#/search?q=${encodeURIComponent(query)}` : '#/search');
    if (save) keep(query);
    paintRecent();
    put(results, query ? gameGrid((offset) => igdb.search(query, offset), { emptyTitle: `Nothing found for “${query}”`, emptyText: 'Only games released on PC are shown. Try another spelling, or fewer words.' }) : '');
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(input.value), 400);
  });
  input.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    clearTimeout(timer);
    run(input.value, true);
    input.blur();
  });
  // Opening a result keeps the search in Recent searches.
  results.addEventListener('click', (ev) => ev.target.closest('.card') && keep(query));
  paintRecent();
  const el = h('div', { class: 'page search' }, h('div', { class: 'page-head sticky' }, h('label', { class: 'search-box' }, icon('search'), input)), recentBox, results);
  return {
    el,
    setQuery: (q) => q !== query && run(q),
    onShow: () => !query && setTimeout(() => input.focus(), 50),
  };
}

function statusNote(e) {
  if (!e) return '';
  return e.status === 'finished' && e.finishedAt ? `Finished ${msDate(e.finishedAt)}`
    : e.status === 'playing' && e.startedAt ? `Playing since ${msDate(e.startedAt)}`
    : e.status ? `${STATUS[e.status].label} since ${msDate(e.statusAt)}` : '';
}

function gamePage(id) {
  const el = h('div', { class: 'page game' }, h('div', { class: 'hero skeleton' }), h('div', { class: 'pad' }, h('div', { class: 'line wide skeleton' }), h('div', { class: 'line skeleton' })));
  const page = { el, title: '' };
  const show = () => {
    loadGame(id)
      .then((g) => {
        page.title = g.name;
        setTitle(g.name);
        renderGame(page, g);
      })
      .catch((e) => put(el, errorBox(e, () => {
        answers.delete(`game:${id}`);
        show();
      })));
  };
  show();
  return page;
}

function renderGame(page, g) {
  const card = { id: g.id, name: g.name, cover: g.cover, first_release_date: g.first_release_date, total_rating: g.total_rating, genres: g.genres };
  const wishBtn = h('button', { type: 'button', class: 'btn wish' });
  const seg = h('div', { class: 'status-seg', role: 'group', 'aria-label': 'My status' },
    [[null, 'No status'], ['backlog', 'Backlog'], ['playing', 'Playing'], ['finished', 'Finished'], ['dropped', 'Dropped']].map(([value, text]) =>
      h('button', { type: 'button', 'data-status': value || '', text, onclick: () => (entry(g.id)?.status || null) !== value && setStatus(card, value) })));
  const note = h('p', { class: 'status-note' });
  wishBtn.addEventListener('click', () => setWish(card, !entry(g.id)?.wishlisted));
  const paint = () => {
    const e = entry(g.id);
    put(wishBtn, icon('heart', e?.wishlisted ? 'on' : ''), e?.wishlisted ? 'On wishlist' : 'Add to wishlist');
    wishBtn.classList.toggle('on', !!e?.wishlisted);
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b.dataset.status || null) === (e?.status || null)));
    note.textContent = statusNote(e);
    note.hidden = !note.textContent;
  };
  paint();
  page.onLibrary = paint;

  const devs = (g.involved_companies || []).filter((c) => c.developer).map((c) => c.company?.name).filter(Boolean);
  const pubs = (g.involved_companies || []).filter((c) => c.publisher).map((c) => c.company?.name).filter(Boolean);
  const names = (list) => (list || []).map((x) => x.name).filter(Boolean);
  const release = g.first_release_date ? new Date(g.first_release_date * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'TBA';
  const facts = [
    ['Release date', release],
    ['Developer', devs.join(', ')],
    ['Publisher', pubs.join(', ')],
    ['Genres', names(g.genres).join(', ')],
    ['Themes', names(g.themes).join(', ')],
    ['Game modes', names(g.game_modes).join(', ')],
    ['Perspective', names(g.player_perspectives).join(', ')],
    ['Platforms', (g.platforms || []).map((p) => p.abbreviation || p.name).join(', ')],
    ['Critics', g.aggregated_rating ? `${Math.round(g.aggregated_rating)} / 100 (${g.aggregated_rating_count} reviews)` : ''],
    ['Players', g.rating ? `${Math.round(g.rating)} / 100 (${g.rating_count} ratings)` : ''],
  ].filter(([, v]) => v);

  // Trailers first, then screenshots: one strip, one viewer.
  const media = [
    ...(g.videos || []).map((v) => ({ kind: 'trailer', id: v.id, name: v.name })),
    ...(g.screenshots || []).filter((s) => s?.image_id).map((s) => ({ kind: 'shot', id: s.image_id })),
  ];
  const poster = g.hero || g.screenshots?.[0]?.image_id || null;
  const strip = media.length
    ? section(g.videos?.length ? 'Trailers and screenshots' : 'Screenshots', null, h('div', { class: 'row media' }, media.map((m, i) =>
      h('button', { type: 'button', class: `media-item ${m.kind}`, 'aria-label': m.kind === 'trailer' ? `Play ${m.name}` : `Screenshot ${i + 1}`, onclick: () => viewer(media, i, g.name) },
        m.kind === 'trailer'
          ? [poster ? img(poster, 'screenshot_med') : null, h('span', { class: 'play' }, icon('play')), h('span', { class: 'media-name', text: m.name })]
          : img(m.id, 'screenshot_med')))))
    : null;

  const summary = g.summary ? clampText(g.summary, 'summary') : null;
  const story = g.storyline ? h('details', { class: 'story' }, h('summary', { text: 'The story' }), h('p', { text: g.storyline })) : null;
  const similar = (g.similar_games || []).filter((s) => s?.id && s.name);

  const hero = g.hero
    ? h('div', { class: 'hero' }, img(g.hero, 'screenshot_big', { srcset: `${IMG(g.hero, 'screenshot_big')} 889w, ${IMG(g.hero, '1080p')} 1920w`, sizes: '100vw', loading: 'eager', fetchpriority: 'high' }))
    : h('div', { class: 'hero none' });
  const rating = g.total_rating ? h('span', { class: 'rating' }, icon('star'), String(Math.round(g.total_rating))) : null;
  const rel = releaseLabel(g.first_release_date);

  put(page.el, 
    hero,
    h('div', { class: 'game-head' },
      h('div', { class: 'cover' }, g.cover?.image_id ? img(g.cover.image_id, 'cover_big', { srcset: `${IMG(g.cover.image_id, 'cover_big')} 1x, ${IMG(g.cover.image_id, 'cover_big_2x')} 2x`, loading: 'eager' }) : h('span', { class: 'no-cover', text: g.name })),
      h('div', { class: 'game-title' },
        h('h1', { text: g.name }),
        h('p', { class: 'meta' }, h('span', { class: rel.soon ? 'soon' : '', text: rel.soon ? `Out ${release}` : rel.text }), rating),
        devs.length ? h('p', { class: 'muted small', text: devs.join(', ') }) : null)),
    h('div', { class: 'game-actions' },
      wishBtn,
      h('div', { class: 'status' }, h('span', { class: 'label', text: 'My status' }), seg, note)),
    summary ? h('div', { class: 'pad' }, summary, story) : null,
    strip,
    facts.length ? section('Details', null, h('dl', { class: 'facts' }, facts.map(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })]))) : null,
    similar.length ? section('Similar games', null, row(similar.map((s) => gameCard(s)))) : null,
    h('div', { class: 'pad links' },
      g.url ? h('a', { class: 'btn', href: g.url, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'View on IGDB') : null,
      h('p', { class: 'footnote' }, icon('pc', 'inline'), ' Find downloads and Play are in Torrent Arcade on your PC.')));
}

// A long text shows its first lines, with Read more.
function clampText(text, cls) {
  const p = h('p', { class: `${cls} clamp`, text });
  const more = h('button', { type: 'button', class: 'link-btn', text: 'Read more', hidden: true, onclick: () => {
    p.classList.remove('clamp');
    more.remove();
  } });
  // Measured whenever it's laid out: a page can be built while another one is on screen.
  const fit = () => p.classList.contains('clamp') && (more.hidden = p.scrollHeight <= p.clientHeight + 2);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(p);
  else requestAnimationFrame(fit);
  return h('div', null, p, more);
}

// Trailers and screenshots, full screen. Back (the phone's, or the ×) closes it.
function viewer(items, start, title) {
  let i = start;
  const stage = h('div', { class: 'viewer-stage' });
  const caption = h('div', { class: 'viewer-caption' });
  const prev = h('button', { type: 'button', class: 'icon-btn viewer-prev', 'aria-label': 'Previous' }, icon('back'));
  const next = h('button', { type: 'button', class: 'icon-btn viewer-next', 'aria-label': 'Next' }, icon('next'));
  const closeBtn = h('button', { type: 'button', class: 'icon-btn viewer-close', 'aria-label': 'Close' }, icon('x'));
  const box = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, stage, caption, prev, next, closeBtn);
  const paint = () => {
    const m = items[i];
    put(stage, m.kind === 'trailer'
      ? h('iframe', { src: `https://www.youtube-nocookie.com/embed/${m.id}?autoplay=1&playsinline=1&rel=0`, title: m.name, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' })
      : h('img', { src: IMG(m.id, 'screenshot_huge'), srcset: `${IMG(m.id, 'screenshot_huge')} 1280w, ${IMG(m.id, '1080p')} 1920w`, sizes: '100vw', alt: `${title}, screenshot` }));
    put(caption, 
      h('span', { text: m.kind === 'trailer' ? m.name : `Screenshot` }),
      h('span', { class: 'muted', text: `${i + 1} / ${items.length}` }),
      m.kind === 'trailer' ? h('a', { class: 'link-btn', href: `https://www.youtube.com/watch?v=${m.id}`, target: '_blank', rel: 'noopener noreferrer', text: 'Watch on YouTube' }) : null);
    prev.hidden = i === 0;
    next.hidden = i === items.length - 1;
  };
  const go = (d) => {
    i = Math.max(0, Math.min(items.length - 1, i + d));
    paint();
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  let x0 = null;
  stage.addEventListener('touchstart', (ev) => (x0 = ev.touches[0].clientX), { passive: true });
  stage.addEventListener('touchend', (ev) => {
    if (x0 == null) return;
    const dx = ev.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });
  const onKey = (ev) => {
    if (ev.key === 'Escape') history.back();
    if (ev.key === 'ArrowLeft') go(-1);
    if (ev.key === 'ArrowRight') go(1);
  };
  const close = () => {
    window.removeEventListener('popstate', close);
    window.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
    box.remove();
  };
  closeBtn.addEventListener('click', () => history.back());
  history.pushState({ viewer: true }, '');
  window.addEventListener('popstate', close);
  window.addEventListener('keydown', onKey);
  document.body.classList.add('no-scroll');
  document.body.append(box);
  paint();
}

function eventsPage() {
  const body = h('div', { class: 'event-list' }, skeletonCards(3, 'event-card wide'));
  const fill = () =>
    loadEvents()
      .then((list) => {
        const g = eventGroups(list);
        const part = (title, items, iconName) => (items.length ? section(title, null, h('div', { class: 'event-list' }, items.map((e) => eventCard(e, { wide: true }))), { iconName }) : null);
        const parts = [part('On now', g.live, 'play'), part('Coming up', g.soon, 'calendar'), part('Recently', g.past, 'clock')].filter(Boolean);
        put(body, ...(parts.length ? parts : [empty('No events right now', 'Showcases, Directs, award shows and expos show up here.')]));
      })
      .catch((e) => put(body, errorBox(e, () => {
        answers.delete('events');
        fill();
      })));
  fill();
  const el = h('div', { class: 'page events' },
    h('div', { class: 'page-title' }, h('h1', { text: 'Events' }), h('p', { class: 'muted', text: 'Showcases, Directs, award shows and expos, in your time zone.' })),
    body);
  return { el };
}

function eventPage(id) {
  const el = h('div', { class: 'page event' }, h('div', { class: 'hero skeleton' }));
  const page = { el, title: '' };
  const show = () =>
    loadEvent(id)
      .then((e) => {
        page.title = e.name;
        setTitle(e.name);
        const w = eventWhen(e);
        const end = e.end ? new Date(e.end).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : null;
        const games = (e.games || []).filter(onPcOrUnknown);
        put(el, 
          e.logo ? h('div', { class: 'hero event-hero' }, img(e.logo, 'screenshot_big', { srcset: `${IMG(e.logo, 'screenshot_big')} 889w, ${IMG(e.logo, '1080p')} 1920w`, sizes: '100vw', loading: 'eager' })) : null,
          h('div', { class: 'pad event-head' },
            h('span', { class: `pill ${w.phase}` }, w.phase === 'live' ? h('i', { class: 'live-dot' }) : null, w.tag),
            h('h1', { text: e.name }),
            h('p', { class: 'muted', text: end && w.phase !== 'past' ? `${w.when} – ${end}` : w.when }),
            h('div', { class: 'links' },
              streamButton(e),
              e.url ? h('a', { class: 'btn', href: e.url, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'View on IGDB') : null),
            e.description ? clampText(e.description, 'summary') : null),
          section(games.length ? `Games shown (${games.length})` : 'Games shown', null,
            games.length ? h('div', { class: 'grid' }, games.map((g) => gameCard(g))) : h('p', { class: 'muted pad', text: w.phase === 'soon' ? 'IGDB lists the games once they’ve been shown.' : 'IGDB lists no PC games for this event.' })));
      })
      .catch((err) => put(el, errorBox(err, () => {
        answers.delete(`event:${id}`);
        show();
      })));
  show();
  return page;
}

function libraryPage(tab) {
  const [, , emptyText] = LIB_TABS.find((t) => t[0] === tab);
  let sort = local.get('ta.libSort') || 'recent';
  if (!LIB_SORTS[sort]) sort = 'recent';
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const sortSeg = h('div', { class: 'seg small', role: 'group', 'aria-label': 'Sort' });
  for (const [value, text] of [['recent', 'Recent'], ['release', 'Release'], ['name', 'Name'], ['rating', 'Rating']]) {
    sortSeg.append(h('button', { type: 'button', 'data-sort': value, text, onclick: () => {
      sort = value;
      local.set('ta.libSort', value);
      paint();
    } }));
  }
  const accountLine = h('div', { class: 'account-line' });
  const grid = h('div');
  const paint = () => {
    const items = lib.list();
    const counts = Object.fromEntries(LIB_TABS.map(([k]) => [k, items.filter((e) => (k === 'wishlist' ? e.wishlisted : e.status === k)).length]));
    put(tabs, ...LIB_TABS.map(([k, label]) => h('a', { href: `#/library/${k}`, role: 'tab', 'data-replace': '', 'aria-selected': String(k === tab), class: k === tab ? 'on' : '' }, label, counts[k] ? h('b', { class: 'count', text: String(counts[k]) }) : null)));
    sortSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sort === sort));
    const list = items.filter((e) => (tab === 'wishlist' ? e.wishlisted : e.status === tab)).sort(LIB_SORTS[sort](tab));
    put(grid, list.length ? h('div', { class: 'grid' }, list.map((g) => gameCard(g))) : empty(tab === 'wishlist' ? 'Your wishlist is empty' : `Nothing in ${LIB_TABS.find((t) => t[0] === tab)[1]}`, emptyText, tab === 'wishlist' ? h('a', { class: 'btn', href: '#/explore/popular', text: 'Browse popular games' }) : null));
    paintAccount();
  };
  const paintAccount = () => {
    put(accountLine, cloud.session
      ? [h('span', { class: 'muted', text: sync.text() }), h('button', { type: 'button', class: 'link-btn', text: 'Sync now', disabled: sync.status === 'syncing', onclick: () => sync.run() })]
      : [h('span', { class: 'muted', text: 'Kept on this phone. Sign in to share it with your PC.' }), h('a', { class: 'link-btn', href: '#/account', text: 'Sign in' })]);
  };
  paint();
  const el = h('div', { class: 'page library' },
    h('div', { class: 'page-head sticky' }, tabs),
    h('div', { class: 'page-title row-title' }, h('h1', { text: 'Library' }), sortSeg),
    accountLine,
    grid);
  return { el, onLibrary: paint, onAccount: paintAccount };
}

function accountPage() {
  const el = h('div', { class: 'page account' });
  let mode = 'signin';
  let pendingEmail = '';
  let note = '';
  const field = (label, attrs) => h('label', { class: 'field' }, h('span', { text: label }), h('input', attrs));
  const message = () => (note ? h('p', { class: 'form-note', role: 'status', text: note }) : null);
  // A form whose button shows it's busy, and whose errors show under it.
  const form = (children, submitText, action) => {
    const err = h('p', { class: 'form-error', role: 'alert', hidden: true });
    const submit = h('button', { type: 'submit', class: 'btn primary block', text: submitText });
    const f = h('form', { class: 'form', novalidate: true }, children, err, submit);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      err.hidden = true;
      submit.disabled = true;
      const data = Object.fromEntries(new FormData(f));
      try {
        await action(data);
      } catch (e) {
        err.textContent = e.message || 'Something went wrong.';
        err.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });
    return f;
  };
  const go = (m, n = '') => {
    mode = m;
    note = n;
    paint();
  };
  const signedIn = async () => {
    const moved = await afterSignIn();
    accountChanged();
    toast(moved ? `Signed in. ${moved} game${moved === 1 ? '' : 's'} from this phone moved into your account.` : `Signed in as ${cloud.user().display_name || cloud.user().email}.`);
    go('signin');
  };
  const intro = h('p', { class: 'muted', text: 'Sign in with the account you use in Torrent Arcade on your PC. Your wishlist and My status are the same on both.' });

  function paint() {
    const user = cloud.user();
    if (user) {
      const nameInput = h('input', { name: 'name', value: user.display_name || '', autocomplete: 'nickname', maxlength: '60' });
      put(el, 
        h('div', { class: 'page-title' }, h('h1', { text: 'Your account' })),
        h('div', { class: 'pad account-card' },
          h('span', { class: 'avatar big' }, h('span', { class: 'initial', text: (user.display_name || user.email || '?').charAt(0).toUpperCase() })),
          h('div', null, h('b', { text: user.display_name || 'No display name' }), h('p', { class: 'muted small', text: user.email }))),
        section('Sync', null, h('div', { class: 'pad' },
          h('p', { class: 'muted', text: `${sync.text()}. Your PC picks up changes from here within five minutes.` }),
          h('button', { type: 'button', class: 'btn', disabled: sync.status === 'syncing', onclick: () => sync.run() }, icon('sync'), 'Sync now'))),
        section('Display name', null, h('div', { class: 'pad' }, form([nameInput], 'Save', async () => {
          await cloud.updateDisplayName(nameInput.value.trim());
          accountChanged();
          toast('Saved your display name.');
        }))),
        h('div', { class: 'pad' }, h('button', { type: 'button', class: 'btn danger block', text: 'Sign out', onclick: async () => {
          await cloud.signOut().catch(() => {});
          signedOut();
          toast('Signed out. Your Library stays in your account.');
        } })),
        about());
      return;
    }
    let body;
    if (mode === 'signin') {
      body = [
        form([
          field('Email', { name: 'email', type: 'email', autocomplete: 'username', required: true, inputmode: 'email', value: pendingEmail }),
          field('Password', { name: 'password', type: 'password', autocomplete: 'current-password', required: true }),
        ], 'Sign in', async ({ email, password }) => {
          pendingEmail = email.trim();
          try {
            await cloud.signIn(pendingEmail, password);
          } catch (e) {
            if (e.code === 'CONFIRM') return go('confirm', 'Confirm your email first: enter the code from the email we sent, or paste its link.');
            throw e;
          }
          await signedIn();
        }),
        h('div', { class: 'form-links' },
          h('button', { type: 'button', class: 'link-btn', text: 'Forgot your password?', onclick: () => go('forgot') }),
          h('button', { type: 'button', class: 'link-btn', text: 'Create account', onclick: () => go('signup') })),
      ];
    } else if (mode === 'signup') {
      body = [
        form([
          field('Display name', { name: 'name', autocomplete: 'nickname', maxlength: '60' }),
          field('Email', { name: 'email', type: 'email', autocomplete: 'username', required: true, inputmode: 'email' }),
          field('Password', { name: 'password', type: 'password', autocomplete: 'new-password', required: true, minlength: '8' }),
        ], 'Create account', async ({ name, email, password }) => {
          pendingEmail = email.trim();
          const r = await cloud.signUp(pendingEmail, password, name.trim());
          if (r.status === 'signed_in') return signedIn();
          go('confirm', `We sent an email to ${pendingEmail}. Enter the code from it, or paste its link.`);
        }),
        h('div', { class: 'form-links' }, h('button', { type: 'button', class: 'link-btn', text: 'I have an account: Sign in', onclick: () => go('signin') })),
      ];
    } else if (mode === 'confirm') {
      body = [
        form([field('Code or link from the email', { name: 'code', autocomplete: 'one-time-code', required: true })], 'Confirm', async ({ code }) => {
          await cloud.verify(pendingEmail, code, 'signup');
          await signedIn();
        }),
        h('div', { class: 'form-links' },
          h('button', { type: 'button', class: 'link-btn', text: 'Send the email again', onclick: async () => {
            try {
              await cloud.resendSignup(pendingEmail);
              toast('Sent it again.');
            } catch (e) {
              toast(e.message, { error: true });
            }
          } }),
          h('button', { type: 'button', class: 'link-btn', text: 'Back to Sign in', onclick: () => go('signin') })),
      ];
    } else if (mode === 'forgot') {
      body = [
        form([field('Email', { name: 'email', type: 'email', autocomplete: 'username', required: true, inputmode: 'email', value: pendingEmail })], 'Send email', async ({ email }) => {
          pendingEmail = email.trim();
          await cloud.sendRecovery(pendingEmail);
          go('reset', `We sent an email to ${pendingEmail}. Enter the code from it (or paste its link) and choose a new password.`);
        }),
        h('div', { class: 'form-links' }, h('button', { type: 'button', class: 'link-btn', text: 'Back to Sign in', onclick: () => go('signin') })),
      ];
    } else {
      body = [
        form([
          field('Code or link from the email', { name: 'code', autocomplete: 'one-time-code', required: true }),
          field('New password', { name: 'password', type: 'password', autocomplete: 'new-password', required: true, minlength: '8' }),
        ], 'Set password', async ({ code, password }) => {
          await cloud.resetPassword(pendingEmail, code, password);
          await signedIn();
        }),
        h('div', { class: 'form-links' }, h('button', { type: 'button', class: 'link-btn', text: 'Back to Sign in', onclick: () => go('signin') })),
      ];
    }
    const titles = { signin: 'Sign in', signup: 'Create account', confirm: 'Confirm your email', forgot: 'Forgot your password?', reset: 'Choose a new password' };
    put(el, h('div', { class: 'page-title' }, h('h1', { text: titles[mode] }), mode === 'signin' ? intro : null), h('div', { class: 'pad' }, message(), body), about());
  }
  const about = () => h('p', { class: 'footnote pad', text: `Torrent Arcade for phones · ${CONFIG.version}. Downloads and Play are in the Windows app.` });
  paint();
  return { el, onAccount: paint };
}

// ---------- moving around ----------
// Each page is kept while you go back and forth (with where you'd scrolled to), so Back is instant.
const view = $('#view');
const pages = new Map(); // hash → { el, tab, back, title, scroll, at, onShow, onLibrary, onAccount }
let currentKey = null;
let shown = 0;
let lastExplore = local.get('ta.exploreTab') || 'popular';
let lastLibrary = local.get('ta.libTab') || 'wishlist';

function parse(hash) {
  const [p, q = ''] = hash.replace(/^#/, '').split('?');
  const parts = p.split('/').filter(Boolean);
  const params = new URLSearchParams(q);
  switch (parts[0]) {
    case 'explore':
      return { key: `#/explore/${parts[1]}`, tab: 'explore', make: () => explorePage(parts[1]) };
    case 'search':
      return { key: '#/search', tab: null, back: true, title: 'Search', query: params.get('q') || '', make: searchPage };
    case 'game':
      return { key: hash, tab: null, back: true, make: () => gamePage(Number(parts[1])) };
    case 'events':
      return { key: '#/events', tab: 'events', make: eventsPage };
    case 'event':
      return { key: hash, tab: 'events', back: true, make: () => eventPage(Number(parts[1])) };
    case 'library':
      return { key: `#/library/${parts[1]}`, tab: 'library', make: () => libraryPage(parts[1]) };
    case 'account':
      return { key: '#/account', tab: null, back: true, title: 'Account', make: accountPage };
    default:
      return { key: '#/', tab: 'home', make: homePage };
  }
}
// Short addresses go to the tab you were last on (Explore, Library); unknown ones go Home.
function normalize(hash) {
  const p = hash.replace(/^#/, '').split('?')[0];
  if (p === '/explore' || (p.startsWith('/explore/') && !VIEWS[p.slice(9)])) return `#/explore/${lastExplore}`;
  if (p === '/library' || (p.startsWith('/library/') && !LIB_TABS.some((t) => t[0] === p.slice(9)))) return `#/library/${lastLibrary}`;
  if (/^\/(game|event)\/\d+$/.test(p) || /^\/explore\/\w+$/.test(p) || /^\/library\/\w+$/.test(p) || ['/search', '/events', '/account', '/'].includes(p)) return hash;
  return '#/';
}

function setTitle(text) {
  const t = $('#topTitle');
  t.textContent = text || '';
  document.title = text ? `${text} · Torrent Arcade` : 'Torrent Arcade';
}

function show() {
  const hash = location.hash || '#/';
  const norm = normalize(hash);
  if (norm !== hash) return location.replace(norm);
  const r = parse(hash);
  if (currentKey && pages.has(currentKey)) pages.get(currentKey).scroll = window.scrollY;
  let page = pages.get(r.key);
  if (!page || Date.now() - page.at > 20 * 60e3) {
    // The page object itself is kept: game and event pages add their hooks (onLibrary) once loaded.
    page = Object.assign(r.make(), { key: r.key, tab: r.tab, back: !!r.back, at: Date.now(), scroll: 0 });
    page.title ??= r.title;
  }
  pages.delete(r.key);
  pages.set(r.key, page); // newest last; the oldest go
  while (pages.size > 30) pages.delete(pages.keys().next().value);
  if (r.key === '#/search' && r.query) page.setQuery?.(r.query);
  if (r.tab === 'explore') local.set('ta.exploreTab', (lastExplore = r.key.split('/')[2]));
  if (r.tab === 'library') local.set('ta.libTab', (lastLibrary = r.key.split('/')[2]));

  put(view, page.el);
  currentKey = r.key;
  shown++;
  $('#back').hidden = !page.back;
  $('#brand').hidden = !!page.back;
  $('#topTitle').hidden = !page.back;
  setTitle(page.back ? page.title : '');
  document.querySelectorAll('#tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === page.tab));
  window.scrollTo(0, page.scroll || 0);
  page.onShow?.();
}

// Tabs inside a page (Explore, Library) swap the page without adding a step to Back.
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[data-replace]');
  if (!a) return;
  ev.preventDefault();
  location.replace(a.getAttribute('href'));
});
// Tapping the tab you're on goes back to the top.
document.querySelectorAll('#tabbar a').forEach((a) => a.addEventListener('click', (ev) => {
  if (!a.classList.contains('on') || !pages.get(currentKey)?.tab) return;
  if (pages.get(currentKey).back) return; // a game or event page under this tab: go to the tab
  ev.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}));
$('#back').append(icon('back'));
$('#back').addEventListener('click', () => (shown > 1 ? history.back() : location.replace('#/')));
$('#searchBtn').append(icon('search'));
document.querySelectorAll('[data-icon]').forEach((i) => i.replaceWith(icon(i.dataset.icon)));

window.addEventListener('hashchange', show);
accountChanged();
libraryChanged();
show();

// Signed in: sync now, whenever the app comes back to the front, and every five minutes while it's open.
if (cloud.session) sync.run();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && cloud.session && (!sync.lastAt || Date.now() - sync.lastAt > 60e3)) sync.run();
});
setInterval(() => document.visibilityState === 'visible' && sync.run(), 5 * 60e3);
// Another tab signed in or out, or changed the Library.
window.addEventListener('storage', (ev) => {
  if (ev.key === 'ta.session') {
    cloud.session = null;
    if (cloud.loadSession()) lib = accountLib(cloud.session.user.id);
    else lib = anonLib.load();
    libraryChanged();
    accountChanged();
  } else if (ev.key?.startsWith('ta.library')) {
    lib.load();
    libraryChanged();
  }
});

// The app's own files are kept on the phone (sw.js), so it opens without a connection.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadOne = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadOne) toast('Torrent Arcade was updated.', { action: { label: 'Reload', run: () => location.reload() } });
  });
}

}, {"../src/igdb":1,"../src/library":3,"../src/cloud":4,"../renderer/events":5,"./config":6}],
// ---- src/igdb.js
[function (require, module, exports) {
'use strict';
// IGDB API client. Every piece of game information and artwork in the app comes from here.
// Docs: https://api-docs.igdb.com/  (auth uses a Twitch developer app, as IGDB requires)

const { findFamily, findRivals, rootId } = require('./family');

const TOKEN_URL = process.env.TA_IGDB_TOKEN_URL || 'https://id.twitch.tv/oauth2/token';
const API_BASE = process.env.TA_IGDB_API_BASE || 'https://api.igdb.com/v4';
const PC_PLATFORM = 6; // PC (Microsoft Windows)
const PAGE = 48;

const CARD_FIELDS =
  'fields name,slug,cover.image_id,first_release_date,total_rating,total_rating_count,genres.name;';

// What it takes to pick a game's best wide picture, logo and background (pickArt / pickLogo / pickBackdrop).
const PICTURE_FIELDS =
  'artworks.image_id,artworks.width,artworks.height,artworks.alpha_channel,artworks.animated,artworks.artwork_type,' +
  'screenshots.image_id,screenshots.width,screenshots.height';

const DETAIL_FIELDS =
  'fields name,slug,url,summary,storyline,first_release_date,' +
  'total_rating,total_rating_count,aggregated_rating,aggregated_rating_count,rating,rating_count,' +
  `cover.image_id,${PICTURE_FIELDS},videos.name,videos.video_id,` +
  'genres.name,themes.name,game_modes.name,player_perspectives.name,platforms.name,platforms.abbreviation,' +
  'involved_companies.company.name,involved_companies.developer,involved_companies.publisher,' +
  'alternative_names.name,' +
  'similar_games.name,similar_games.cover.image_id,similar_games.first_release_date,similar_games.total_rating;';

// IGDB's events: showcases, Directs, award shows and expos. Each has a key visual (event_logo: a 16:9
// picture with the event's name on it), its dates, a livestream link, a description and the games shown.
const EVENT_FIELDS =
  'fields name,slug,description,start_time,end_time,time_zone,live_stream_url,event_logo.image_id,games;';
// An event's games: the usual card fields, plus platforms so the app can show only PC games.
const EVENT_GAME_FIELDS =
  'fields name,slug,cover.image_id,first_release_date,total_rating,total_rating_count,genres.name,platforms;';

class IgdbError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// IGDB's artwork types (the artwork_types table). Older artworks have none.
const ART = { ARTWORK: 1, KEY_ART: 2, KEY_ART_LOGO: 3, LOGO_WHITE: 5, LOGO_BLACK: 6, LOGO_COLOR: 7, ALT_COVER: 9, ICON: 12 };
const NOT_A_PICTURE = new Set([ART.LOGO_WHITE, ART.LOGO_BLACK, ART.LOGO_COLOR, ART.ALT_COVER, ART.ICON]);

const usablePicture = (p) => !!p && typeof p.image_id === 'string' && !!p.image_id && !p.animated && !p.alpha_channel && !NOT_A_PICTURE.has(p.artwork_type);
const ratioOf = (p) => (p.width > 0 && p.height > 0 ? p.width / p.height : null);
const isWide = (p, minWidth, lo, hi) => {
  const r = ratioOf(p);
  return r !== null && r >= lo && r <= hi && p.width >= minWidth;
};
const bigWide = (p) => isWide(p, 1600, 1.45, 2.5);
const anyWide = (p) => isWide(p, 1000, 1.3, 2.7);
// The sharpest of a few equally good pictures (the first one listed on a tie, or with no sizes).
const largest = (list) => list.reduce((best, p) => (!best || (p.width || 0) > (best.width || 0) ? p : best), null);

// A game's best wide picture, for tiles and backgrounds. IGDB lists artworks in no useful order, and
// many make poor 16:9 pictures: portrait posters, logos on a transparent background, animated GIFs.
// So: the key art without a logo (the game's main picture, its characters), then any other large
// landscape artwork, then a smaller one, then a screenshot (a frame of the game, nearly always 16:9),
// then key art with the game's logo printed on it (the app shows the name itself), then whatever
// there is rather than nothing.
function pickArt(g) {
  const arts = (g?.artworks || []).filter(usablePicture);
  const shots = (g?.screenshots || []).filter(usablePicture);
  const keyArt = arts.filter((p) => p.artwork_type === ART.KEY_ART);
  const plain = arts.filter((p) => p.artwork_type !== ART.KEY_ART_LOGO);
  const withLogo = arts.filter((p) => p.artwork_type === ART.KEY_ART_LOGO);
  const pick =
    largest(keyArt.filter(bigWide)) ||
    largest(keyArt.filter(anyWide)) ||
    largest(plain.filter(bigWide)) ||
    largest(plain.filter(anyWide)) ||
    largest(shots.filter((p) => ratioOf(p) === null || ratioOf(p) >= 1.2)) ||
    largest(withLogo.filter(anyWide)) ||
    plain.find((p) => ratioOf(p) === null) ||
    shots[0] ||
    arts.find((p) => ratioOf(p) >= 1) ||
    null;
  return pick ? pick.image_id : null;
}

// The open Continue playing card in TV mode: a wide poster. The key art (the game's main picture;
// the app puts the game's logo on it), else the key art with the logo already printed on it
// (logo: true, so the app leaves its own off). That one only when it is 16:9 like the card: cropped to
// fit, a printed logo near an edge gets cut off. Neither: null, and the card uses pickArt's picture.
function pickPoster(g) {
  const arts = (g?.artworks || []).filter((p) => usablePicture(p) && anyWide(p));
  const key = largest(arts.filter((p) => p.artwork_type === ART.KEY_ART));
  if (key) return { id: key.image_id, logo: false };
  const withLogo = largest(arts.filter((p) => p.artwork_type === ART.KEY_ART_LOGO && ratioOf(p) >= 1.7 && ratioOf(p) <= 1.85));
  return withLogo ? { id: withLogo.image_id, logo: true } : null;
}

// Every wide picture IGDB has for a game, to choose a game's card and background yourself: the key
// art, the key art with the logo on it, other artworks, then screenshots, the sharpest first in each.
// logo: the game's logo is printed on it (so the app leaves its own off on the card).
const PICTURE_KINDS = ['key', 'keyLogo', 'art', 'shot'];
// A game's logos to choose from: colour, white, then black; with a see-through background first.
const LOGO_KINDS = { [ART.LOGO_COLOR]: 'color', [ART.LOGO_WHITE]: 'white', [ART.LOGO_BLACK]: 'black' };
function listLogos(g) {
  const order = [ART.LOGO_COLOR, ART.LOGO_WHITE, ART.LOGO_BLACK];
  return (g?.artworks || [])
    .filter((p) => p && typeof p.image_id === 'string' && p.image_id && !p.animated && LOGO_KINDS[p.artwork_type])
    .sort((a, b) => order.indexOf(a.artwork_type) - order.indexOf(b.artwork_type) || (b.alpha_channel ? 1 : 0) - (a.alpha_channel ? 1 : 0))
    .slice(0, 20)
    .map((p) => ({ id: p.image_id, kind: LOGO_KINDS[p.artwork_type], width: p.width || 0, height: p.height || 0 }));
}
// Portrait pictures to use as the game's poster instead of its cover: its other covers, the covers of
// its editions, remasters and ports (related: games with name and cover), then tall artworks.
function listPosters(g, related = []) {
  const ok = (p) => p && typeof p.image_id === 'string' && p.image_id && !p.animated && !p.alpha_channel && p.image_id !== g?.cover?.image_id;
  const tall = (p) => ratioOf(p) !== null && ratioOf(p) < 0.9;
  const arts = (g?.artworks || []).filter(ok);
  const bySize = (a, b) => (b.width || 0) - (a.width || 0);
  const seen = new Set([g?.cover?.image_id]);
  const editions = (related || []).filter((r) => r?.cover && ok(r.cover) && r.cover.image_id !== g?.cover?.image_id)
    .map((r) => ({ ...r.cover, name: r.name }));
  return [
    ...arts.filter((p) => p.artwork_type === ART.ALT_COVER).sort(bySize),
    ...editions,
    ...arts.filter((p) => p.artwork_type !== ART.ALT_COVER && !NOT_A_PICTURE.has(p.artwork_type) && tall(p)).sort(bySize),
  ].filter((p) => !seen.has(p.image_id) && seen.add(p.image_id)).slice(0, 30)
    .map((p) => ({ id: p.image_id, kind: p.name ? 'edition' : p.artwork_type === ART.ALT_COVER ? 'cover' : 'art', ...(p.name ? { name: p.name } : null), width: p.width || 0, height: p.height || 0 }));
}

// Whether a picture of the game is key art with the game's logo printed on it.
const hasLogoOn = (g, id) => !!id && (g?.artworks || []).some((p) => p.image_id === id && p.artwork_type === ART.KEY_ART_LOGO);

function listPictures(g) {
  const wideEnough = (p) => usablePicture(p) && (ratioOf(p) === null || ratioOf(p) >= 1.2);
  const kindOf = (p) => (p.artwork_type === ART.KEY_ART ? 'key' : p.artwork_type === ART.KEY_ART_LOGO ? 'keyLogo' : 'art');
  const seen = new Set();
  const out = [];
  const add = (p, kind) => {
    if (seen.has(p.image_id)) return;
    seen.add(p.image_id);
    out.push({ id: p.image_id, kind, logo: kind === 'keyLogo', width: p.width || 0, height: p.height || 0 });
  };
  const arts = (g?.artworks || []).filter(wideEnough);
  const shots = (g?.screenshots || []).filter(wideEnough);
  const bySize = (a, b) => (b.width || 0) - (a.width || 0);
  for (const kind of PICTURE_KINDS.slice(0, 3)) arts.filter((p) => kindOf(p) === kind).sort(bySize).forEach((p) => add(p, kind));
  shots.sort(bySize).forEach((p) => add(p, 'shot'));
  return out.slice(0, 60);
}

// The game's logo, to show instead of its name on pictures: the colour one, else the white one (both
// read on a dark shade; the black one doesn't). Only real cut-outs (transparent background).
function pickLogo(g) {
  const logos = (g?.artworks || []).filter((p) => p && typeof p.image_id === 'string' && p.image_id && !p.animated && p.alpha_channel);
  const pick = logos.find((p) => p.artwork_type === ART.LOGO_COLOR) || logos.find((p) => p.artwork_type === ART.LOGO_WHITE);
  return pick ? pick.image_id : null;
}

// A second wide picture for the background behind a card that already shows another one. It fills
// the screen, so sharpness comes first: an artwork (a scene, a mood picture) at least 2560 wide, else
// a screenshot that size, else the same at 1600, then any landscape one; the sharpest of each.
// With nothing else, the card's own picture.
function pickBackdrop(g, card = pickArt(g)) {
  const arts = (g?.artworks || []).filter((p) => usablePicture(p) && p.image_id !== card && p.artwork_type !== ART.KEY_ART_LOGO);
  const shots = (g?.screenshots || []).filter((p) => usablePicture(p) && p.image_id !== card);
  const wide = (min) => (p) => isWide(p, min, 1.3, 2.5);
  const pick =
    largest(arts.filter(wide(2560))) ||
    largest(shots.filter(wide(2560))) ||
    largest(arts.filter(wide(1600))) ||
    largest(shots.filter(wide(1600))) ||
    largest(arts.filter(anyWide)) ||
    largest(shots.filter((p) => ratioOf(p) === null || ratioOf(p) >= 1.2)) ||
    null;
  return pick ? pick.image_id : card;
}

// What the app picks by itself for a game: its wide picture, the TV card's poster, the background and
// the logo (art(), and Automatic in the artwork picker). An edition or an "Enhanced" version often has
// little artwork of its own: with no picture at all, the pictures come from the game it's a version of
// (root; see src/family.js), and so does a missing TV card poster (its key art) or logo.
function autoArt(g, root) {
  const pics = pickArt(g) || !root ? g : root;
  const art = pickArt(pics);
  const poster = pickPoster(pics) || (root ? pickPoster(root) : null);
  const card = poster?.id || art;
  return {
    art,
    poster: poster?.id || null,
    posterLogo: !!poster?.logo,
    artLogo: hasLogoOn(pics, art), // the logo is printed on art (so the app leaves its own off)
    card,
    cardLogo: poster ? !!poster.logo : hasLogoOn(pics, art),
    backdrop: pickBackdrop(pics || {}, card), // something else than the TV card shows
    logo: pickLogo(g) || (root ? pickLogo(root) : null),
  };
}

// Trailers: IGDB gives each one's YouTube id. Only well-formed ids go any further (into a player URL).
function cleanVideos(videos) {
  const seen = new Set();
  return (videos || [])
    .filter((v) => v && typeof v.video_id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(v.video_id) && !seen.has(v.video_id) && seen.add(v.video_id))
    .map((v) => ({ id: v.video_id, name: String(v.name || 'Trailer').slice(0, 120) }));
}

// An IGDB event as the app uses it (times in ms), or null if it's missing what the app needs.
function cleanEvent(e) {
  if (!e || !Number.isInteger(e.id) || e.id <= 0 || typeof e.name !== 'string' || !e.name.trim() || !(e.start_time > 0)) return null;
  const slug = typeof e.slug === 'string' && /^[a-z0-9-]+$/.test(e.slug) ? e.slug : '';
  const link = typeof e.live_stream_url === 'string' ? e.live_stream_url.trim() : '';
  const stream = /^https?:\/\/\S+$/i.test(link) ? link : null; // web links only: the app opens it in the browser
  return {
    id: e.id,
    name: e.name.trim().slice(0, 200),
    description: typeof e.description === 'string' ? e.description.trim().slice(0, 5000) : '',
    start: e.start_time * 1000,
    end: e.end_time > e.start_time ? e.end_time * 1000 : null,
    timeZone: typeof e.time_zone === 'string' ? e.time_zone : null,
    stream,
    logo: typeof e.event_logo?.image_id === 'string' ? e.event_logo.image_id : null,
    gameIds: (e.games || []).filter((g) => Number.isInteger(g) && g > 0),
    url: slug ? `https://www.igdb.com/events/${slug}` : null,
  };
}

class IgdbClient {
  constructor(getCredentials) {
    this.getCredentials = getCredentials;
    this.token = null;
    this.lookups = null;
    this.nextSlot = 0;
    this.families = new Map(); // game id -> Promise of its family (src/family.js), for the session
    this.rivalLists = new Map(); // game id -> Promise of the names of games its torrents could be confused with
  }

  reset() {
    this.token = null;
    this.lookups = null;
    this.families.clear();
    this.rivalLists.clear();
  }

  // Game `id`'s family (src/family.js findFamily): the game it's a version of and that game's other
  // versions, for more artwork to choose from and more torrent searches. Asked once per session; null
  // when IGDB can't say now (asked again next time).
  family(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return Promise.resolve(null);
    if (!this.families.has(n)) {
      const p = findFamily((endpoint, body) => this.query(endpoint, body), n).catch(() => {
        this.families.delete(n);
        return null;
      });
      this.families.set(n, p);
    }
    return this.families.get(n);
  }

  // Names of other games whose torrents could pass for game `id`'s (src/family.js findRivals: the rest of
  // its series, games with its name in theirs). Asked once per session; [] when IGDB can't say now.
  rivals(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return Promise.resolve([]);
    if (!this.rivalLists.has(n)) {
      const p = this.family(n)
        .then((fam) => (fam ? findRivals((endpoint, body) => this.query(endpoint, body), fam) : null))
        .then((list) => {
          if (!list) this.rivalLists.delete(n);
          return list || [];
        })
        .catch(() => {
          this.rivalLists.delete(n);
          return [];
        });
      this.rivalLists.set(n, p);
    }
    return this.rivalLists.get(n);
  }

  async getToken() {
    const { clientId, clientSecret } = this.getCredentials();
    if (!clientId || !clientSecret) {
      throw new IgdbError('Add your IGDB Client ID and Client Secret in Settings to start browsing.', 'NO_CREDS');
    }
    if (this.token && this.token.clientId === clientId && Date.now() < this.token.expiresAt) {
      return this.token.value;
    }
    // Share one in-flight sign-in between parallel requests.
    if (!this.tokenRequest) {
      this.tokenRequest = this.fetchToken(clientId, clientSecret).finally(() => {
        this.tokenRequest = null;
      });
    }
    return this.tokenRequest;
  }

  async fetchToken(clientId, clientSecret) {
    const url = new URL(TOKEN_URL);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('client_secret', clientSecret);
    url.searchParams.set('grant_type', 'client_credentials');
    let res;
    try {
      res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(15000) });
    } catch {
      throw new IgdbError('Could not reach IGDB. Check your internet connection.', 'NETWORK');
    }
    if (!res.ok) {
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new IgdbError('IGDB did not accept that Client ID / Client Secret. Check them in Settings.', 'AUTH');
      }
      throw new IgdbError(`IGDB sign-in failed (HTTP ${res.status}).`, 'AUTH');
    }
    const json = await res.json();
    const ttl = Math.max(60, Number(json.expires_in || 3600) - 300);
    this.token = { value: json.access_token, clientId, expiresAt: Date.now() + ttl * 1000 };
    return this.token.value;
  }

  // IGDB allows 4 requests per second; space request starts ~260ms apart. The hosted service
  // answers most requests from its cache and paces its own IGDB calls, so it needs less spacing.
  throttle(gap = 260) {
    const now = Date.now();
    const at = Math.max(now, this.nextSlot);
    this.nextSlot = at + gap;
    return sleep(at - now);
  }

  // Which way queries go: the player's own key (or one built into this copy) straight to IGDB,
  // otherwise Torrent Arcade's hosted IGDB service (the "igdb" function on the account server).
  mode() {
    const c = this.getCredentials();
    if (c.clientId && c.clientSecret) return 'direct';
    return c.hosted?.url ? 'hosted' : 'none';
  }

  async query(endpoint, body, attempt = 0) {
    const creds = this.getCredentials();
    if (!(creds.clientId && creds.clientSecret) && creds.hosted?.url) return this.hostedQuery(creds.hosted, endpoint, body, attempt);
    const token = await this.getToken();
    await this.throttle();
    const { clientId } = this.getCredentials();
    let res;
    try {
      res = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Client-ID': clientId,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'text/plain',
        },
        body,
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new IgdbError('Could not reach IGDB. Check your internet connection.', 'NETWORK');
    }
    if (res.status === 401 && attempt < 1) {
      this.token = null;
      return this.query(endpoint, body, attempt + 1);
    }
    if (res.status === 429 && attempt < 3) {
      await sleep(1000 * (attempt + 1));
      return this.query(endpoint, body, attempt + 1);
    }
    if (!res.ok) {
      const text = (await res.text().catch(() => '')).slice(0, 300);
      throw new IgdbError(`IGDB returned an error (HTTP ${res.status}). ${text}`.trim(), 'API');
    }
    return res.json();
  }

  async hostedQuery(hosted, endpoint, body, attempt = 0) {
    await this.throttle(100);
    let res;
    try {
      res = await fetch(`${hosted.url}/functions/v1/igdb/${endpoint}`, {
        method: 'POST',
        headers: { apikey: hosted.key || '', Accept: 'application/json', 'Content-Type': 'text/plain' },
        body,
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new IgdbError('Could not reach Torrent Arcade’s IGDB service. Check your internet connection.', 'NETWORK');
    }
    if ((res.status === 429 || res.status === 503 || res.status === 504) && attempt < 2) {
      const info = res.status === 503 ? await res.clone().json().catch(() => ({})) : {};
      if (info.code !== 'NOT_CONFIGURED') {
        await sleep(1500 * (attempt + 1));
        return this.hostedQuery(hosted, endpoint, body, attempt + 1);
      }
    }
    if (res.ok) return res.json();
    const info = await res.json().catch(() => ({}));
    // Not set up on this account server (no function, or no Twitch key yet): the player can add their own key.
    if (res.status === 404 || info.code === 'NOT_CONFIGURED') {
      throw new IgdbError('Torrent Arcade’s IGDB service isn’t available right now. You can add your own free IGDB key in Settings.', 'NO_CREDS');
    }
    if (res.status === 429) throw new IgdbError('Torrent Arcade’s IGDB service is busy. Try again in a minute.', 'NETWORK');
    const why = String(info.error || info.message || '').slice(0, 300);
    throw new IgdbError(why || `Torrent Arcade’s IGDB service returned an error (HTTP ${res.status}).`, res.status >= 500 ? 'NETWORK' : 'API');
  }

  // Game types and popularity types are tables in IGDB; look them up instead of hard-coding ids.
  async getLookups() {
    if (this.lookups) return this.lookups;
    const soft = (p) =>
      p.catch((e) => {
        if (e.code === 'API') return [];
        throw e;
      });
    const [types, pops] = await Promise.all([
      soft(this.query('game_types', 'fields id,type; limit 100;')),
      soft(this.query('popularity_types', 'fields id,name; limit 100;')),
    ]);
    const wanted = ['main game', 'remake', 'remaster', 'expanded game', 'standalone expansion', 'port'];
    const gameTypeIds = (types || [])
      .filter((t) => wanted.includes(String(t.type || '').toLowerCase()))
      .map((t) => t.id);
    const pick = (re) => (pops || []).find((p) => re.test(p.name || ''));
    const pop = pick(/visit/i) || pick(/want to play/i) || pick(/playing/i);
    this.lookups = { gameTypeIds, popularityTypeId: pop ? pop.id : null };
    return this.lookups;
  }

  // Main games released on PC: Torrent Arcade is for PC games only (docs/PRODUCT.md).
  async filters() {
    const { gameTypeIds } = await this.getLookups();
    const f = ['version_parent = null'];
    if (gameTypeIds.length) f.push(`game_type = (${gameTypeIds.join(',')})`);
    f.push(`platforms = (${PC_PLATFORM})`);
    return f;
  }

  async test() {
    this.reset();
    await this.query('games', 'fields name; limit 1;');
    return true;
  }

  async browse(view, offset = 0) {
    offset = Math.max(0, Number(offset) || 0);
    const f = await this.filters();
    const now = Math.floor(Date.now() / 1000);
    const day = 86400;
    const list = async (where, sort) => {
      const games = await this.query(
        'games',
        `${CARD_FIELDS} where ${where.join(' & ')}; sort ${sort}; limit ${PAGE}; offset ${offset};`
      );
      return { games, nextOffset: offset + games.length, hasMore: games.length === PAGE };
    };
    switch (view) {
      case 'popular':
        return this.popular(f, offset);
      case 'top':
        return list([...f, 'total_rating_count >= 150'], 'total_rating desc');
      case 'new':
        return list(
          [...f, `first_release_date <= ${now}`, `first_release_date >= ${now - 120 * day}`, 'hypes >= 3'],
          'first_release_date desc'
        );
      case 'upcoming':
        return list([...f, `first_release_date > ${now}`, 'hypes >= 3'], 'hypes desc');
      default:
        throw new IgdbError(`Unknown view "${view}"`, 'API');
    }
  }

  async popular(f, offset) {
    const { popularityTypeId } = await this.getLookups();
    if (popularityTypeId == null) {
      const games = await this.query(
        'games',
        `${CARD_FIELDS} where ${[...f, 'total_rating_count > 0'].join(' & ')}; sort total_rating_count desc; limit ${PAGE}; offset ${offset};`
      );
      return { games, nextOffset: offset + games.length, hasMore: games.length === PAGE };
    }
    // Over-fetch primitives because the filters (PC only, main games) drop some of them.
    const window = PAGE * 3;
    const prims = await this.query(
      'popularity_primitives',
      `fields game_id,value; where popularity_type = ${popularityTypeId}; sort value desc; limit ${window}; offset ${offset};`
    );
    const ids = [...new Set(prims.map((p) => p.game_id).filter(Boolean))];
    let games = [];
    if (ids.length) {
      games = await this.query(
        'games',
        `${CARD_FIELDS} where ${[`id = (${ids.join(',')})`, ...f].join(' & ')}; limit ${ids.length};`
      );
      const rank = new Map(ids.map((id, i) => [id, i]));
      games.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    }
    return { games, nextOffset: offset + prims.length, hasMore: prims.length === window };
  }

  async search(text, offset = 0) {
    offset = Math.max(0, Number(offset) || 0);
    const q = String(text || '').replace(/["\\]/g, ' ').trim().slice(0, 100);
    if (!q) return { games: [], nextOffset: 0, hasMore: false };
    const f = await this.filters();
    const games = await this.query(
      'games',
      `search "${q}"; ${CARD_FIELDS} where ${f.join(' & ')}; limit ${PAGE}; offset ${offset};`
    );
    return { games, nextOffset: offset + games.length, hasMore: games.length === PAGE };
  }

  // A few likely matches for a game name found on disk (no PC-only filter: it's already installed).
  async searchMatches(text) {
    const q = String(text || '').replace(/["\\]/g, ' ').trim().slice(0, 100);
    if (!q) return [];
    const { gameTypeIds } = await this.getLookups();
    const where = ['version_parent = null'];
    if (gameTypeIds.length) where.push(`game_type = (${gameTypeIds.join(',')})`);
    return this.query('games', `search "${q}"; ${CARD_FIELDS} where ${where.join(' & ')}; limit 6;`);
  }

  // Fresh card data for specific games (used to refresh the wishlist). No platform/type filters:
  // the user picked these games themselves.
  async gamesByIds(ids) {
    const clean = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    const out = [];
    for (let i = 0; i < clean.length; i += 500) {
      const chunk = clean.slice(i, i + 500);
      out.push(...(await this.query('games', `${CARD_FIELDS} where id = (${chunk.join(',')}); limit ${chunk.length};`)));
    }
    return out;
  }

  // "For you": the games IGDB lists as similar to yours (seeds: the ones you play, finished or want,
  // { id, weight }), PC main games only, scored by how many of yours list them (weighted), how well
  // they fit the genres you play most (genres: { name: weight }) and their rating. Each says which of
  // yours it's most like (because). exclude: games already yours.
  async forYou(seeds, { genres = {}, exclude = [] } = {}) {
    const weight = new Map();
    for (const s of seeds) if (Number(s.id) > 0 && !weight.has(Number(s.id))) weight.set(Number(s.id), Number(s.weight) || 1);
    const ids = [...weight.keys()].slice(0, 20);
    if (!ids.length) return [];
    const rows = await this.query('games', `fields name,similar_games; where id = (${ids.join(',')}); limit ${ids.length};`);
    const skip = new Set([...exclude.map(Number), ...ids]);
    const votes = new Map(); // candidate id → { score, because, best }
    for (const r of rows) {
      const w = weight.get(r.id) || 1;
      for (const sid of r.similar_games || []) {
        if (skip.has(sid)) continue;
        const v = votes.get(sid) || { score: 0, because: null, best: 0 };
        v.score += w;
        if (w > v.best) Object.assign(v, { best: w, because: r.name });
        votes.set(sid, v);
      }
    }
    const top = [...votes].sort((a, b) => b[1].score - a[1].score).slice(0, 150).map(([id]) => id);
    if (!top.length) return [];
    const f = await this.filters();
    const games = await this.query('games', `${CARD_FIELDS} where ${[`id = (${top.join(',')})`, ...f].join(' & ')}; limit ${top.length};`);
    const most = Math.max(1, ...Object.values(genres));
    return games
      .map((g) => {
        const v = votes.get(g.id);
        const fitsGenres = (g.genres || []).reduce((s, x) => s + (genres[x.name] || 0) / most, 0);
        const score = v.score + 0.8 * Math.min(fitsGenres, 2) + (g.total_rating || 55) / 100 - (g.cover ? 0 : 2);
        return { g: { ...g, because: v.because }, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map((x) => x.g);
  }

  // The best wide picture, a second one for backgrounds, the logo and the summary for a few games at
  // once, for Home and TV mode.
  async art(ids) {
    const clean = [...new Set((ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
    if (!clean.length) return [];
    const rows = await this.query('games', `fields ${PICTURE_FIELDS},summary,version_parent,parent_game,game_type; where id = (${clean.join(',')}); limit ${clean.length};`);
    // Games short of a picture, a poster, a logo or a summary borrow them from the game they're a version of.
    const short = (g) => !pickArt(g) || !pickPoster(g) || !pickLogo(g) || !g.summary;
    const want = [...new Set(rows.filter(short).map(rootId).filter(Boolean))].slice(0, 50);
    const roots = new Map();
    if (want.length) {
      const got = await this.query('games', `fields ${PICTURE_FIELDS},summary; where id = (${want.join(',')}); limit ${want.length};`).catch(() => []);
      got.forEach((r) => roots.set(r.id, r));
    }
    return rows.map((g) => {
      const root = roots.get(rootId(g)) || null;
      const { card, cardLogo, ...auto } = autoArt(g, root);
      return { id: g.id, ...auto, summary: g.summary || root?.summary || '' };
    });
  }

  // One game's pictures to choose from (wide ones, logos, posters), and what the app picks by itself:
  // the TV card's picture, the background, the logo and the cover.
  async pictures(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return { pictures: [], logos: [], posters: [], auto: {} };
    // The game and its family (an "Enhanced" version and the game it expands, an edition and its game,
    // their remasters and ports): every one's pictures, the game's own first. from: another game's name.
    const fam = await this.family(n);
    const ids = fam?.ids?.length ? fam.ids : [n];
    const rows = await this.query('games', `fields name,${PICTURE_FIELDS},cover.image_id,cover.width,cover.height,version_parent,remasters,remakes,ports; where id = (${ids.join(',')}); limit ${ids.length};`);
    const g = rows.find((r) => r.id === n);
    const others = ids.map((id) => rows.find((r) => r.id === id && id !== n)).filter(Boolean);
    // Covers of its editions, remasters, remakes and ports too, as posters (best effort).
    const near = [...new Set([g?.version_parent, ...(g?.remasters || []), ...(g?.remakes || []), ...(g?.ports || [])].filter((v) => Number.isInteger(v) && !ids.includes(v)))].slice(0, 20);
    const tops = [n, g?.version_parent].filter((v) => Number.isInteger(v));
    const related = await this.query('games', `fields name,cover.image_id,cover.width,cover.height; where (${near.length ? `id = (${near.join(',')}) | ` : ''}version_parent = (${tops.join(',')})) & id != ${n} & cover != null; limit 40;`).catch(() => []);
    const merge = (list, max) => {
      const seen = new Set();
      return list.flat().filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, max);
    };
    const tag = (list, other) => list.map((p) => ({ ...p, from: other.name }));
    const auto = autoArt(g || {}, rows.find((r) => r.id === fam?.root?.id) || null);
    return {
      pictures: merge([listPictures(g), ...others.map((o) => tag(listPictures(o).slice(0, 30), o))], 120),
      logos: merge([listLogos(g), ...others.map((o) => tag(listLogos(o), o))], 30),
      posters: listPosters(g, [...others, ...related.filter((r) => !ids.includes(r.id))]),
      auto: { card: auto.card, cardLogo: auto.cardLogo, bg: auto.backdrop, logo: auto.logo, cover: g?.cover?.image_id || null },
      family: fam ? { root: fam.root, names: others.map((o) => o.name) } : null,
    };
  }

  // Events from six weeks ago to four months ahead, earliest first; the app sorts them into on now,
  // coming up and just happened. Asked in whole hours, so for the rest of the hour the same question
  // is answered from the hosted service's cache.
  async events() {
    const hour = Math.floor(Date.now() / 3600e3) * 3600;
    const rows = await this.query(
      'events',
      `${EVENT_FIELDS} where start_time >= ${hour - 42 * 86400} & start_time < ${hour + 120 * 86400}; sort start_time asc; limit 300;`
    );
    return rows.map(cleanEvent).filter(Boolean);
  }

  // One event, with the games shown at it as cards, in the event's order.
  async event(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) throw new IgdbError('Invalid event id', 'API');
    const e = cleanEvent((await this.query('events', `${EVENT_FIELDS} where id = ${n}; limit 1;`))[0]);
    if (!e) throw new IgdbError('IGDB has no event with that id.', 'API');
    const ids = e.gameIds.slice(0, 500);
    const games = ids.length ? await this.query('games', `${EVENT_GAME_FIELDS} where id = (${ids.join(',')}); limit ${ids.length};`) : [];
    const rank = new Map(ids.map((g, i) => [g, i]));
    e.games = games.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    return e;
  }

  async game(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) throw new IgdbError('Invalid game id', 'API');
    const rows = await this.query('games', `${DETAIL_FIELDS} where id = ${n}; limit 1;`);
    if (!rows.length) throw new IgdbError('IGDB has no game with that id.', 'API');
    const g = rows[0];
    g.hero = pickArt(g);
    g.logo = pickLogo(g);
    g.videos = cleanVideos(g.videos);
    return g;
  }
}

module.exports = { IgdbClient, IgdbError, autoArt, pickArt, pickPoster, pickLogo, pickBackdrop, listPictures, listLogos, listPosters, cleanVideos, cleanEvent };

}, {"./family":2}],
// ---- src/family.js
[function (require, module, exports) {
'use strict';
// A game's family: the game it is a version of, and that game's other versions. One set of rules for
// the whole app: artwork to choose from, torrent searches, and (in Torrent Arcade's service) music.
//   - An edition ("Control: Ultimate Edition") belongs with the game it's an edition of (IGDB's
//     version_parent).
//   - A remaster (game type 9), an expanded game (10: "Grand Theft Auto V Enhanced") or a port (11)
//     belongs with the game it remasters, expands or ports (parent_game). A remake doesn't: it's a
//     new game.
//   - With neither link, a name like an edition's ("… Enhanced", "… Definitive Edition", "(GOTY)")
//     is matched by name to the game without it.
// The service finds a game's music with the same rules (findOst and ostName in
// supabase/functions/igdb/index.ts); test/igdb-service.test.js checks both read names alike.

const FAMILY_TYPES = [9, 10, 11];

// The game's own name without what a store edition adds: "Cyberpunk 2077: Ultimate Edition",
// "Mass Effect Legendary Edition", "Dark Souls: Remastered", "Death Stranding Director's Cut",
// "Fallout 4 (GOTY)", "Grand Theft Auto V Enhanced" → "Cyberpunk 2077", "Mass Effect", "Dark Souls",
// "Death Stranding", "Fallout 4", "Grand Theft Auto V". A name that would end up empty stays as it is.
const EDITION_WORD = String.raw`(?:game of the year|goty|complete|ultimate|enhanced|definitive|deluxe|digital|special|anniversary|legendary|gold|premium|standard|collector'?s|limited|platinum|royal|champions?|director'?s|remastered|hd|classic|extended|expanded|evil|super|launch|day one|year \d+|\d+(?:st|nd|rd|th))`;
// Tried in order, the first that changes the name wins, then again from the top.
const EDITION_ENDINGS = [
  new RegExp(String.raw`[\s,:–—-]*\b(?:${EDITION_WORD}\s+)+edition\s*$`, 'i'), // "Skyrim Special Edition"
  /\s*[([][^)\]]*\b(?:edition|goty|game of the year|remaster(?:ed)?|director'?s cut)\b[^)\]]*[)\]]\s*$/i, // "(GOTY)"
  /[\s,:–—-]*\b(?:hd\s+)?remaster(?:ed)?\s*$/i,
  /[\s,:–—-]*\bdirector'?s cut\s*$/i,
  /[\s,:–—-]*\b(?:goty|game of the year)\s*$/i,
  /[\s,:–—-]*\b(?:enhanced|definitive)\s*$/i, // "Grand Theft Auto V Enhanced"
  // any other short "… Edition" after ":", " - ", "–" or "—": "Hole io: Blossom Edition"
  /\s*(?::|\s-|[–—])\s*(?:[^\s:–—]+\s+){1,3}edition\s*$/i,
];
function baseName(name) {
  const original = String(name || '').replace(/[™®©]/g, '').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  let s = original;
  for (let i = 0; i < 6; i++) {
    const next = EDITION_ENDINGS.map((re) => s.replace(re, '').trim()).find((t) => t && t !== s);
    if (!next) break;
    s = next;
  }
  return s;
}

// Two names for the same game, whatever their case, accents and punctuation.
const nameKey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/['’`]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

// The id of the game `g` is a version of, from an IGDB row whose version_parent / parent_game are ids
// or { id, name }. null: none.
const idOf = (v) => (Number.isInteger(v) ? v : Number.isInteger(v?.id) ? v.id : null);
function rootId(g) {
  return idOf(g?.version_parent) || (FAMILY_TYPES.includes(g?.game_type) ? idOf(g?.parent_game) : null) || null;
}

// The names to search torrents by: the game's own, without its edition words, and the name of the
// game it's a version of. At most three, no two alike.
function searchNames(name, rootName) {
  const seen = new Set();
  return [name, baseName(name), rootName, rootName && baseName(rootName)]
    .map((s) => String(s || '').trim())
    .filter((s) => s && nameKey(s) && !seen.has(nameKey(s)) && seen.add(nameKey(s)))
    .slice(0, 3);
}

// The family of game `id`, through IGDB (query: the IgdbClient's query(endpoint, body)):
//   { id, name, root: { id, name } | null, ids: [id, root, the root's other versions…] (at most 8),
//     names: searchNames, series: { collections, franchises } (IGDB ids, for findRivals) }
// root is null when the game is the root itself.
async function findFamily(query, id) {
  const [g] = await query('games', `fields name,game_type,version_parent.name,parent_game.name,collections,franchises,franchise; where id = ${id}; limit 1;`);
  if (!g) return null;
  let root = null;
  const linked = rootId(g);
  if (linked) {
    const r = idOf(g.version_parent) === linked ? g.version_parent : g.parent_game;
    root = { id: linked, name: String(r?.name || '') };
  } else {
    const base = baseName(g.name);
    if (base && nameKey(base) !== nameKey(g.name)) {
      const q = base.replace(/["\\]/g, ' ').slice(0, 100);
      const found = await query('games', `search "${q}"; fields name; where version_parent = null & id != ${id}; limit 10;`).catch(() => []);
      const hit = found.find((r) => nameKey(r.name) === nameKey(base));
      if (hit) root = { id: hit.id, name: hit.name };
    }
  }
  const top = root?.id || id;
  // The root's editions, remasters, expanded games and ports (not its DLCs or remakes): the remasters
  // and the like first, they have artwork of their own more often than editions do.
  const members = await query('games',
    `fields name,game_type,version_parent; where version_parent = ${top} | (parent_game = ${top} & game_type = (${FAMILY_TYPES.join(',')})); limit 20;`
  ).catch(() => []);
  members.sort((a, b) => (a.version_parent ? 1 : 0) - (b.version_parent ? 1 : 0));
  const ids = [...new Set([id, top, ...members.map((m) => m.id)].filter(Number.isInteger))].slice(0, 8);
  const ints = (v) => (Array.isArray(v) ? v : [v]).filter((x) => Number.isInteger(x) && x > 0);
  const series = { collections: ints(g.collections).slice(0, 10), franchises: [...new Set([...ints(g.franchise), ...ints(g.franchises)])].slice(0, 10) };
  return { id, name: g.name, root, ids, names: searchNames(g.name, root?.name), series };
}

// The game types that are part of a game when they hang off it (parent_game): its DLCs and expansions,
// remasters, expanded games and ports, episodes and seasons, packs and updates. Their torrents are this
// game's torrents.
const PART_TYPES = [1, 2, 6, 7, 9, 10, 11, 13, 14];

// Other games whose torrents could pass for this one's: the rest of its series (IGDB collections and
// franchises: "God of War Ragnarök" and "God of War III" for God of War) and games found by its name
// ("Mind Control" for Control), but not the game's own family (fam: findFamily), its editions, or what's
// part of it (PART_TYPES). Names only; src/sources.js keeps those that hold all of the game's name and
// more. At most 150.
async function findRivals(query, fam) {
  if (!fam) return [];
  const own = new Set(fam.ids || [fam.id]);
  const ownNames = new Set((fam.names || []).map(nameKey));
  // the names' short forms too ("God of War" for "God of War: Ascension"), searched as well
  const shorts = (fam.names || []).map((n) => String(n).split(/:| - | – /)[0].trim());
  const terms = [...new Set([...shorts, ...(fam.names || [])].map((n) => n.replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)).filter((n) => nameKey(n)))].slice(0, 2);
  const fields = 'fields name,game_type,parent_game,version_parent';
  const { collections = [], franchises = [] } = fam.series || {};
  const inSeries = [collections.length ? `collections = (${collections.join(',')})` : '', franchises.length ? `franchises = (${franchises.join(',')})` : ''].filter(Boolean);
  const asks = [
    ...terms.map((t) => query('games', `search "${t}"; ${fields}; where version_parent = null; limit 50;`)),
    inSeries.length ? query('games', `${fields}; where (${inSeries.join(' | ')}) & version_parent = null; limit 100;`) : null,
  ].filter(Boolean);
  const rows = (await Promise.allSettled(asks)).flatMap((a) => (a.status === 'fulfilled' && Array.isArray(a.value) ? a.value : []));
  const seen = new Set();
  return rows
    .filter((r) => r && typeof r.name === 'string' && Number.isInteger(r.id) && !own.has(r.id) && !idOf(r.version_parent))
    .filter((r) => !(PART_TYPES.includes(r.game_type) && own.has(idOf(r.parent_game))))
    .filter((r) => !ownNames.has(nameKey(r.name)) && !ownNames.has(nameKey(baseName(r.name))))
    .map((r) => r.name.trim())
    .filter((n) => n && !seen.has(nameKey(n)) && seen.add(nameKey(n)))
    .slice(0, 150);
}

module.exports = { FAMILY_TYPES, PART_TYPES, baseName, nameKey, rootId, searchNames, findFamily, findRivals };

}, {}],
// ---- src/library.js
[function (require, module, exports) {
'use strict';
// The user's game library: wishlist + play status (backlog / playing / finished / dropped).
// One JSON file per profile: library.json when signed out, library-<userId>.json per account.
// Entries are never hard-deleted (an entry with no wishlist and no status is just inactive), so
// last-write-wins sync between devices works without tombstone bookkeeping.

const fs = require('fs');
const path = require('path');

const STATUSES = ['backlog', 'playing', 'finished', 'dropped'];

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const ms = (v) => (v == null ? null : typeof v === 'number' ? v : Date.parse(v) || null);

// Keep only the IGDB card fields we show, from either an IGDB game object or a stored entry.
function cardFields(g) {
  const imageId = String(g?.cover?.image_id ?? g?.cover_image_id ?? '').replace(/[^a-z0-9]/gi, '');
  const genres = Array.isArray(g?.genres) ? g.genres.map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean) : [];
  return {
    name: String(g?.name || 'Unknown game').slice(0, 300),
    cover: imageId ? { image_id: imageId } : null,
    first_release_date: num(g?.first_release_date),
    total_rating: num(g?.total_rating),
    genres: genres.slice(0, 3).map((name) => ({ name: String(name).slice(0, 80) })),
  };
}

function normalize(e) {
  const id = Number(e?.id ?? e?.game_id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return {
    id,
    ...cardFields(e),
    wishlisted: !!e.wishlisted,
    wishlistedAt: ms(e.wishlistedAt ?? e.wishlisted_at),
    status: STATUSES.includes(e.status) ? e.status : null,
    statusAt: ms(e.statusAt ?? e.status_at),
    startedAt: ms(e.startedAt ?? e.started_at),
    finishedAt: ms(e.finishedAt ?? e.finished_at),
    updatedAt: ms(e.updatedAt ?? e.updated_at) || Date.now(),
    dirty: !!e.dirty,
  };
}

const isActive = (e) => e.wishlisted || !!e.status;

// Where a library is kept: a JSON file on the PC. The phone app (phone/) keeps it in the browser
// instead, with the same rules: a store is { read() → saved object or null, write(object) }.
function fileStore(file) {
  return {
    read: () => JSON.parse(fs.readFileSync(file, 'utf8')),
    write(data) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
      fs.renameSync(tmp, file);
    },
  };
}

class Library {
  constructor(file, store = fileStore(file)) {
    this.file = file;
    this.store = store;
    this.entries = new Map();
  }

  load() {
    this.entries.clear();
    try {
      const raw = this.store.read();
      for (const e of raw?.items || []) {
        const n = normalize(e);
        if (n) this.entries.set(n.id, n);
      }
    } catch {
      /* no file yet */
    }
    return this;
  }

  save() {
    this.store.write({ version: 2, items: [...this.entries.values()] });
  }

  // Convert the old wishlist.json (v1) into this library, once.
  migrateWishlist(wishlistFile) {
    if (!fs.existsSync(wishlistFile)) return 0;
    let n = 0;
    try {
      const raw = JSON.parse(fs.readFileSync(wishlistFile, 'utf8'));
      for (const g of raw.items || []) {
        const e = normalize({ ...g, wishlisted: true, wishlistedAt: g.addedAt, updatedAt: g.addedAt, dirty: true });
        if (e && !this.entries.has(e.id)) {
          this.entries.set(e.id, e);
          n++;
        }
      }
      this.save();
      fs.renameSync(wishlistFile, `${wishlistFile}.migrated`);
    } catch {
      /* leave the old file alone if anything goes wrong */
    }
    return n;
  }

  list() {
    return [...this.entries.values()].filter(isActive).map(({ dirty, ...e }) => e);
  }

  activeCount() {
    return this.list().length;
  }

  touch(game) {
    const n = normalize({ ...game, id: game.id });
    if (!n) throw new Error('Invalid game.');
    const prev = this.entries.get(n.id);
    const e = prev ? { ...prev, ...cardFields(game) } : { ...n, wishlisted: false, wishlistedAt: null, status: null, statusAt: null, startedAt: null, finishedAt: null };
    return e;
  }

  setWish(game, on) {
    const e = this.touch(game);
    e.wishlisted = !!on;
    e.wishlistedAt = on ? Date.now() : null;
    return this.commit(e);
  }

  setStatus(game, status) {
    if (status !== null && !STATUSES.includes(status)) throw new Error('Unknown status.');
    const e = this.touch(game);
    const now = Date.now();
    e.status = status;
    e.statusAt = status ? now : null;
    if (status === 'playing' && !e.startedAt) e.startedAt = now;
    if (status === 'finished') e.finishedAt = now;
    if (status === null) {
      e.startedAt = null;
      e.finishedAt = null;
    }
    // Once you own/play a game it comes off the wishlist.
    if (status && e.wishlisted) {
      e.wishlisted = false;
      e.wishlistedAt = null;
    }
    return this.commit(e);
  }

  commit(e) {
    e.updatedAt = Date.now();
    e.dirty = true;
    this.entries.set(e.id, e);
    this.save();
    const { dirty, ...out } = e;
    return out;
  }

  // Refresh IGDB card details (doesn't count as a user change, so it doesn't bump updatedAt).
  refreshCards(games) {
    for (const g of games) {
      const e = this.entries.get(Number(g.id));
      if (e) Object.assign(e, cardFields(g));
    }
    this.save();
  }

  // Merge rows from another device/server: newer updatedAt wins per game.
  mergeRemote(rows) {
    let changed = 0;
    for (const r of rows) {
      const remote = normalize(r);
      if (!remote) continue;
      const local = this.entries.get(remote.id);
      if (!local || remote.updatedAt > local.updatedAt) {
        this.entries.set(remote.id, { ...remote, dirty: false });
        changed++;
      } else if (local.updatedAt > remote.updatedAt) {
        local.dirty = true;
      }
    }
    if (changed) this.save();
    return changed;
  }

  dirty() {
    return [...this.entries.values()].filter((e) => e.dirty);
  }

  markClean(entries) {
    for (const e of entries) {
      const cur = this.entries.get(e.id);
      if (cur && cur.updatedAt === e.updatedAt) cur.dirty = false;
    }
    this.save();
  }

  // Move everything active from another library into this one (anonymous → account on sign-in).
  absorb(other) {
    let n = 0;
    for (const e of other.entries.values()) {
      if (!isActive(e)) continue;
      const mine = this.entries.get(e.id);
      if (!mine || e.updatedAt >= mine.updatedAt) {
        this.entries.set(e.id, { ...e, dirty: true });
        n++;
      }
    }
    this.save();
    return n;
  }

  clear() {
    this.entries.clear();
    this.save();
  }
}

module.exports = { Library, STATUSES, cardFields, isActive };

}, {}],
// ---- src/cloud.js
[function (require, module, exports) {
'use strict';
// Accounts and cloud storage on Supabase (https://supabase.com), spoken to over its REST APIs:
// GoTrue for auth (/auth/v1) and PostgREST for data (/rest/v1). Row Level Security on the
// tables (see supabase/schema.sql) means each user can only read and write their own rows.

const fs = require('fs');
const path = require('path');

class CloudError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

const AUTH_MESSAGES = {
  invalid_credentials: 'Wrong email or password.',
  email_not_confirmed: 'Confirm your email first — enter the code we sent you.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_exists: 'An account with this email already exists. Sign in instead.',
  weak_password: 'Choose a stronger password (at least 8 characters).',
  otp_expired: 'That code or link is wrong or has expired. Ask for a new email.',
  over_email_send_rate_limit: 'Supabase’s built-in email only sends a few emails an hour. Wait a while and try again.',
  email_address_not_authorized: 'Supabase’s built-in email can only send to the email on your Supabase account. Sign up with that email, or turn off “Confirm email” in Supabase (Authentication → Sign In / Providers → Email).',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  signup_disabled: 'New sign-ups are turned off on this account server.',
  email_address_invalid: 'That email address isn’t valid.',
  validation_failed: 'Check the email and password.',
  same_password: 'Choose a password different from your old one.',
};

// Where the signed-in session is kept: a file on the PC (sealed with Windows data protection). The
// phone app (phone/) keeps it in the browser: a store is { read() → text, write(text), clear() }.
function fileStore(file) {
  return {
    read: () => fs.readFileSync(file, 'utf8'),
    write(text) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    },
    clear() {
      try {
        fs.unlinkSync(file);
      } catch {
        /* already gone */
      }
    },
  };
}

class Cloud {
  constructor({ getConfig, sessionFile, seal = (s) => s, unseal = (s) => s, store = fileStore(sessionFile) }) {
    this.getConfig = getConfig;
    this.sessionFile = sessionFile;
    this.store = store;
    this.seal = seal;
    this.unseal = unseal;
    this.session = null;
    this.refreshing = null;
  }

  configured() {
    const { url, anonKey } = this.getConfig();
    return !!(url && anonKey);
  }

  base() {
    const { url, anonKey } = this.getConfig();
    if (!url || !anonKey) throw new CloudError('Set up the account server in Settings first.', 'NOT_CONFIGURED');
    return { url: String(url).replace(/\/+$/, ''), anonKey };
  }

  // ---------- session persistence (encrypted with Windows data protection) ----------
  loadSession() {
    try {
      const raw = JSON.parse(this.unseal(this.store.read()));
      if (raw?.access_token && raw?.refresh_token && raw?.user?.id) this.session = raw;
    } catch {
      this.session = null;
    }
    return this.session;
  }

  saveSession(s) {
    this.session = {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_at: s.expires_at || Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600),
      user: { id: s.user.id, email: s.user.email, display_name: s.user.user_metadata?.display_name || s.user.display_name || '' },
    };
    this.store.write(this.seal(JSON.stringify(this.session)));
    return this.session;
  }

  clearSession() {
    this.session = null;
    this.store.clear();
  }

  user() {
    return this.session ? { ...this.session.user } : null;
  }

  // ---------- HTTP ----------
  async request(pathname, { method = 'GET', body, auth = false, headers = {} } = {}) {
    const { url, anonKey } = this.base();
    const h = { apikey: anonKey, 'Content-Type': 'application/json', Accept: 'application/json', ...headers };
    if (auth) h.Authorization = `Bearer ${await this.accessToken()}`;
    // Legacy anon keys are JWTs and go in Authorization too; new sb_publishable_ keys only go in apikey.
    else if (!h.Authorization && anonKey.startsWith('eyJ')) h.Authorization = `Bearer ${anonKey}`;
    let res;
    try {
      res = await fetch(`${url}${pathname}`, {
        method,
        headers: h,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new CloudError('Can’t reach the account server. You’re probably offline — changes will sync later.', 'OFFLINE');
    }
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && auth) {
      throw new CloudError('Your session expired. Sign in again.', 'SESSION_EXPIRED');
    }
    if (!res.ok && pathname.startsWith('/rest/') && (res.status === 404 || /PGRST205|42P01/.test(String(json?.code)))) {
      const err = new CloudError('Your account works, but the account database isn’t set up yet, so nothing can sync. Run the setup SQL (Settings → Account → Copy SQL) in Supabase’s SQL Editor.', 'NO_TABLES');
      err.status = res.status;
      err.serverCode = String(json?.code || '');
      throw err;
    }
    if (!res.ok) {
      const code = json?.error_code || json?.code || json?.error || '';
      const msg = AUTH_MESSAGES[code] || json?.msg || json?.message || json?.error_description || `Account server error (HTTP ${res.status}).`;
      const err = new CloudError(msg, code === 'email_not_confirmed' ? 'CONFIRM' : 'API');
      err.status = res.status;
      err.serverCode = String(code);
      throw err;
    }
    return json;
  }

  async accessToken() {
    if (!this.session) throw new CloudError('You’re signed out.', 'SIGNED_OUT');
    if (this.session.expires_at - 60 > Date.now() / 1000) return this.session.access_token;
    if (!this.refreshing) {
      this.refreshing = this.request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: { refresh_token: this.session.refresh_token },
      })
        .then((s) => this.saveSession({ ...s, user: s.user || this.session.user }).access_token)
        .catch((e) => {
          if (e.code !== 'OFFLINE') {
            this.clearSession();
            throw new CloudError('Your session expired. Sign in again.', 'SESSION_EXPIRED');
          }
          throw e;
        })
        .finally(() => {
          this.refreshing = null;
        });
    }
    return this.refreshing;
  }

  // ---------- auth ----------
  async signUp(email, password, displayName) {
    const r = await this.request('/auth/v1/signup', {
      method: 'POST',
      body: { email, password, data: { display_name: displayName || '' } },
    });
    if (r?.access_token) {
      this.saveSession(r);
      return { status: 'signed_in', user: this.user() };
    }
    return { status: 'confirm', email };
  }

  // What the user pasted from a Supabase email: a 6-digit code, the link itself, or the address of
  // the page the link opened (which carries the session in its #fragment). Works with Supabase's
  // default email templates, so nothing has to be changed in the dashboard.
  static parseEmailProof(input) {
    const s = String(input || '').trim();
    if (/^\d{6,10}$/.test(s)) return { token: s };
    let u = null;
    try {
      u = new URL(s);
    } catch {
      /* not a URL */
    }
    if (u) {
      const hash = new URLSearchParams(u.hash.replace(/^#/, ''));
      if (hash.get('access_token') && hash.get('refresh_token')) {
        return { session: { access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token'), expires_in: Number(hash.get('expires_in')) || 3600 } };
      }
      if (hash.get('error_description')) throw new CloudError(`${hash.get('error_description').replace(/\+/g, ' ')}. Ask for a new email.`, 'API');
      const tokenHash = u.searchParams.get('token_hash') || u.searchParams.get('token');
      if (tokenHash) return { token_hash: tokenHash, type: u.searchParams.get('type') || null };
    }
    throw new CloudError('Paste the 6-digit code, or the whole link from the email.', 'API');
  }

  async verify(email, input, type) {
    const p = Cloud.parseEmailProof(input);
    if (p.session) {
      const user = await this.request('/auth/v1/user', { headers: { Authorization: `Bearer ${p.session.access_token}` } });
      this.saveSession({ ...p.session, user });
      return this.user();
    }
    const body = p.token ? { type, email, token: p.token } : { type: p.type || type, token_hash: p.token_hash };
    const r = await this.request('/auth/v1/verify', { method: 'POST', body });
    if (!r?.access_token) throw new CloudError('That code or link is wrong or has expired.', 'API');
    this.saveSession(r);
    return this.user();
  }

  async resendSignup(email) {
    await this.request('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email } });
  }

  async signIn(email, password) {
    const r = await this.request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
    this.saveSession(r);
    return this.user();
  }

  async sendRecovery(email) {
    await this.request('/auth/v1/recover', { method: 'POST', body: { email } });
  }

  async resetPassword(email, code, newPassword) {
    await this.verify(email, code, 'recovery');
    await this.request('/auth/v1/user', { method: 'PUT', auth: true, body: { password: newPassword } });
    return this.user();
  }

  async updateDisplayName(name) {
    const u = await this.request('/auth/v1/user', { method: 'PUT', auth: true, body: { data: { display_name: name } } });
    this.saveSession({ ...this.session, user: { ...u, display_name: u?.user_metadata?.display_name ?? name } });
    return this.user();
  }

  async signOut() {
    if (this.session) {
      await this.request('/auth/v1/logout', { method: 'POST', auth: true }).catch(() => {});
    }
    this.clearSession();
  }

  // ---------- data ----------
  async pullGames() {
    return (await this.request('/rest/v1/user_games?select=*', { auth: true })) || [];
  }

  async pushGames(rows) {
    if (!rows.length) return;
    await this.request('/rest/v1/user_games?on_conflict=user_id,game_id', {
      method: 'POST',
      auth: true,
      body: rows,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    });
  }

  // Play time: one row per game per PC, so each PC only ever writes its own rows (no conflicts).
  async pullPlaytime() {
    return (await this.request('/rest/v1/user_playtime?select=game_id,device_id,device_name,playtime_ms,last_played_at,updated_at', { auth: true })) || [];
  }

  async pushPlaytime(rows) {
    if (!rows.length) return;
    await this.request('/rest/v1/user_playtime?on_conflict=user_id,game_id,device_id', {
      method: 'POST',
      auth: true,
      body: rows.map((r) => ({ user_id: this.session.user.id, ...r })),
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    });
  }

  // Artwork picks: one row per game, newest change wins (src/art-sync.js).
  async pullArtPicks() {
    return (await this.request('/rest/v1/user_art_picks?select=game_id,pick,updated_at', { auth: true })) || [];
  }

  async pushArtPicks(rows) {
    if (!rows.length) return;
    await this.request('/rest/v1/user_art_picks?on_conflict=user_id,game_id', {
      method: 'POST',
      auth: true,
      body: rows.map((r) => ({ user_id: this.session.user.id, ...r })),
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    });
  }

  async pullProfile() {
    const rows = await this.request(`/rest/v1/profiles?select=*&user_id=eq.${encodeURIComponent(this.session.user.id)}`, { auth: true });
    return rows?.[0] || null;
  }

  async pushProfile(profile) {
    await this.request('/rest/v1/profiles?on_conflict=user_id', {
      method: 'POST',
      auth: true,
      body: [{ user_id: this.session.user.id, ...profile }],
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    });
  }

  // A quick check that the URL and key point at a working Supabase project with our tables.
  async test() {
    try {
      await this.request('/auth/v1/settings');
    } catch (e) {
      if (e.code === 'OFFLINE') throw e;
      throw new CloudError('That URL or key didn’t work. Copy them again from Project Settings → API in Supabase.', 'BAD_CONFIG');
    }
    try {
      await this.request('/rest/v1/user_games?select=game_id&limit=1');
    } catch (e) {
      if (e.code === 'OFFLINE') throw e;
      // Signed-out requests may be refused (the tables are for signed-in users only) — that's fine.
      const missing = e.status === 404 || /PGRST205|42P01/.test(e.serverCode || '') || /could not find the table|does not exist/i.test(e.message);
      if (missing) throw new CloudError('Connected, but the database tables are missing. Run supabase/schema.sql in the Supabase SQL editor.', 'NO_TABLES');
    }
    return true;
  }
}

// True for Supabase keys that must never ship in an app: new sb_secret_ keys and legacy
// service_role JWTs. Both bypass Row Level Security, i.e. they can read and change every user's data.
function isAdminKey(key) {
  const k = String(key || '').trim();
  if (k.startsWith('sb_secret_')) return true;
  if (k.startsWith('eyJ')) {
    try {
      return JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString('utf8')).role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

// Local library entry <-> user_games row
const iso = (v) => (v ? new Date(v).toISOString() : null);
function toRow(userId, e) {
  return {
    user_id: userId,
    game_id: e.id,
    name: e.name,
    cover_image_id: e.cover?.image_id || null,
    first_release_date: e.first_release_date,
    total_rating: e.total_rating,
    genres: (e.genres || []).map((g) => g.name),
    wishlisted: e.wishlisted,
    wishlisted_at: iso(e.wishlistedAt),
    status: e.status,
    status_at: iso(e.statusAt),
    started_at: iso(e.startedAt),
    finished_at: iso(e.finishedAt),
    updated_at: iso(e.updatedAt),
  };
}

module.exports = { Cloud, CloudError, toRow, isAdminKey };

}, {}],
// ---- renderer/events.js
[function (require, module, exports) {
'use strict';
// When an event is, and which ones go under On now, Coming up and Recently: one set of rules for the
// desktop, TV mode (both load this file before app.js) and the phone app (phone/, which bundles it).

// IGDB gives each event a start and often an end; with no end, it counts as on for three hours.
const EVENT_LIVE_MS = 3 * 3600e3;
const eventPhase = (e, now = Date.now()) => (now < e.start ? 'soon' : now < (e.end || e.start + EVENT_LIVE_MS) ? 'live' : 'past');
// On now, coming up (soonest first), and the ones that just happened (latest first).
function eventGroups(list, now = Date.now()) {
  const g = { live: [], soon: [], past: [] };
  for (const e of list || []) g[eventPhase(e, now)].push(e);
  g.live.sort((a, b) => a.start - b.start);
  g.soon.sort((a, b) => a.start - b.start);
  g.past.sort((a, b) => b.start - a.start);
  return g;
}
const eventsInOrder = (list) => Object.values(eventGroups(list)).flat();
// When an event is, in this device's time zone: a short tag ("Live now", "In 2 days", "3 days ago") and
// the day and time ("Today, 7:00 PM", "Sun, Dec 14, 8:00 PM").
function eventWhen(e, now = Date.now()) {
  const phase = eventPhase(e, now);
  const midnight = (ms) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(e.start) - midnight(now)) / 864e5);
  const start = new Date(e.start);
  const time = start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday'
    : start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(start.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
  const hours = Math.round((e.start - now) / 3600e3);
  const tag = phase === 'live' ? 'Live now'
    : phase === 'soon' ? (hours < 1 ? 'Starting soon' : days === 0 ? `In ${hours} hour${hours === 1 ? '' : 's'}` : days === 1 ? 'Tomorrow' : `In ${days} days`)
    : days === 0 ? 'Earlier today' : days === -1 ? 'Yesterday' : -days < 14 ? `${-days} days ago` : `${Math.round(-days / 7)} weeks ago`;
  return { phase, tag, when: `${day}, ${time}` };
}
// Games shown at an event that are on PC, or whose platforms aren't announced yet (most reveals).
const onPcOrUnknown = (g) => !g.platforms?.length || g.platforms.includes(6);

if (typeof module !== 'undefined') module.exports = { EVENT_LIVE_MS, eventPhase, eventGroups, eventsInOrder, eventWhen, onPcOrUnknown };

}, {}],
// ---- phone/config.js
[function (require, module, exports) {
module.exports = {"url":"https://yghejttolggsgvuyaebt.supabase.co","key":"sb_publishable_uAhg06nHhSTVwSTbNOikSw_o-ALcr-7","version":"1.0.15"};
}, {}]
];
const done = [];
function load(id) {
  if (done[id]) return done[id].exports;
  const [fn, deps] = defs[id];
  const module = (done[id] = { exports: {} });
  fn((spec) => (spec in deps ? load(deps[spec]) : {}), module, module.exports);
  return module.exports;
}
load(0);
})();
