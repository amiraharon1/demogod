/* Demo God for iPhone — by STUDIO MIRI. Copyright © 2026 Amir Aharon.
 * Reads and writes the same library.json as Demo God for Mac, through Dropbox.
 * Merging rule (same as the Mac): every demo has updatedAt; the newer copy wins.
 * Unknown fields are kept as they are, so the Mac's data survives round trips. */
'use strict';
{
const CONFIG = {
  appKey: 'bkn4oazyyjsfvdz',
  libraryPath: '/library.json',
};
const REDIRECT = location.origin + location.pathname.replace(/index\.html$/, '');

// ---------- small helpers ----------
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const nowISO = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const newID = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16);
})).toUpperCase();
const ms = (iso) => (iso ? Date.parse(iso) : 0);
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
const today = () => startOfDay(Date.now());
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.getDate() + '.' + (d.getMonth() + 1) + (d.getFullYear() !== new Date().getFullYear() ? '.' + String(d.getFullYear()).slice(2) : '');
};
const daysAgo = (iso) => {
  const n = Math.round((today() - startOfDay(iso)) / 86400000);
  if (n <= 0) return 'היום';
  if (n === 1) return 'אתמול';
  return 'לפני ' + n + ' ימים';
};
const toDateInput = (iso) => { const d = iso ? new Date(iso) : new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fromDateInput = (v) => { const [y, m, d] = v.split('-').map(Number); const x = new Date(y, m - 1, d, 12, 0, 0); return x.toISOString().replace(/\.\d{3}Z$/, 'Z'); };
const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

let toastTimer = null;
function toast(text, msLen = 2600) {
  const t = $('toast'); t.textContent = text; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), msLen);
}

const ICON = {
  play: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  pause: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor"/></svg>',
  share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9C97D6" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  more: '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F2C14E" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
};

// ---------- model (mirrors the Mac's Models.swift) ----------
const STATUS = {
  waiting: { he: 'ממתין', cls: 'p-wait' },
  interested: { he: 'מעוניין', cls: 'p-int' },
  recorded: { he: 'הוקלטה', cls: 'p-rec' },
  taken: { he: 'נלקחה', cls: 'p-taken' },
  passed: { he: 'ויתר', cls: 'p-pass' },
};
const STATUS_ORDER = ['waiting', 'interested', 'recorded', 'taken', 'passed'];
const canHold = (s) => s === 'waiting' || s === 'interested' || s === 'recorded';

function sortedHistory(send) {
  return (send.history || []).map((h, i) => [h, i]).sort((a, b) => (ms(a[0].date) - ms(b[0].date)) || (a[1] - b[1])).map((x) => x[0]);
}
function sendStatus(send) { const h = sortedHistory(send); return h.length ? h[h.length - 1].status : 'waiting'; }
function isActiveHold(send) {
  if (!send.isHold || !canHold(sendStatus(send))) return false;
  if (!send.holdUntil) return true;
  return startOfDay(send.holdUntil) >= today();
}
function needsFollowUp(send) {
  return sendStatus(send) === 'waiting' && !send.followUpDone && !!send.followUpDate && startOfDay(send.followUpDate) <= today();
}
function availability(d) {
  const taken = (d.sends || []).find((s) => sendStatus(s) === 'taken');
  if (taken) return { kind: 'taken', artist: taken.artist };
  const holds = (d.sends || []).filter(isActiveHold).sort((a, b) => ms(b.date) - ms(a.date));
  if (holds.length) return { kind: 'hold', artist: holds[0].artist, until: holds[0].holdUntil };
  return { kind: 'avail' };
}
const followUpCount = (d) => (d.sends || []).filter(needsFollowUp).length;
const displayTitle = (d) => (!d.title || !d.title.trim() || d.title === 'Untitled Draft') ? 'ללא שם' : d.title;
const changedAt = (d) => ms(d.updatedAt || d.createdAt);
function lastActivity(d) {
  let m = ms(d.createdAt);
  for (const v of d.versions || []) m = Math.max(m, ms(v.dateAdded));
  for (const s of d.sends || []) { m = Math.max(m, ms(s.date)); for (const h of s.history || []) m = Math.max(m, ms(h.date)); }
  return m;
}
const versionsSorted = (d) => [...(d.versions || [])].sort((a, b) => ms(b.dateAdded) - ms(a.dateAdded));
const latestVersion = (d) => versionsSorted(d)[0];
function businessDaysFrom(date, days, weekend) {
  const x = new Date(date); x.setHours(12, 0, 0, 0);
  const wk = new Set(weekend && weekend.length < 7 ? weekend : []);
  let left = Math.max(0, days);
  while (left > 0) { x.setDate(x.getDate() + 1); if (!wk.has(x.getDay() + 1)) left--; }
  return x.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
function knownArtists() {
  const seen = new Map();
  for (const d of lib.drafts) for (const n of [...(d.sends || []).map((s) => s.artist), ...(d.potentialArtists || [])]) {
    const k = String(n || '').trim(); if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), { name: k, last: 0 });
  }
  for (const d of lib.drafts) for (const s of d.sends || []) {
    const e = seen.get(String(s.artist || '').trim().toLowerCase()); if (e) e.last = Math.max(e.last, ms(s.date));
  }
  return [...seen.values()].sort((a, b) => b.last - a.last).map((e) => e.name);
}

// ---------- Dropbox ----------
let auth = (() => { try { return JSON.parse(ls.get('dg_auth') || 'null') || {}; } catch { return {}; } })();
class AuthError extends Error {}

function b64url(bytes) { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function startLogin(manual) {
  const a = new Uint8Array(48); crypto.getRandomValues(a);
  const verifier = b64url(a); ls.set('dg_verifier', verifier);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const p = new URLSearchParams({ client_id: CONFIG.appKey, response_type: 'code', code_challenge: b64url(new Uint8Array(digest)), code_challenge_method: 'S256', token_access_type: 'offline' });
  if (!manual) p.set('redirect_uri', REDIRECT);
  const url = 'https://www.dropbox.com/oauth2/authorize?' + p.toString();
  if (manual) { window.open(url, '_blank'); renderLogin(true); } else { location.href = url; }
}
function saveTokens(j) {
  auth.access = j.access_token; auth.exp = Date.now() + ((j.expires_in || 14400) - 120) * 1000;
  if (j.refresh_token) auth.refresh = j.refresh_token;
  ls.set('dg_auth', JSON.stringify(auth));
}
async function exchangeCode(code, manual) {
  const body = new URLSearchParams({ code: code.trim(), grant_type: 'authorization_code', client_id: CONFIG.appKey, code_verifier: ls.get('dg_verifier') || '' });
  if (!manual) body.set('redirect_uri', REDIRECT);
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body });
  if (!r.ok) throw new Error('login ' + r.status + ' ' + (await r.text().catch(() => '')));
  saveTokens(await r.json());
}
async function token() {
  if (auth.access && Date.now() < auth.exp) return auth.access;
  if (!auth.refresh) throw new AuthError('signed out');
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: auth.refresh, client_id: CONFIG.appKey }) });
  if (r.status === 400 || r.status === 401) { signOut(); throw new AuthError('expired'); }
  if (!r.ok) throw new Error('token ' + r.status);
  saveTokens(await r.json());
  return auth.access;
}
function signOut() { auth = {}; ls.del('dg_auth'); }
const headerArg = (o) => JSON.stringify(o).replace(/[\u007f-￿]/g, (c) => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
async function dbxError(r) {
  const e = new Error('dropbox ' + r.status); e.status = r.status;
  e.body = await r.text().catch(() => ''); return e;
}
async function rpc(endpoint, args) {
  const r = await fetch('https://api.dropboxapi.com/2/' + endpoint, { method: 'POST', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (r.status === 401) { signOut(); throw new AuthError('401'); }
  if (!r.ok) throw await dbxError(r);
  return r.json();
}
async function contentRequest(endpoint, arg, body) {
  const headers = { Authorization: 'Bearer ' + await token(), 'Dropbox-API-Arg': headerArg(arg) };
  if (body !== undefined) headers['Content-Type'] = 'application/octet-stream';
  const r = await fetch('https://content.dropboxapi.com/2/' + endpoint, { method: 'POST', headers, body });
  if (r.status === 401) { signOut(); throw new AuthError('401'); }
  if (!r.ok) throw await dbxError(r);
  return r;
}
async function downloadLibrary() {
  let meta;
  try { meta = await rpc('files/get_metadata', { path: CONFIG.libraryPath }); } catch (e) {
    if (e.status === 409) return null; // not there yet
    throw e;
  }
  const r = await contentRequest('files/download', { path: CONFIG.libraryPath });
  const res = r.headers.get('Dropbox-API-Result');
  const rev = res ? (JSON.parse(res).rev || meta.rev) : meta.rev;
  return { lib: JSON.parse(await r.text()), rev };
}
async function uploadLibrary(obj, rev) {
  const r = await contentRequest('files/upload', { path: CONFIG.libraryPath, mode: rev ? { '.tag': 'update', update: rev } : { '.tag': 'add' }, autorename: false, mute: true }, new Blob([JSON.stringify(obj, null, 2)], { type: 'application/octet-stream' }));
  return (await r.json()).rev;
}

// ---------- library state + sync ----------
let lib = null;            // whole library.json object
let rev = null;            // Dropbox revision we last saw
let dirty = false;         // local edits not uploaded yet
let syncing = false;
let lastSynced = 0;
let syncError = null;

function loadCache() {
  try { const c = JSON.parse(ls.get('dg_cache') || 'null'); if (c && c.lib) { lib = c.lib; rev = c.rev; dirty = !!c.dirty; lastSynced = c.at || 0; } } catch {}
}
function saveCache() { ls.set('dg_cache', JSON.stringify({ lib, rev, dirty, at: lastSynced })); }

function mergeTombstones(a = {}, b = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || ms(v) > ms(out[k])) out[k] = v;
  const cutoff = Date.now() - 90 * 86400000;
  for (const k of Object.keys(out)) if (ms(out[k]) < cutoff) delete out[k];
  return out;
}
function mergeLibraries(local, remote) {
  if (!local) return remote;
  const tomb = mergeTombstones(local.deleted, remote.deleted);
  const byID = new Map(local.drafts.map((d) => [d.id, d]));
  const remoteIDs = new Set(remote.drafts.map((d) => d.id));
  const drafts = [];
  for (const d of local.drafts) if (!remoteIDs.has(d.id)) drafts.push(d);   // only here
  for (const r of remote.drafts) {
    const l = byID.get(r.id);
    drafts.push(l && changedAt(l) > changedAt(r) ? l : r);
  }
  const kept = drafts.filter((d) => !(tomb[d.id] && ms(tomb[d.id]) >= changedAt(d)));
  return { ...remote, drafts: kept, deleted: tomb };
}

async function sync({ quiet = false } = {}) {
  if (syncing) { sync.again = true; return; }
  syncing = true; syncError = null; renderSyncLine();
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const remote = await downloadLibrary();
      if (!remote) { syncError = 'nolib'; break; }
      const merged = dirty ? mergeLibraries(lib, remote.lib) : mergeLibraries(null, remote.lib);
      if (!dirty) { lib = merged; rev = remote.rev; break; }
      try {
        rev = await uploadLibrary(merged, remote.rev);
        lib = merged; dirty = false; break;
      } catch (e) {
        if (e.status === 409 && attempt < 3) continue; // changed meanwhile: merge again
        throw e;
      }
    }
    lastSynced = Date.now();
    saveCache();
  } catch (e) {
    if (e instanceof AuthError) { render(); return; }
    syncError = navigator.onLine === false ? 'offline' : 'error';
    if (!quiet) toast(syncError === 'offline' ? 'אין חיבור. השינויים יישמרו כשתחזור לרשת.' : 'הסנכרון עם Dropbox נכשל. ננסה שוב בעוד רגע.');
    console.log('sync failed', e, e.body);
  } finally {
    syncing = false;
    render();
    if (sync.again) { sync.again = false; sync({ quiet: true }); }
  }
}
let saveTimer = null;
function touch(draft) {
  draft.updatedAt = nowISO();
  dirty = true; saveCache(); render();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => sync(), 700);
}

// ---------- audio ----------
const audio = $('audio');
const linkCache = new Map();
let current = null; // { draftId, versionId }

async function tempLink(path) {
  const c = linkCache.get(path);
  if (c && c.until > Date.now()) return c.url;
  const j = await rpc('files/get_temporary_link', { path });
  linkCache.set(path, { url: j.link, until: Date.now() + 3.5 * 3600 * 1000 });
  return j.link;
}
const dbxPath = (v) => (v && v.syncPath ? '/' + v.syncPath.replace(/^\/+/, '') : null);

async function playVersion(draftId, versionId) {
  const d = lib.drafts.find((x) => x.id === draftId);
  const v = d && (d.versions || []).find((x) => x.id === versionId);
  if (!v) return;
  if (current && current.draftId === draftId && current.versionId === versionId && audio.src) {
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    return;
  }
  const path = dbxPath(v);
  if (!path) { toast('הקובץ של הגרסה הזאת עוד לא נמצא ב-Dropbox. פתח את Demo God במק כדי להעתיק אותו.', 4000); return; }
  current = { draftId, versionId };
  $('pt').textContent = displayTitle(d) + ' · ' + (v.label || '');
  $('player').classList.remove('hidden');
  renderPlayer(); render();
  try {
    audio.src = await tempLink(path);
    await audio.play();
  } catch (e) {
    if (e instanceof AuthError) return render();
    if (e && e.name === 'NotAllowedError') return renderPlayer();
    toast('לא הצלחתי לנגן את הקובץ.');
  }
}
const isPlaying = (draftId, versionId) => current && current.draftId === draftId && (!versionId || current.versionId === versionId) && !audio.paused;
function renderPlayer() {
  $('pp').innerHTML = audio.paused ? ICON.play : ICON.pause;
  $('pp').style.color = '#14123A';
  const dur = audio.duration || 0;
  if (!seeking) $('seek').value = dur ? Math.round((audio.currentTime / dur) * 1000) : 0;
  $('ptime').textContent = mmss(audio.currentTime) + ' / ' + mmss(dur);
}
let seeking = false;
$('pp').addEventListener('click', () => { if (!audio.src) return; if (audio.paused) audio.play().catch(() => {}); else audio.pause(); });
$('seek').addEventListener('input', () => { seeking = true; });
$('seek').addEventListener('change', () => { seeking = false; if (audio.duration) audio.currentTime = ($('seek').value / 1000) * audio.duration; });
for (const ev of ['play', 'pause', 'ended']) audio.addEventListener(ev, () => { renderPlayer(); render(); });
for (const ev of ['timeupdate', 'loadedmetadata']) audio.addEventListener(ev, renderPlayer);

// ---------- share (the iPhone's own share menu) ----------
const fileCache = new Map(); // path -> File
const shareProgress = new Map(); // versionId -> percent
const MIME = { wav: 'audio/wav', mp3: 'audio/mpeg', aif: 'audio/aiff', aiff: 'audio/aiff', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg' };

async function fetchFile(v, path) {
  const meta = await rpc('files/get_metadata', { path });
  const r = await contentRequest('files/download', { path });
  const total = meta.size || 0;
  const reader = r.body && r.body.getReader ? r.body.getReader() : null;
  let blob;
  if (reader && total) {
    const parts = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length;
      shareProgress.set(v.id, Math.min(99, Math.round((got / total) * 100))); renderShareButton(v.id);
    }
    blob = new Blob(parts);
  } else {
    blob = await r.blob();
  }
  const name = meta.name || path.split('/').pop();
  const ext = (name.split('.').pop() || '').toLowerCase();
  return new File([blob], name, { type: MIME[ext] || 'application/octet-stream' });
}
async function shareVersion(draftId, versionId) {
  const d = lib.drafts.find((x) => x.id === draftId);
  const v = d && (d.versions || []).find((x) => x.id === versionId);
  const path = dbxPath(v);
  if (!path) { toast('הקובץ של הגרסה הזאת עוד לא נמצא ב-Dropbox. פתח את Demo God במק כדי להעתיק אותו.', 4000); return; }
  if (shareProgress.has(v.id)) return;
  let file = fileCache.get(path);
  if (!file) {
    shareProgress.set(v.id, 0); renderShareButton(v.id);
    try { file = await fetchFile(v, path); fileCache.set(path, file); } catch (e) {
      shareProgress.delete(v.id); renderShareButton(v.id);
      if (e instanceof AuthError) return render();
      toast('ההורדה מ-Dropbox נכשלה.'); return;
    }
    shareProgress.delete(v.id); renderShareButton(v.id);
  }
  if (!navigator.canShare || !navigator.canShare({ files: [file] })) { toast('שיתוף קבצים לא נתמך כאן.'); return; }
  try {
    await navigator.share({ files: [file] });
  } catch (e) {
    if (e && e.name === 'NotAllowedError') {
      // iOS wants a fresh tap after a long download: the file is ready now.
      readyToShare.add(v.id); renderShareButton(v.id);
      toast('הקובץ מוכן. לחץ שוב על שיתוף.');
    }
    // AbortError = the share menu was closed: nothing to do.
    return;
  }
  readyToShare.delete(v.id); renderShareButton(v.id);
}
const readyToShare = new Set();
function renderShareButton(versionId) {
  const b = document.querySelector('[data-share="' + versionId + '"]');
  if (!b) return;
  const p = shareProgress.get(versionId);
  b.classList.toggle('ready', readyToShare.has(versionId));
  b.style.color = readyToShare.has(versionId) ? '#14123A' : '#F2C14E';
  b.innerHTML = ICON.share + (p !== undefined ? '<span class="pct">' + p + '%</span>' : '');
}

// ---------- views ----------
let filter = 'all';
let query = '';

function pillFor(d) {
  const a = availability(d);
  if (a.kind === 'taken') return ['נלקחה', 'p-taken'];
  if (a.kind === 'hold') return ['שמורה', 'p-hold'];
  if (followUpCount(d) > 0) return ['למעקב', 'p-fu'];
  if ((d.sends || []).some((s) => canHold(sendStatus(s)))) return ['ממתין', 'p-wait'];
  return ['זמינה', 'p-avail'];
}
function summaryFor(d) {
  const a = availability(d);
  const sends = d.sends || [];
  if (a.kind === 'taken') return 'נלקחה ע״י ' + a.artist + (d.sentToProdBy ? ' · הועברה ל-PROD BY' : '');
  if (a.kind === 'hold') return 'שמורה ל-' + a.artist + (a.until ? ' עד ' + fmtDate(a.until) : '');
  if (!sends.length) return 'עוד לא נשלחה';
  const artists = new Set(sends.map((s) => String(s.artist || '').trim().toLowerCase()).filter(Boolean)).size;
  const last = sends.reduce((m, s) => Math.max(m, ms(s.date)), 0);
  const fu = followUpCount(d) ? ' · פולואפ היום' : '';
  return 'נשלחה ל-' + (artists === 1 ? 'אמן אחד' : artists + ' אמנים') + ' · ' + daysAgo(new Date(last).toISOString()) + fu;
}
function filtered() {
  const active = lib.drafts.filter((d) => !d.isArchived);
  let list;
  switch (filter) {
    case 'avail': list = active.filter((d) => availability(d).kind === 'avail'); break;
    case 'hold': list = active.filter((d) => availability(d).kind === 'hold'); break;
    case 'taken': list = active.filter((d) => availability(d).kind === 'taken'); break;
    case 'fu': list = active.filter((d) => followUpCount(d) > 0); break;
    case 'arch': list = lib.drafts.filter((d) => d.isArchived); break;
    default: list = active;
  }
  const q = query.trim().toLowerCase();
  if (q) list = list.filter((d) => [d.title, d.key, d.notes, d.lyrics, ...(d.genres || []), ...(d.writers || []), ...(d.sends || []).map((s) => s.artist)]
    .some((f) => String(f || '').toLowerCase().includes(q)));
  return list.sort((a, b) => lastActivity(b) - lastActivity(a));
}
function counts() {
  const active = lib.drafts.filter((d) => !d.isArchived);
  return {
    all: active.length,
    avail: active.filter((d) => availability(d).kind === 'avail').length,
    hold: active.filter((d) => availability(d).kind === 'hold').length,
    fu: active.filter((d) => followUpCount(d) > 0).length,
    taken: active.filter((d) => availability(d).kind === 'taken').length,
    arch: lib.drafts.filter((d) => d.isArchived).length,
  };
}

function renderList() {
  const c = counts();
  const chip = (id, label, extra = '') => (c[id] || id === 'all' || id === filter) ? '<button class="chip ' + extra + (filter === id ? ' on' : '') + '" data-filter="' + id + '">' + label + ' ' + c[id] + '</button>' : '';
  const rows = filtered().map((d) => {
    const [pl, pc] = pillFor(d);
    const meta = [d.bpm ? d.bpm : null, d.key || null].filter(Boolean).join(' · ');
    const lv = latestVersion(d);
    const on = isPlaying(d.id);
    return '<div class="row">' +
      (lv ? '<button class="play' + (on ? ' on' : '') + '" style="color:' + (on ? '#14123A' : '#F3F1FF') + '" data-play="' + esc(d.id) + '" data-v="' + esc(lv.id) + '" aria-label="נגן ' + esc(displayTitle(d)) + '">' + (on ? ICON.pause : ICON.play) + '</button>' : '<span class="play" style="opacity:.35"></span>') +
      '<button class="main" data-open="' + esc(d.id) + '">' +
      '<div class="line1"><span class="t">' + esc(displayTitle(d)) + '</span><span class="pill ' + pc + '">' + pl + '</span></div>' +
      '<div class="line2"><span>' + esc(summaryFor(d)) + '</span><bdi dir="ltr">' + esc(meta) + '</bdi></div>' +
      '</button></div>';
  }).join('');
  return '<div class="top"><div class="bar"><div class="brand"><img src="icons/icon-180.png" alt=""><h1 dir="ltr">Demo God</h1></div>' +
    '<button class="iconbtn" id="menuBtn" aria-label="תפריט">' + ICON.more + '</button></div>' +
    '<label class="search">' + ICON.search + '<input id="q" type="search" placeholder="חיפוש סקיצה, אמן, כותב…" value="' + esc(query) + '" autocomplete="off"></label>' +
    '<div class="chips">' + chip('all', 'כל הסקיצות') + chip('avail', 'זמינות') + chip('hold', 'שמורות') + chip('fu', 'למעקב', 'fu') + chip('taken', 'נלקחו') + chip('arch', 'בארכיון') + '</div></div>' +
    '<div class="list">' + (rows || '<div class="empty">' + (query ? 'לא נמצאו סקיצות.' : 'אין כאן סקיצות.') + '</div>') + '</div>' +
    '<div class="syncline" id="syncline"></div>';
}

function renderDemo(d) {
  const a = availability(d);
  const tags = [];
  if (a.kind === 'taken') tags.push('<span class="pill p-taken">נלקחה · ' + esc(a.artist) + '</span>');
  else if (a.kind === 'hold') tags.push('<span class="pill p-hold">שמורה · ' + esc(a.artist) + '</span>');
  if (d.bpm) tags.push('<span class="tag" dir="ltr">' + esc(d.bpm) + ' BPM</span>');
  if (d.key) tags.push('<span class="tag" dir="ltr">' + esc(d.key) + '</span>');
  for (const g of d.genres || []) tags.push('<span class="tag">' + esc(g) + '</span>');
  const versions = versionsSorted(d).map((v) => {
    const sentTo = (d.sends || []).filter((s) => s.versionID === v.id).map((s) => s.artist);
    const on = isPlaying(d.id, v.id);
    return '<div class="vrow"><button class="play' + (on ? ' on' : '') + '" style="color:' + (on ? '#14123A' : '#F3F1FF') + '" data-play="' + esc(d.id) + '" data-v="' + esc(v.id) + '" aria-label="נגן ' + esc(v.label) + '">' + (on ? ICON.pause : ICON.play) + '</button>' +
      '<div class="info"><div class="vl">' + esc(v.label || 'גרסה') + '</div><div class="vs">' + esc(fmtDate(v.dateAdded) + (sentTo.length ? ' · נשלחה ל-' + sentTo.join(', ') : '')) + '</div></div>' +
      '<button class="share" data-share="' + esc(v.id) + '" data-d="' + esc(d.id) + '" aria-label="שתף ' + esc(v.label) + '" style="color:#F2C14E">' + ICON.share + '</button></div>';
  }).join('');
  const sends = [...(d.sends || [])].sort((x, y) => ms(y.date) - ms(x.date)).map((s) => {
    const st = sendStatus(s);
    const bits = ['נשלחה ' + fmtDate(s.date)];
    const vl = (d.versions || []).find((v) => v.id === s.versionID);
    if (vl) bits.push(vl.label);
    if (isActiveHold(s)) bits.push('שמורה' + (s.holdUntil ? ' עד ' + fmtDate(s.holdUntil) : ''));
    if (needsFollowUp(s)) bits.push('פולואפ היום');
    else if (st === 'waiting' && s.followUpDate && !s.followUpDone) bits.push('פולואפ ' + fmtDate(s.followUpDate));
    const cls = needsFollowUp(s) ? 'p-fu' : STATUS[st].cls;
    return '<button class="srow" data-send="' + esc(s.id) + '"><div class="info"><div class="vl" dir="auto">' + esc(s.artist) + '</div><div class="vs">' + esc(bits.join(' · ')) + '</div></div><span class="pill ' + cls + '">' + STATUS[st].he + ' ▾</span></button>';
  }).join('');
  const extra = [];
  if ((d.writers || []).length) extra.push('<div class="sub">כותבים: ' + esc(d.writers.join(', ')) + '</div>');
  if ((d.potentialArtists || []).length) extra.push('<div class="sub">יכולה להתאים ל: ' + esc(d.potentialArtists.join(', ')) + '</div>');
  return '<div class="top" style="padding-bottom:0"><div class="bar"><button class="back" id="backBtn">' + ICON.back + 'סקיצות</button></div></div>' +
    '<div class="head"><h1>' + esc(displayTitle(d)) + '</h1><div class="tags">' + tags.join('') + '</div>' + extra.join('') + '</div>' +
    '<div class="sec"><h2>גרסאות</h2><span class="vs">' + (d.versions || []).length + '</span></div>' +
    '<div class="box">' + (versions || '<div class="empty">אין גרסאות.</div>') + '</div>' +
    '<div class="sec"><h2>שליחות</h2><button class="addbtn" id="newSend">+ שליחה חדשה</button></div>' +
    '<div class="sends">' + (sends || '<div class="empty" style="padding:20px">עוד לא נשלחה לאף אמן.</div>') + '</div>' +
    (d.lyrics ? '<div class="sec"></div><details class="box"><summary>מילים</summary><p>' + esc(d.lyrics) + '</p></details>' : '') +
    (d.notes ? '<div class="sec" style="padding-top:8px"></div><details class="box"><summary>הערות</summary><p>' + esc(d.notes) + '</p></details>' : '') +
    '<div class="syncline" id="syncline"></div>';
}

function renderLogin(manual) {
  $('app').innerHTML = '<div class="login"><img src="icons/icon-512.png" alt=""><h1 dir="ltr">Demo God</h1>' +
    '<p>הסקיצות שלך מהמק, באייפון. מתחברים פעם אחת ל-Dropbox.</p>' +
    '<button class="btn primary" id="loginBtn">התחבר ל-Dropbox</button>' +
    (manual ? '<p style="margin-top:8px">אשר ב-Dropbox, העתק את הקוד שמופיע שם והדבק כאן:</p><div class="field" style="width:100%;max-width:320px"><input id="codeIn" type="text" placeholder="הקוד מ-Dropbox" autocomplete="off" style="text-align:center"></div><button class="btn plain" id="codeBtn" style="margin-top:0">המשך</button>'
      : '<button class="link" id="manualBtn">ההתחברות לא חוזרת לאפליקציה? התחברות עם קוד</button>') +
    '</div>';
  $('loginBtn').onclick = () => startLogin(false);
  if ($('manualBtn')) $('manualBtn').onclick = () => startLogin(true);
  if ($('codeBtn')) $('codeBtn').onclick = async () => {
    try { await exchangeCode($('codeIn').value, true); history.replaceState(null, '', REDIRECT); boot(); } catch (e) { toast('הקוד לא התקבל. נסה שוב.'); console.log(e); }
  };
}

function renderSyncLine() {
  const el = $('syncline'); if (!el) return;
  if (syncing) { el.innerHTML = '<span style="display:inline-flex;gap:8px;align-items:center"><span class="spin"></span>מסנכרן…</span>'; return; }
  if (syncError === 'nolib') { el.textContent = 'עוד אין ספרייה ב-Dropbox. ב-Demo God במק: הגדרות › אייפון (Dropbox).'; return; }
  if (dirty) { el.textContent = 'יש שינויים שעוד לא נשמרו ב-Dropbox'; return; }
  el.textContent = lastSynced ? 'מסונכרן · ' + new Date(lastSynced).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
}

function route() { const m = location.hash.match(/^#d-([0-9A-Fa-f-]+)$/); return m ? m[1].toUpperCase() : null; }

function render() {
  if (!auth.refresh) { renderLogin(false); return; }
  if (!lib) {
    $('app').innerHTML = '<div class="login"><img src="icons/icon-512.png" alt=""><div class="spin"></div><p id="syncline"></p></div>';
    renderSyncLine();
    if (syncError === 'nolib') $('syncline').textContent = 'עוד אין ספרייה ב-Dropbox. ב-Demo God במק: הגדרות › אייפון (Dropbox).';
    return;
  }
  const scrollY = window.scrollY;
  const id = route();
  const d = id && lib.drafts.find((x) => x.id.toUpperCase() === id);
  const focusQ = document.activeElement && document.activeElement.id === 'q';
  $('app').innerHTML = d ? renderDemo(d) : renderList();
  renderSyncLine();
  if (d) for (const v of d.versions || []) renderShareButton(v.id);
  window.scrollTo(0, render.lastView === (d ? d.id : 'list') ? scrollY : 0);
  render.lastView = d ? d.id : 'list';
  if (focusQ && $('q')) { const q = $('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.filter) { filter = t.dataset.filter; render(); return; }
  if (t.dataset.open) { location.hash = 'd-' + t.dataset.open; return; }
  if (t.dataset.play) { playVersion(t.dataset.play, t.dataset.v); return; }
  if (t.dataset.share) { shareVersion(t.dataset.d, t.dataset.share); return; }
  if (t.dataset.send) { openSendSheet(route(), t.dataset.send); return; }
  if (t.id === 'backBtn') { if (history.length > 1 && render.cameFromList) history.back(); else location.hash = ''; return; }
  if (t.id === 'newSend') { openNewSend(route()); return; }
  if (t.id === 'menuBtn') { openMenu(); return; }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { query = e.target.value; render(); } });
window.addEventListener('hashchange', () => { render.cameFromList = !!route(); render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && auth.refresh) sync({ quiet: true }); });
window.addEventListener('online', () => { if (auth.refresh) sync({ quiet: true }); });
setInterval(() => { if (document.visibilityState === 'visible' && auth.refresh && !syncing) sync({ quiet: true }); }, 30000);

// ---------- sheets ----------
function openSheet(html, bind) {
  const host = $('sheetHost');
  host.innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div></div>';
  $('scrim').addEventListener('click', (e) => { if (e.target.id === 'scrim') closeSheet(); });
  bind(host);
}
function closeSheet() { $('sheetHost').innerHTML = ''; }

function openSendSheet(draftId, sendId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId);
  const s = d && (d.sends || []).find((x) => x.id === sendId);
  if (!s) return;
  const draw = () => {
    const st = sendStatus(s);
    const hist = sortedHistory(s).slice().reverse().map((h) => '<div><span>' + STATUS[h.status].he + (h.endedHold ? ' · השמירה הסתיימה' : '') + '</span><span>' + fmtDate(h.date) + '</span></div>').join('');
    openSheet(
      '<h3 dir="auto">' + esc(s.artist) + '</h3><p class="note">' + esc(displayTitle(d)) + ' · נשלחה ' + fmtDate(s.date) + '</p>' +
      '<div class="statuses">' + STATUS_ORDER.map((k) => '<button data-st="' + k + '" class="' + (k === st ? 'on' : '') + '">' + STATUS[k].he + '</button>').join('') + '</div>' +
      (st === 'waiting' ? '<label class="field"><span>פולואפ</span><input type="date" id="fuDate" value="' + (s.followUpDate ? toDateInput(s.followUpDate) : '') + '"></label>' +
        (s.followUpDate ? '<label class="field"><span>עשיתי פולואפ</span><input type="checkbox" id="fuDone"' + (s.followUpDone ? ' checked' : '') + '></label>' : '') : '') +
      (canHold(st) ? '<label class="field"><span>שמור את הסקיצה לאמן הזה</span><input type="checkbox" id="hold"' + (s.isHold ? ' checked' : '') + '></label>' +
        (s.isHold ? '<label class="field"><span>שמורה עד</span><input type="date" id="holdUntil" value="' + (s.holdUntil ? toDateInput(s.holdUntil) : '') + '"></label>' : '') : '') +
      '<textarea id="sNotes" placeholder="הערות">' + esc(s.notes || '') + '</textarea>' +
      (hist ? '<div class="hist">' + hist + '</div>' : '') +
      '<button class="btn plain" id="doneBtn">סגור</button><button class="btn danger" id="delSend">מחק שליחה</button>',
      (host) => {
        host.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => {
          const ns = b.dataset.st; if (ns === sendStatus(s)) return;
          const change = { id: newID(), date: nowISO(), status: ns, note: '', endedHold: false };
          if (!canHold(ns) && s.isHold) { s.isHold = false; delete s.holdUntil; change.endedHold = true; }
          s.history = [...(s.history || []), change];
          touch(d); draw();
        });
        const fuDate = host.querySelector('#fuDate');
        if (fuDate) fuDate.onchange = () => { if (fuDate.value) { s.followUpDate = fromDateInput(fuDate.value); s.followUpDone = false; } else { delete s.followUpDate; } touch(d); draw(); };
        const fuDone = host.querySelector('#fuDone');
        if (fuDone) fuDone.onchange = () => { s.followUpDone = fuDone.checked; touch(d); };
        const hold = host.querySelector('#hold');
        if (hold) hold.onchange = () => { s.isHold = hold.checked; if (!hold.checked) delete s.holdUntil; touch(d); draw(); };
        const hu = host.querySelector('#holdUntil');
        if (hu) hu.onchange = () => { if (hu.value) s.holdUntil = fromDateInput(hu.value); else delete s.holdUntil; touch(d); };
        const notes = host.querySelector('#sNotes');
        notes.onchange = () => { s.notes = notes.value; touch(d); };
        host.querySelector('#doneBtn').onclick = () => { if (notes.value !== (s.notes || '')) { s.notes = notes.value; touch(d); } closeSheet(); };
        const del = host.querySelector('#delSend');
        del.onclick = () => {
          if (del.dataset.armed) { d.sends = d.sends.filter((x) => x.id !== s.id); touch(d); closeSheet(); toast('השליחה נמחקה'); return; }
          del.dataset.armed = '1'; del.textContent = 'לחץ שוב כדי למחוק';
        };
      });
  };
  draw();
}

function openNewSend(draftId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId);
  if (!d) return;
  const versions = versionsSorted(d);
  const days = Math.max(1, lib.followUpBusinessDays || 2);
  const weekend = lib.weekendDays || [6, 7];
  const artists = knownArtists();
  openSheet(
    '<h3>שליחה חדשה</h3><p class="note">' + esc(displayTitle(d)) + '</p>' +
    '<label class="field"><span>אמן</span><input type="text" id="artist" autocomplete="off" placeholder="שם האמן"></label>' +
    '<div class="suggest" id="sugg"></div><div class="warn hidden" id="already"></div>' +
    (versions.length ? '<label class="field"><span>גרסה</span><select id="ver">' + versions.map((v, i) => '<option value="' + esc(v.id) + '"' + (i === 0 ? ' selected' : '') + '>' + esc(v.label || 'גרסה') + '</option>').join('') + '</select></label>' : '') +
    '<label class="field"><span>נשלחה ב</span><input type="date" id="sentOn" value="' + toDateInput() + '"></label>' +
    '<label class="field"><span>שמור את הסקיצה לאמן הזה</span><input type="checkbox" id="nHold" checked></label>' +
    '<label class="field"><span>תזכורת פולואפ</span><input type="checkbox" id="nFu" checked></label>' +
    '<label class="field" id="fuRow"><span>בתאריך</span><input type="date" id="nFuDate" value="' + toDateInput(businessDaysFrom(new Date(), days, weekend)) + '"></label>' +
    '<button class="btn primary" id="saveSend">שמור שליחה</button><button class="btn plain" id="cancelSend">ביטול</button>',
    (host) => {
      const input = host.querySelector('#artist');
      const sugg = host.querySelector('#sugg');
      const showSugg = () => {
        const q = input.value.trim().toLowerCase();
        const list = artists.filter((a) => !q || a.toLowerCase().includes(q)).filter((a) => a.toLowerCase() !== q).slice(0, 6);
        sugg.innerHTML = list.map((a) => '<button type="button" data-a="' + esc(a) + '">' + esc(a) + '</button>').join('');
        sugg.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { input.value = b.dataset.a; showSugg(); });
        const prev = (d.sends || []).filter((s) => sameName(s.artist, input.value)).sort((a, b) => ms(b.date) - ms(a.date))[0];
        const warn = host.querySelector('#already');
        if (prev) { warn.textContent = 'כבר נשלחה ל-' + prev.artist + ' ב-' + fmtDate(prev.date) + '.'; warn.classList.remove('hidden'); } else warn.classList.add('hidden');
      };
      input.oninput = showSugg; showSugg();
      const sentOn = host.querySelector('#sentOn');
      const fu = host.querySelector('#nFu');
      const fuDate = host.querySelector('#nFuDate');
      sentOn.onchange = () => { if (sentOn.value) fuDate.value = toDateInput(businessDaysFrom(fromDateInput(sentOn.value), days, weekend)); };
      fu.onchange = () => host.querySelector('#fuRow').classList.toggle('hidden', !fu.checked);
      host.querySelector('#cancelSend').onclick = closeSheet;
      host.querySelector('#saveSend').onclick = () => {
        const name = input.value.trim();
        if (!name) { input.focus(); toast('כתוב שם של אמן'); return; }
        const existing = artists.find((a) => sameName(a, name));
        const date = sentOn.value ? fromDateInput(sentOn.value) : nowISO();
        const send = {
          id: newID(), artist: existing || name, date,
          history: [{ id: newID(), date, status: 'waiting', note: '', endedHold: false }],
          isHold: host.querySelector('#nHold').checked, followUpDone: false, notes: '',
        };
        const ver = host.querySelector('#ver');
        if (ver) send.versionID = ver.value;
        if (fu.checked && fuDate.value) send.followUpDate = fromDateInput(fuDate.value);
        d.sends = [...(d.sends || []), send];
        touch(d); closeSheet(); toast('השליחה נרשמה');
      };
      setTimeout(() => input.focus(), 250);
    });
}

function openMenu() {
  openSheet(
    '<h3 dir="ltr" style="text-align:right">Demo God</h3><p class="note">' + (lastSynced ? 'סונכרן לאחרונה ב-' + new Date(lastSynced).toLocaleString('he-IL', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' }) : 'עוד לא סונכרן') + '</p>' +
    '<button class="btn primary" id="mSync">סנכרן עכשיו</button><button class="btn plain" id="mOut">התנתק מ-Dropbox</button>' +
    '<p class="note" style="text-align:center;margin-top:18px">by STUDIO MIRI · © 2026 Amir Aharon</p>',
    (host) => {
      host.querySelector('#mSync').onclick = () => { closeSheet(); sync(); };
      const out = host.querySelector('#mOut');
      out.onclick = () => {
        if (!out.dataset.armed) { out.dataset.armed = '1'; out.textContent = 'לחץ שוב כדי להתנתק'; return; }
        signOut(); ls.del('dg_cache'); lib = null; rev = null; dirty = false; closeSheet(); render();
      };
    });
}

// ---------- start ----------
async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.get('code')) {
    try { await exchangeCode(params.get('code'), false); } catch (e) { console.log(e); toast('ההתחברות ל-Dropbox נכשלה. נסה שוב.'); }
    history.replaceState(null, '', REDIRECT + location.hash);
  } else if (params.get('error')) {
    history.replaceState(null, '', REDIRECT);
  }
  loadCache();
  render();
  if (auth.refresh) sync({ quiet: !!lib });
}
boot();
}
