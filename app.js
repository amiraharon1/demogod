/* Demo God for iPhone — by STUDIO MIRI. Copyright © 2026 Amir Aharon.
 * Reads and writes the same library.json as Demo God for Mac, through Dropbox.
 * Merging rule (same as the Mac): every demo has updatedAt; the newer copy wins.
 * Unknown fields are kept as they are, so the Mac's data survives round trips. */
'use strict';
{
const APP_VERSION = 'Demo God 1.2.3';
const CONFIG = {
  appKey: 'bkn4oazyyjsfvdz',
  libraryPath: '/library.json',
  // iCloud link of the shared "Demo God" shortcut (share from WhatsApp straight to Dropbox).
  // Empty until Amir builds and shares it.
  shortcutURL: 'https://www.icloud.com/shortcuts/dda03f8991ac4f8ea878b8b3894a33de',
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
const newID = () => ((crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16);
})).toUpperCase());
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
  note: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F2C14E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-inline-end:6px"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  link: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  send: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F2C14E" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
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
// The login link is prepared ahead of time: iOS (above all from the home-screen icon)
// only follows a link straight from a tap, not after waiting for something.
let loginLink = null;
async function prepareLogin() {
  if (loginLink) return loginLink;
  // Keep the same verifier until a login succeeds: coming back from Dropbox reloads the app.
  let verifier = ls.get('dg_verifier');
  if (!verifier) {
    const a = new Uint8Array(48); crypto.getRandomValues(a);
    verifier = b64url(a); ls.set('dg_verifier', verifier);
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const p = new URLSearchParams({ client_id: CONFIG.appKey, response_type: 'code', code_challenge: b64url(new Uint8Array(digest)), code_challenge_method: 'S256', token_access_type: 'offline', redirect_uri: REDIRECT });
  loginLink = 'https://www.dropbox.com/oauth2/authorize?' + p.toString();
  return loginLink;
}
function saveTokens(j) {
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  auth.access = j.access_token; auth.exp = Date.now() + ((j.expires_in || 14400) - 120) * 1000;
  if (j.refresh_token) auth.refresh = j.refresh_token;
  ls.set('dg_auth', JSON.stringify(auth));
}
async function exchangeCode(code) {
  const body = new URLSearchParams({ code: code.trim(), grant_type: 'authorization_code', client_id: CONFIG.appKey, code_verifier: ls.get('dg_verifier') || '', redirect_uri: REDIRECT });
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body });
  if (!r.ok) throw new Error('login ' + r.status + ' ' + (await r.text().catch(() => '')));
  saveTokens(await r.json());
  ls.del('dg_verifier');
  loginLink = null;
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
let settingsDirty = false; // name / follow-up days / weekend changed here, not uploaded yet
let outOfSpace = false;
let space = null;          // { used, allocated, free, low }
let folderBytes = null;
let spaceCheckedAt = 0;
let inboxChecked = false;
const SETTINGS_KEYS = ['ownerName', 'followUpBusinessDays', 'weekendDays'];
const isSpaceError = (e) => !!(e && e.body && String(e.body).includes('insufficient_space'));
const SPACE_MSG = 'נגמר המקום ב-Dropbox. פנה מקום ונסה שוב';

function loadCache() {
  try { const c = JSON.parse(ls.get('dg_cache') || 'null'); if (c && c.lib) { lib = c.lib; rev = c.rev; dirty = !!c.dirty; settingsDirty = !!c.settingsDirty; lastSynced = c.at || 0; } } catch {}
}
function saveCache() { ls.set('dg_cache', JSON.stringify({ lib, rev, dirty, settingsDirty, at: lastSynced })); }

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
  const out = { ...remote, drafts: kept, deleted: tomb };
  if (settingsDirty) for (const k of SETTINGS_KEYS) { if (local[k] === undefined || local[k] === '') delete out[k]; else out[k] = local[k]; }
  return out;
}

// A sync brings fresh objects from Dropbox. Open windows and running uploads still hold
// the old ones, so the fresh data is copied into the objects we already have (same id):
// whatever is holding a draft, version or send keeps writing into the library.
function adoptInPlace(oldArr, newArr, nested) {
  const old = new Map((oldArr || []).map((o) => [o.id, o]));
  return (newArr || []).map((n) => {
    const o = old.get(n.id);
    if (!o || o === n) return n;
    if (nested) for (const k of nested) if (Array.isArray(n[k])) n[k] = adoptInPlace(o[k], n[k]);
    for (const k of Object.keys(o)) if (!(k in n)) delete o[k];
    return Object.assign(o, n);
  });
}
function keepIdentity(next) {
  if (lib && next && lib !== next && Array.isArray(next.drafts)) next.drafts = adoptInPlace(lib.drafts, next.drafts, ['versions', 'sends']);
  return next;
}

async function sync({ quiet = false } = {}) {
  if (syncing) { sync.again = true; return; }
  syncing = true; syncError = null; renderSyncLine();
  try {
    if (!inboxChecked) { await ensureFolder('/Inbox'); inboxChecked = true; }
    for (let attempt = 0; attempt < 4; attempt++) {
      let remote = await downloadLibrary();
      if (!remote) {
        // No library yet (no Mac): start one, in the same format the Mac writes.
        const fresh = lib || emptyLibrary();
        const gen = editGen;
        try { rev = await uploadLibrary(fresh, null); lib = fresh; if (editGen === gen) { dirty = false; settingsDirty = false; } else sync.again = true; break; } catch (e) {
          if (e.status === 409 && attempt < 3) continue; // made meanwhile: download it
          throw e;
        }
      }
      const merged = keepIdentity(dirty ? mergeLibraries(lib, remote.lib) : mergeLibraries(null, remote.lib));
      if (!dirty) { lib = merged; rev = remote.rev; break; }
      // Changes made while the upload runs (a version added, a field edited) aren't in
      // this upload: then stay dirty and send again.
      const gen = editGen;
      try {
        rev = await uploadLibrary(merged, remote.rev);
        if (editGen !== gen && settingsDirty && lib !== merged) for (const k of SETTINGS_KEYS) { if (lib[k] === undefined) delete merged[k]; else merged[k] = lib[k]; }
        lib = merged;
        if (editGen === gen) { dirty = false; settingsDirty = false; } else sync.again = true;
        break;
      } catch (e) {
        if (e.status === 409 && attempt < 3) continue; // changed meanwhile: merge again
        throw e;
      }
    }
    outOfSpace = false;
    lastSynced = Date.now();
    saveCache();
    if (Date.now() - spaceCheckedAt > 5 * 60000) refreshSpace();
    retryUploads();
  } catch (e) {
    if (e instanceof AuthError) { render(); return; }
    if (isSpaceError(e)) {
      outOfSpace = true; syncError = 'space';
      if (!quiet) toast(SPACE_MSG, 4000);
      refreshSpace();
    } else {
      syncError = navigator.onLine === false ? 'offline' : 'error';
      if (!quiet) toast(syncError === 'offline' ? 'אין חיבור. השינויים יישמרו כשתחזור לרשת.' : 'הסנכרון עם Dropbox נכשל. ננסה שוב בעוד רגע.');
    }
    console.log('sync failed', e, e.body);
  } finally {
    syncing = false;
    render();
    if (sync.again) { sync.again = false; sync({ quiet: true }); }
  }
}
let saveTimer = null;
let editGen = 0; // counts local changes, so a sync knows if something changed while it ran
function touch(draft) {
  editGen++;
  if (draft) draft.updatedAt = nowISO();
  dirty = true; saveCache(); render();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => sync(), 700);
}
function touchSettings() { settingsDirty = true; touch(null); }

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
    '<div style="display:flex;gap:6px"><button class="iconbtn" id="newDemo" aria-label="סקיצה חדשה">' + ICON.plus + '</button>' +
    '<button class="iconbtn" id="menuBtn" aria-label="הגדרות">' + ICON.more + '</button></div></div>' +
    '<label class="search">' + ICON.search + '<input id="q" type="search" placeholder="חיפוש סקיצה, אמן, כותב…" value="' + esc(query) + '" autocomplete="off"></label>' +
    '<div class="chips">' + chip('all', 'כל הסקיצות') + chip('avail', 'זמינות') + chip('hold', 'שמורות') + chip('fu', 'למעקב', 'fu') + chip('taken', 'נלקחו') + chip('arch', 'בארכיון') + '</div></div>' +
    '<div class="list">' + (rows || (query ? '<div class="empty">לא נמצאו סקיצות.</div>' : lib.drafts.length ? '<div class="empty">אין כאן סקיצות.</div>'
      : '<div class="empty">עוד אין סקיצות.<br><button class="btn primary" id="newDemo2" style="margin-top:14px">+ סקיצה חדשה</button></div>')) + '</div>' +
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
      '<div class="info" data-ver="' + esc(v.id) + '" role="button"><div class="vl">' + esc(v.label || 'גרסה') + '</div><div class="vs">' + esc(fmtDate(v.dateAdded) + (sentTo.length ? ' · נשלחה ל-' + sentTo.join(', ') : '')) + '</div></div>' +
      (v.syncPath ? '<button class="share" data-link="' + esc(v.id) + '" data-d="' + esc(d.id) + '" aria-label="העתק קישור Dropbox ל' + esc(v.label) + '" style="color:#F2C14E">' + ICON.link + '</button>' : '') +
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
  return '<div class="top" style="padding-bottom:0"><div class="bar"><button class="back" id="backBtn">' + ICON.back + 'סקיצות</button><button class="addbtn" id="editDemo">עריכה</button></div></div>' +
    '<div class="head"><h1>' + esc(displayTitle(d)) + '</h1><div class="tags">' + tags.join('') + '</div>' + extra.join('') +
    (a.kind === 'taken' ? '<div class="pbrow"><button class="addbtn" id="sendProdBy">שלח ל-PROD BY</button>' +
      (d.sentToProdBy ? '<span class="vs">הועברה ' + fmtDate(d.sentToProdBy) + '</span>' : '') + '</div>' : '') + '</div>' +
    '<div class="sec"><h2>גרסאות</h2><button class="addbtn" id="addVersion">+ גרסה</button></div>' +
    '<div class="box">' + (versions || '<div class="empty" id="noVersions">אין גרסאות.</div>') + '<div id="uploads"></div></div>' +
    '<div class="sec"><h2>שליחות</h2><button class="addbtn" id="newSend">+ שליחה חדשה</button></div>' +
    '<div class="sends">' + (sends || '<div class="empty" style="padding:20px">עוד לא נשלחה לאף אמן.</div>') + '</div>' +
    '<div class="sec"><h2>יכולה להתאים ל</h2><button class="addbtn" id="addSuit">+ הוספה</button></div>' +
    ((d.potentialArtists || []).length
      ? '<div class="suitlist">' + d.potentialArtists.map((a, i) => '<span class="suit"><button class="suitname" data-suit="' + i + '" dir="auto">' + ICON.send + esc(a) + '</button><button class="suitx" data-unsuit="' + i + '" aria-label="הסר ' + esc(a) + '">×</button></span>').join('') + '</div>' +
        '<p class="suitnote">לחיצה על שם פותחת שליחה חדשה עם האמן הזה.</p>'
      : '<div class="empty" style="padding:14px 20px">אמנים שהסקיצה יכולה להתאים להם, ועוד לא נשלחה אליהם.</div>') +
    (d.lyrics ? '<div class="sec"></div><details class="box"><summary>מילים</summary><p>' + esc(d.lyrics) + '</p></details>' : '') +
    (d.notes ? '<div class="sec" style="padding-top:8px"></div><details class="box"><summary>הערות</summary><p>' + esc(d.notes) + '</p></details>' : '') +
    '<div class="syncline" id="syncline"></div>';
}

function renderLogin() {
  // Dropbox opens in the same window and comes back to the app by itself.
  $('app').innerHTML = '<div class="login"><img src="icons/icon-512.png" alt=""><h1 dir="ltr">Demo God</h1>' +
    '<p>מעקב אחרי סקיצות ושליחות לאמנים. הכול נשמר ב-Dropbox שלך: מתחברים פעם אחת.</p>' +
    '<a class="btn primary" id="loginBtn" style="text-decoration:none" href="#">התחבר ל-Dropbox</a>' +
    '<p style="font-size:11px;color:var(--faint)">' + APP_VERSION + '</p>' +
    '</div>';
  prepareLogin().then((link) => { if ($('loginBtn')) $('loginBtn').href = link; });
  $('loginBtn').onclick = (e) => { if ($('loginBtn').getAttribute('href') === '#') { e.preventDefault(); toast('רגע, מכין את ההתחברות…'); } };
}

function renderSyncLine() {
  const el = $('syncline'); if (!el) return;
  if (syncing) { el.innerHTML = '<span style="display:inline-flex;gap:8px;align-items:center"><span class="spin"></span>מסנכרן…</span>'; return; }
  const lines = [];
  if (outOfSpace) lines.push('<div style="color:#FF8A80">' + SPACE_MSG + '</div>');
  else if (space && space.low) lines.push('<div style="color:#F2C14E">נשאר מעט מקום ב-Dropbox (<bdi dir="ltr">' + fmtBytes(space.free) + '</bdi>)</div>');
  if (dirty) lines.push('<div>יש שינויים שעוד לא נשמרו ב-Dropbox</div>');
  else if (lastSynced) lines.push('<div>מסונכרן · ' + new Date(lastSynced).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + '</div>');
  if (space) lines.push('<div>' + spaceLine() + '</div>');
  el.innerHTML = lines.join('');
}

function route() { const m = location.hash.match(/^#d-([0-9A-Fa-f-]+)$/); return m ? m[1].toUpperCase() : null; }

function render() {
  if (!auth.refresh) { renderLogin(); return; }
  if (!lib) {
    $('app').innerHTML = '<div class="login"><img src="icons/icon-512.png" alt=""><div class="spin"></div><p id="syncline"></p></div>';
    renderSyncLine();
    return;
  }
  const scrollY = window.scrollY;
  const id = route();
  const d = id && lib.drafts.find((x) => x.id.toUpperCase() === id);
  const focusQ = document.activeElement && document.activeElement.id === 'q';
  $('app').innerHTML = d ? renderDemo(d) : renderList();
  renderSyncLine();
  if (d) { for (const v of d.versions || []) renderShareButton(v.id); renderUploads(d.id); }
  window.scrollTo(0, render.lastView === (d ? d.id : 'list') ? scrollY : 0);
  render.lastView = d ? d.id : 'list';
  if (focusQ && $('q')) { const q = $('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  if (e.target.closest('#sheetHost')) return; // sheets bind their own buttons
  const ver = e.target.closest('[data-ver]');
  if (ver) { openVersionSheet(route(), ver.dataset.ver); return; }
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.retry) { const d = lib.drafts.find((x) => x.id.toUpperCase() === route()); const u = d && (uploads.get(d.id) || []).find((x) => x.id === t.dataset.retry); if (u) runUpload(d.id, u); return; }
  if (t.id === 'newDemo' || t.id === 'newDemo2') { openDemoEditor(null); return; }
  if (t.id === 'editDemo') { openDemoEditor(route()); return; }
  if (t.id === 'addVersion') { openAddVersion(route()); return; }
  if (t.id === 'addSuit') { openAddSuit(route()); return; }
  if (t.dataset.suit !== undefined || t.dataset.unsuit !== undefined) {
    const d = lib.drafts.find((x) => x.id.toUpperCase() === route()); if (!d) return;
    if (t.dataset.suit !== undefined) { openNewSend(route(), d.potentialArtists[+t.dataset.suit] || ''); return; }
    d.potentialArtists = d.potentialArtists.filter((_, i) => i !== +t.dataset.unsuit); touch(d); return;
  }
  if (t.dataset.filter) { filter = t.dataset.filter; render(); return; }
  if (t.dataset.open) { location.hash = 'd-' + t.dataset.open; return; }
  if (t.dataset.play) { playVersion(t.dataset.play, t.dataset.v); return; }
  if (t.dataset.link) { copyVersionLink(t.dataset.d, t.dataset.link); return; }
  if (t.dataset.share) { shareVersion(t.dataset.d, t.dataset.share); return; }
  if (t.id === 'sendProdBy') { openSendToProdBy(route()); return; }
  if (t.dataset.send) { openSendSheet(route(), t.dataset.send); return; }
  if (t.id === 'backBtn') { if (history.length > 1 && render.cameFromList) history.back(); else location.hash = ''; return; }
  if (t.id === 'newSend') { openNewSend(route()); return; }
  if (t.id === 'menuBtn') { openMenu(); return; }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { query = e.target.value; render(); } });
window.addEventListener('hashchange', () => { render.cameFromList = !!route(); render(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && auth.refresh) sync({ quiet: true }).then(() => checkShared());
});
window.addEventListener('online', () => { if (auth.refresh) sync({ quiet: true }); });
setInterval(() => { if (document.visibilityState === 'visible' && auth.refresh && !syncing) sync({ quiet: true }); }, 30000);

// ---------- sheets ----------
function openSheet(html, bind) {
  const host = $('sheetHost');
  host.innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sheettop"><div class="grab"></div>' +
    '<button type="button" class="sheetx" id="sheetX" aria-label="סגור">×</button></div>' + html + '</div></div>';
  $('scrim').addEventListener('click', (e) => { if (e.target.id === 'scrim') closeSheet(); });
  // Every sheet closes with ×, even when it's tall enough to cover the whole screen.
  $('sheetX').addEventListener('click', () => { const a = document.activeElement; if (a && a.blur) a.blur(); setTimeout(closeSheet, 0); });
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

function openNewSend(draftId, prefill = '') {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId);
  if (!d) return;
  const versions = versionsSorted(d);
  const days = Math.max(1, lib.followUpBusinessDays || 2);
  const weekend = lib.weekendDays || [6, 7];
  const artists = knownArtists();
  openSheet(
    '<h3>שליחה חדשה</h3><p class="note">' + esc(displayTitle(d)) + '</p>' +
    '<label class="field"><span>אמן</span><input type="text" id="artist" autocomplete="off" placeholder="שם האמן" value="' + esc(prefill) + '"></label>' +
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
        // Sent now, so no longer just a possibility (same as the Mac).
        if ((d.potentialArtists || []).some((a) => sameName(a, send.artist))) d.potentialArtists = d.potentialArtists.filter((a) => !sameName(a, send.artist));
        touch(d); closeSheet(); toast('השליחה נרשמה');
      };
      if (!prefill) setTimeout(() => input.focus(), 250);
    });
}

// ---- could suit ----
function openAddSuit(draftId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId); if (!d) return;
  const taken = (name) => (d.potentialArtists || []).some((a) => sameName(a, name)) || (d.sends || []).some((s) => sameName(s.artist, name));
  openSheet(
    '<h3>יכולה להתאים ל</h3><p class="note">' + esc(displayTitle(d)) + '</p>' +
    '<label class="field"><span>אמן</span><input type="text" id="suitIn" autocomplete="off" placeholder="שם האמן"></label>' +
    '<div class="suggest" id="suitSugg"></div><div class="warn hidden" id="suitWarn"></div>' +
    '<button class="btn primary" id="suitSave">הוסף</button>',
    (host) => {
      const input = host.querySelector('#suitIn');
      const sugg = host.querySelector('#suitSugg');
      const warn = host.querySelector('#suitWarn');
      const pool = knownArtists().filter((a) => !taken(a));
      const add = (name) => {
        name = name.trim();
        if (!name) { input.focus(); return; }
        if ((d.sends || []).some((s) => sameName(s.artist, name))) { warn.textContent = 'כבר נשלחה ל-' + name + '.'; warn.classList.remove('hidden'); return; }
        if (!taken(name)) {
          const existing = knownArtists().find((a) => sameName(a, name));
          d.potentialArtists = [...(d.potentialArtists || []), existing || name];
          touch(d);
        }
        closeSheet();
      };
      const show = () => {
        const q = input.value.trim().toLowerCase();
        const list = pool.filter((a) => !q || a.toLowerCase().includes(q)).slice(0, 8);
        sugg.innerHTML = list.map((a) => '<button type="button" data-a="' + esc(a) + '">' + esc(a) + '</button>').join('');
        sugg.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => add(b.dataset.a));
        warn.classList.add('hidden');
      };
      input.oninput = show; show();
      input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(input.value); } };
      host.querySelector('#suitSave').onclick = () => add(input.value);
      setTimeout(() => input.focus(), 250);
    });
}

// ---------- standalone (no Mac needed) ----------
function emptyLibrary() {
  return { drafts: [], followUpBusinessDays: 2, weekendDays: [6, 7], copyToLibrary: true, deleted: {} };
}
async function ensureFolder(path) {
  try { await rpc('files/create_folder_v2', { path, autorename: false }); } catch (e) {
    if (e.status !== 409) throw e; // 409: already there
  }
}
const fmtBytes = (n) => {
  n = Number(n) || 0;
  // Dropbox counts in 1024s (2 TB = 2,199,023,255,552 bytes), so do the same.
  const K = 1024, M = K * K, G = M * K, T = G * K;
  const one = (x) => { const r = Math.round(x * 10) / 10; return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)); };
  if (n >= T) return one(n / T) + ' TB';
  if (n >= G) return one(n / G) + ' GB';
  if (n >= M) return Math.round(n / M) + ' MB';
  return Math.max(1, Math.round(n / K)) + ' KB';
};
function spaceLine() {
  if (!space) return '';
  return '<bdi dir="ltr">Demo God: ' + fmtBytes(folderBytes || 0) + '</bdi> · <bdi>נשאר ב-Dropbox:</bdi> <bdi dir="ltr">' + fmtBytes(space.free) + '</bdi> מתוך <bdi dir="ltr">' + fmtBytes(space.allocated) + '</bdi>';
}
async function refreshSpace() {
  spaceCheckedAt = Date.now();
  try {
    const u = await rpc('users/get_space_usage', null);
    const a = u.allocation || {};
    let allocated = 0, used = u.used || 0;
    if (a['.tag'] === 'individual') allocated = a.allocated || 0;
    else if (a['.tag'] === 'team') { allocated = a.user_within_team_space_allocated || a.allocated || 0; if (!a.user_within_team_space_allocated && a.used) used = a.used; }
    const free = Math.max(0, allocated - used);
    space = { used, allocated, free, low: allocated > 0 && free / allocated < 0.05 };
    if (free > 0 && outOfSpace && syncError !== 'space') outOfSpace = false;
    let total = 0;
    let page = await rpc('files/list_folder', { path: '', recursive: true, limit: 2000 });
    for (;;) {
      for (const m of page.entries) if (m['.tag'] === 'file') total += m.size || 0;
      if (!page.has_more) break;
      page = await rpc('files/list_folder/continue', { cursor: page.cursor });
    }
    folderBytes = total;
  } catch (e) { console.log('space', e, e.body); }
  renderSyncLine();
  if ($('setSpace')) $('setSpace').innerHTML = spaceLine() || '—';
}

// Upload with progress (fetch can't report it). Big files go in pieces.
function xhrPost(url, headers, body, onProgress, on401 = signOut) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    if (onProgress) x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded); };
    x.onload = () => {
      if (x.status === 401) { on401(); reject(new AuthError('401')); return; }
      if (x.status >= 200 && x.status < 300) { resolve(x.responseText); return; }
      const e = new Error('dropbox ' + x.status); e.status = x.status; e.body = x.responseText; reject(e);
    };
    x.onerror = () => reject(new Error('network'));
    x.send(body);
  });
}
const CHUNK = 8 * 1024 * 1024;
async function uploadAudio(file, path, onPct, app = null) {
  // app: another Dropbox app (PROD BY) — { token, on401 }. Default: Demo God's own.
  const getToken = app ? app.token : token;
  const on401 = app ? app.on401 : signOut;
  const tell = (done) => onPct && onPct(Math.min(100, Math.round(done / Math.max(1, file.size) * 100)));
  const commit = { path, mode: 'add', autorename: true, mute: true };
  const h = async (arg) => ({ Authorization: 'Bearer ' + await getToken(), 'Dropbox-API-Arg': headerArg(arg), 'Content-Type': 'application/octet-stream' });
  if (file.size <= 140 * 1024 * 1024) {
    return JSON.parse(await xhrPost('https://content.dropboxapi.com/2/files/upload', await h(commit), file, tell, on401));
  }
  const start = JSON.parse(await xhrPost('https://content.dropboxapi.com/2/files/upload_session/start', await h({ close: false }), file.slice(0, CHUNK), tell, on401));
  let offset = CHUNK;
  while (file.size - offset > CHUNK) {
    const at = offset;
    await xhrPost('https://content.dropboxapi.com/2/files/upload_session/append_v2', await h({ cursor: { session_id: start.session_id, offset: at }, close: false }), file.slice(at, at + CHUNK), (n) => tell(at + n), on401);
    offset += CHUNK;
  }
  const at = offset;
  return JSON.parse(await xhrPost('https://content.dropboxapi.com/2/files/upload_session/finish', await h({ cursor: { session_id: start.session_id, offset: at }, commit }), file.slice(at), (n) => tell(at + n), on401));
}
const safeName = (t) => String(t || '').replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') || 'ללא שם';
const extOf = (name) => { const m = String(name).match(/\.([A-Za-z0-9]{1,5})$/); return m ? m[1].toLowerCase() : 'wav'; };
const audioFolderFor = (d) => '/Audio/' + safeName(displayTitle(d));
const relPath = (p) => String(p || '').replace(/^\/+/, '');
// opus: WhatsApp voice notes. mp4/3gp/amr/webm: other recorders.
const AUDIO_EXT = /\.(wav|mp3|aif|aiff|m4a|flac|ogg|opus|aac|caf|mp4|3gp|amr|webm)$/i;

// Uploads in progress / waiting for space: draftId -> [{ id, label, pct, file, error }]
const uploads = new Map();
function renderUploads(draftId) {
  const host = $('uploads'); if (!host) return;
  const list = uploads.get(draftId) || [];
  if ($('noVersions')) $('noVersions').classList.toggle('hidden', list.length > 0);
  host.innerHTML = list.map((u) => '<div class="vrow"><span class="play" style="opacity:.35"></span><div class="info"><div class="vl">' + esc(u.label) + '</div>' +
    (u.error === 'space' ? '<div class="vs" style="color:#FF8A80">' + SPACE_MSG + '</div>' :
      u.error ? '<div class="vs" style="color:#FF8A80">ההעלאה לא הצליחה</div>' :
      '<div class="vs">מעלה ל-Dropbox… <bdi dir="ltr">' + u.pct + '%</bdi></div><div class="bar-track"><div class="bar-fill" style="width:' + u.pct + '%"></div></div>') +
    '</div>' + (u.error ? '<button class="addbtn" data-retry="' + esc(u.id) + '">נסה שוב</button>' : '') + '</div>').join('');
}
function dropUpload(draftId, u) {
  const list = (uploads.get(draftId) || []).filter((x) => x !== u);
  if (list.length) uploads.set(draftId, list); else uploads.delete(draftId);
}
async function runUpload(draftId, u) {
  const d = lib.drafts.find((x) => x.id === draftId); if (!d) { dropUpload(draftId, u); return; }
  u.error = null; u.pct = 0; renderUploads(draftId);
  try {
    const meta = await uploadAudio(u.file, audioFolderFor(d) + '/' + safeName(u.label) + '.' + extOf(u.file.name), (p) => { u.pct = p; renderUploads(draftId); });
    addVersionToDraft(d, u.label, meta.path_display);
    fileCache.set(relPath(meta.path_display), u.file);
    dropUpload(draftId, u);
    toast('הגרסה נשמרה ב-Dropbox');
  } catch (e) {
    if (e instanceof AuthError) { render(); return; }
    u.error = isSpaceError(e) ? 'space' : 'error';
    if (u.error === 'space') { outOfSpace = true; toast(SPACE_MSG, 4000); refreshSpace(); }
    else toast('ההעלאה לא הצליחה. נסה שוב.');
    console.log('upload', e, e.body);
  }
  render();
}
function retryUploads() {
  for (const [draftId, list] of uploads) for (const u of list) if (u.error) runUpload(draftId, u);
}
// Finds the draft as it is in the library now. Every sync replaces lib's objects, so a
// draft held from before an await (upload, move, send) may no longer be the one in lib.
const currentDraft = (dOrId) => { const id = typeof dOrId === 'string' ? dOrId : dOrId && dOrId.id; return lib && lib.drafts.find((x) => x.id === id) || null; };
function addVersionToDraft(dOrId, label, pathDisplay) {
  const d = currentDraft(dOrId);
  if (!d) return null;
  const v = { id: newID(), label, dateAdded: nowISO(), notes: '', syncPath: relPath(pathDisplay) };
  d.versions = [...(d.versions || []), v];
  touch(d);
  return v;
}
function nextVersionLabel(d) {
  const n = (d.versions || []).length + 1;
  return 'v' + n;
}

// ---- tag editor (genres / writers) ----
function tagEditor(host, values, suggestions, placeholder) {
  const state = [...values];
  const draw = () => {
    host.innerHTML = '<div class="tags tagedit">' + state.map((t, i) => '<span class="tag">' + esc(t) + ' <button type="button" data-x="' + i + '" aria-label="הסר">×</button></span>').join('') + '</div>' +
      '<input type="text" class="taginput" placeholder="' + esc(placeholder) + '" autocomplete="off"><div class="suggest"></div>';
    const input = host.querySelector('input');
    const sugg = host.querySelector('.suggest');
    const add = (v) => { v = v.trim(); if (v && !state.some((x) => sameName(x, v))) state.push(suggestions.find((x) => sameName(x, v)) || v); draw(); host.querySelector('input').focus(); };
    host.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { state.splice(+b.dataset.x, 1); draw(); });
    const show = () => {
      const q = input.value.trim().toLowerCase();
      const list = q ? suggestions.filter((x) => x.toLowerCase().includes(q) && !state.some((y) => sameName(x, y))).slice(0, 6) : [];
      sugg.innerHTML = list.map((x) => '<button type="button" data-a="' + esc(x) + '">' + esc(x) + '</button>').join('');
      sugg.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => add(b.dataset.a));
    };
    input.oninput = () => { if (/[,،\n]/.test(input.value)) { input.value.split(/[,،\n]/).forEach((p) => p.trim() && add(p)); return; } show(); };
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(input.value); } };
    input.onblur = () => setTimeout(() => { if (input.isConnected && input.value.trim()) add(input.value); }, 150);
  };
  draw();
  return { values: () => { const i = host.querySelector('input'); if (i && i.value.trim()) { const v = i.value.trim(); if (!state.some((x) => sameName(x, v))) state.push(v); } return [...state]; } };
}
function knownWriters() {
  const all = new Map();
  if (lib.ownerName) all.set(lib.ownerName.trim().toLowerCase(), lib.ownerName.trim());
  for (const d of lib.drafts) for (const w of d.writers || []) if (w && !all.has(w.trim().toLowerCase())) all.set(w.trim().toLowerCase(), w.trim());
  return [...all.values()].sort((a, b) => a.localeCompare(b, 'he'));
}
function knownGenres() {
  const all = new Map();
  for (const d of lib.drafts) for (const g of d.genres || []) if (g && !all.has(g.toLowerCase())) all.set(g.toLowerCase(), g);
  return [...all.values()].sort((a, b) => a.localeCompare(b, 'he'));
}
const KEY_NOTES = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];
const ALL_KEYS = KEY_NOTES.flatMap((n) => [n + ' major', n + ' minor']);

// ---- new / edit demo ----
// opts.shared: a file the person shared into Demo God (Dropbox metadata from /Inbox).
function sharedTitle(name) {
  let t = String(name || '').replace(/\.[A-Za-z0-9]{1,5}$/, '');
  // WhatsApp and recorder names say nothing about the song.
  if (/^(whatsapp|ptt|aud|audio|voice|recording|הקלטה|new recording)\b/i.test(t) || /^[\d\s._:-]+$/.test(t)) return '';
  t = t.replace(/\b\d{4}-\d{2}-\d{2}\b.*$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t;
}
function openDemoEditor(draftId, opts = {}) {
  const d = draftId ? lib.drafts.find((x) => x.id.toUpperCase() === draftId) : null;
  const shared = !d ? opts.shared || null : null;
  const owner = (lib.ownerName || '').trim();
  const writers = d ? (d.writers || []) : (owner ? [owner] : []);
  const keyOpts = ['<option value="">—</option>'].concat(ALL_KEYS.map((k) => '<option value="' + esc(k) + '"' + (d && d.key === k ? ' selected' : '') + '>' + esc(k) + '</option>'));
  if (d && d.key && !ALL_KEYS.includes(d.key)) keyOpts.push('<option selected value="' + esc(d.key) + '">' + esc(d.key) + '</option>');
  const fileRow = d ? '' : shared
    ? '<div class="filebox"><div class="fname" dir="auto">' + ICON.note + esc(shared.name) + '</div><div class="vs">קובץ ששיתפת · <bdi dir="ltr">' + fmtBytes(shared.size) + '</bdi> · ייכנס כ-v1</div>' +
      '<div class="filebtns"><button type="button" class="linkbtn" id="eToExisting">או: הוסף כגרסה לסקיצה קיימת</button><button type="button" class="linkbtn danger" id="eDelFile">מחק את הקובץ</button></div></div>'
    : '<div class="filebox" id="eFileBox"><button type="button" class="linkbtn" id="ePickFile">+ הוסף קובץ</button><div class="vs">אפשר גם אחר כך, עם ״+ גרסה״.</div></div>' +
      '<input type="file" id="eFile" accept="audio/*,.wav,.mp3,.aif,.aiff,.m4a,.flac,.opus" class="hidden">';
  openSheet(
    '<h3>' + (d ? 'עריכת סקיצה' : 'סקיצה חדשה') + '</h3>' + fileRow +
    '<label class="field"><span>שם</span><input type="text" id="eTitle" autocomplete="off" value="' + esc(d ? d.title : shared ? sharedTitle(shared.name) : '') + '" placeholder="שם הסקיצה"></label>' +
    '<label class="field"><span>BPM</span><input type="number" inputmode="numeric" id="eBpm" dir="ltr" min="40" max="250" value="' + esc(d && d.bpm ? d.bpm : '') + '"></label>' +
    '<label class="field"><span>סולם</span><select id="eKey" dir="ltr">' + keyOpts.join('') + '</select></label>' +
    '<div class="field col"><span>ז׳אנרים</span><div id="eGenres"></div></div>' +
    '<div class="field col"><span>כותבים</span><div id="eWriters"></div></div>' +
    '<textarea id="eLyrics" placeholder="מילים" dir="auto">' + esc(d ? d.lyrics : '') + '</textarea>' +
    '<textarea id="eNotes" placeholder="הערות" dir="auto">' + esc(d ? d.notes : '') + '</textarea>' +
    '<button class="btn primary" id="eSave">' + (d ? 'שמור' : 'צור סקיצה') + '</button>' +
    (d ? '<button class="btn plain" id="eArch">' + (d.isArchived ? 'הוצא מהארכיון' : 'העבר לארכיון') + '</button><button class="btn danger" id="eDel">מחק סקיצה</button>' : '<button class="btn plain" id="eCancel">ביטול</button>'),
    (host) => {
      const genres = tagEditor(host.querySelector('#eGenres'), d ? (d.genres || []) : [], knownGenres(), 'הוסף ז׳אנר');
      const wr = tagEditor(host.querySelector('#eWriters'), writers, knownWriters(), 'הוסף כותב');
      if (host.querySelector('#eCancel')) host.querySelector('#eCancel').onclick = closeSheet;
      // A file picked here becomes v1 once the demo exists.
      let picked = null;
      const pickBtn = host.querySelector('#ePickFile');
      const fileIn = host.querySelector('#eFile');
      if (pickBtn) {
        pickBtn.onclick = () => fileIn.click();
        fileIn.onchange = () => {
          picked = (fileIn.files && fileIn.files[0]) || null;
          if (!picked) return;
          host.querySelector('#eFileBox').innerHTML = '<div class="fname" dir="auto">' + ICON.note + esc(picked.name) + '</div><div class="vs"><bdi dir="ltr">' + fmtBytes(picked.size) + '</bdi> · ייכנס כ-v1</div>' +
            '<div class="filebtns"><button type="button" class="linkbtn danger" id="eUnpick">הסר</button></div>';
          const t = host.querySelector('#eTitle');
          if (!t.value.trim()) t.value = sharedTitle(picked.name);
          host.querySelector('#eUnpick').onclick = () => { picked = null; fileIn.value = ''; host.querySelector('#eFileBox').innerHTML = '<button type="button" class="linkbtn" id="ePickFile2">+ הוסף קובץ</button>'; host.querySelector('#ePickFile2').onclick = () => fileIn.click(); };
        };
      }
      if (shared) {
        host.querySelector('#eToExisting').onclick = () => openSharedToExisting(shared);
        const delF = host.querySelector('#eDelFile');
        delF.onclick = async () => {
          if (!delF.dataset.armed) { delF.dataset.armed = '1'; delF.textContent = 'לחץ שוב כדי למחוק את הקובץ'; return; }
          delF.disabled = true;
          try { await rpc('files/delete_v2', { path: shared.path_lower }); } catch (e) { if (e.status !== 409) { toast('המחיקה לא הצליחה.'); delF.disabled = false; return; } }
          closeSheet(); toast('הקובץ נמחק'); setTimeout(checkShared, 400);
        };
      }
      host.querySelector('#eSave').onclick = async () => {
        const title = host.querySelector('#eTitle').value.trim();
        if (!title) { host.querySelector('#eTitle').focus(); toast('כתוב שם לסקיצה'); return; }
        const bpm = parseInt(host.querySelector('#eBpm').value, 10);
        const fields = {
          title, key: host.querySelector('#eKey').value, genres: genres.values(), writers: wr.values(),
          lyrics: host.querySelector('#eLyrics').value, notes: host.querySelector('#eNotes').value,
        };
        if (d) {
          Object.assign(d, fields);
          if (bpm > 0) d.bpm = bpm; else delete d.bpm;
          touch(d); closeSheet(); toast('נשמר');
          return;
        }
        const nd = { id: newID(), ...fields, versions: [], sends: [], potentialArtists: [], createdAt: nowISO(), isArchived: false };
        if (bpm > 0) nd.bpm = bpm;
        lib.drafts.push(nd);
        touch(nd); closeSheet();
        location.hash = 'd-' + nd.id;
        if (shared) {
          if (await moveSharedInto(nd, shared, 'v1')) setTimeout(checkShared, 600);
        } else if (picked) {
          const u = { id: newID(), label: 'v1', pct: 0, file: picked, error: null };
          uploads.set(nd.id, [u]);
          render(); runUpload(nd.id, u);
        }
      };
      const arch = host.querySelector('#eArch');
      if (arch) arch.onclick = () => { d.isArchived = !d.isArchived; touch(d); closeSheet(); toast(d.isArchived ? 'הועברה לארכיון' : 'הוצאה מהארכיון'); };
      const del = host.querySelector('#eDel');
      if (del) del.onclick = async () => {
        if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = 'לחץ שוב: הסקיצה וכל קבצי האודיו שלה יימחקו'; return; }
        del.disabled = true;
        for (const v of d.versions || []) if (v.syncPath) await deleteFile(v.syncPath);
        lib.drafts = lib.drafts.filter((x) => x.id !== d.id);
        lib.deleted = { ...(lib.deleted || {}), [d.id]: nowISO() };
        closeSheet(); location.hash = ''; touch(null); toast('הסקיצה נמחקה');
      };
      if (!d && !shared) setTimeout(() => host.querySelector('#eTitle').focus(), 250);
    });
}

// ---- files shared into Demo God (the shortcut puts them in /Inbox) ----
const skippedShared = new Set(); // shown once per visit; closing the window leaves the file for next time
let checkingShared = false;
async function checkShared() {
  if (checkingShared || !lib || !auth.refresh || $('sheetHost').innerHTML) return;
  checkingShared = true;
  try {
    let page = await rpc('files/list_folder', { path: '/Inbox', limit: 200 });
    let entries = page.entries;
    while (page.has_more) { page = await rpc('files/list_folder/continue', { cursor: page.cursor }); entries = entries.concat(page.entries); }
    const next = entries.filter((m) => m['.tag'] === 'file' && AUDIO_EXT.test(m.name) && !skippedShared.has(m.path_lower))
      .sort((a, b) => ms(a.server_modified) - ms(b.server_modified))[0];
    if (next && !$('sheetHost').innerHTML) {
      skippedShared.add(next.path_lower);
      openDemoEditor(null, { shared: next });
    }
  } catch (e) { if (e.status !== 409) console.log('shared', e, e.body); }
  checkingShared = false;
}
async function moveSharedInto(d, m, label) {
  try {
    await ensureFolder(audioFolderFor(d));
    const res = await rpc('files/move_v2', { from_path: m.path_lower, to_path: audioFolderFor(d) + '/' + safeName(label) + '.' + extOf(m.name), autorename: true });
    addVersionToDraft(d, label, res.metadata.path_display);
    toast('הגרסה נשמרה');
    return true;
  } catch (e) {
    if (e instanceof AuthError) { render(); return false; }
    toast(isSpaceError(e) ? SPACE_MSG : 'העברת הקובץ לא הצליחה. נסה שוב מ״+ גרסה״.', 4000);
    console.log(e, e.body);
    return false;
  }
}
function openSharedToExisting(m) {
  const list = lib.drafts.filter((d) => !d.isArchived).sort((a, b) => changedAt(b) - changedAt(a));
  const draw = (q) => list.filter((d) => !q || displayTitle(d).toLowerCase().includes(q.toLowerCase())).slice(0, 40)
    .map((d) => '<button class="srow" data-to="' + esc(d.id) + '"><div class="info"><div class="vl" dir="auto">' + esc(displayTitle(d)) + '</div><div class="vs">' + (d.versions || []).length + ' גרסאות · תיכנס כ-' + esc(nextVersionLabel(d)) + '</div></div></button>').join('');
  openSheet(
    '<h3>הוסף כגרסה</h3><p class="note" dir="auto">' + esc(m.name) + '</p>' +
    '<label class="field"><span>חיפוש</span><input type="text" id="toQ" autocomplete="off" placeholder="שם הסקיצה"></label>' +
    '<div class="box" id="toList">' + (draw('') || '<div class="empty">אין סקיצות.</div>') + '</div>' +
    '<button class="btn plain" id="toBack">חזרה לסקיצה חדשה</button>',
    (host) => {
      const bind = () => host.querySelectorAll('[data-to]').forEach((b) => b.onclick = async () => {
        const d = lib.drafts.find((x) => x.id === b.dataset.to); if (!d) return;
        b.disabled = true; b.style.opacity = '.5';
        closeSheet(); location.hash = 'd-' + d.id;
        if (await moveSharedInto(d, m, nextVersionLabel(d))) setTimeout(checkShared, 600);
      });
      host.querySelector('#toQ').oninput = (e) => { host.querySelector('#toList').innerHTML = draw(e.target.value.trim()) || '<div class="empty">לא נמצאו סקיצות.</div>'; bind(); };
      host.querySelector('#toBack').onclick = () => openDemoEditor(null, { shared: m });
      bind();
    });
}

// ---- Dropbox link to a version (send a link instead of the file) ----
const shareLinkCache = new Map();
async function dropboxLink(path) {
  if (shareLinkCache.has(path)) return shareLinkCache.get(path);
  let url = null;
  try {
    url = (await rpc('sharing/create_shared_link_with_settings', { path })).url;
  } catch (e) {
    if (!(e.status === 409 && String(e.body).includes('shared_link_already_exists'))) throw e;
    try { url = JSON.parse(e.body).error.shared_link_already_exists.metadata.url; } catch {}
    if (!url) {
      const r = await rpc('sharing/list_shared_links', { path, direct_only: true });
      url = r.links && r.links[0] && r.links[0].url;
    }
  }
  if (!url) throw new Error('no link');
  shareLinkCache.set(path, url);
  return url;
}
async function copyVersionLink(draftId, versionId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === String(draftId).toUpperCase());
  const v = d && (d.versions || []).find((x) => x.id === versionId);
  if (!v || !v.syncPath) return;
  const path = '/' + relPath(v.syncPath);
  const done = () => toast('הקישור הועתק. אפשר להדביק בוואטסאפ.');
  const failed = (e) => {
    if (e instanceof AuthError) { render(); return; }
    toast(e && e.status === 409 && String(e.body).includes('not_found') ? 'הגרסה עוד לא הגיעה ל-Dropbox. נסה שוב בעוד רגע.' : 'לא הצלחתי ליצור קישור.');
    console.log('link', e, e && e.body);
  };
  if (shareLinkCache.has(path)) {
    try { await navigator.clipboard.writeText(shareLinkCache.get(path)); done(); } catch { showLinkSheet(v, shareLinkCache.get(path)); }
    return;
  }
  const pending = dropboxLink(path);
  // iOS only lets the page copy during the tap: hand the clipboard a promise.
  if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': pending.then((u) => new Blob([u], { type: 'text/plain' })) })]);
      done(); return;
    } catch (e) {
      let url = null;
      try { url = await pending; } catch (err) { failed(err); return; }
      showLinkSheet(v, url); return;
    }
  }
  try { const url = await pending; try { await navigator.clipboard.writeText(url); done(); } catch { showLinkSheet(v, url); } } catch (e) { failed(e); }
}
function showLinkSheet(v, url) {
  openSheet('<h3>קישור ל-' + esc(v.label) + '</h3><p class="note" dir="ltr" style="word-break:break-all;text-align:left">' + esc(url) + '</p><button class="btn primary" id="lkCopy">העתק קישור</button>', (host) => {
    host.querySelector('#lkCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); closeSheet(); } catch { toast('לא הצלחתי להעתיק.'); } };
  });
}

// ---- PROD BY: a second, one-time connection, to send sold demos there ----
const PB_KEY = 'myf5a8dyvwchhz7';
class PbAuthError extends Error {}
let pbAuth = (() => { try { return JSON.parse(ls.get('dg_prodby') || 'null') || {}; } catch { return {}; } })();
let pbLoginLink = null;
async function prepareProdByLogin() {
  if (pbLoginLink) return pbLoginLink;
  let verifier = ls.get('dg_pb_verifier');
  if (!verifier) { const a = new Uint8Array(48); crypto.getRandomValues(a); verifier = b64url(a); ls.set('dg_pb_verifier', verifier); }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const p = new URLSearchParams({ client_id: PB_KEY, response_type: 'code', code_challenge: b64url(new Uint8Array(digest)), code_challenge_method: 'S256', token_access_type: 'offline', redirect_uri: REDIRECT, state: 'prodby' });
  pbLoginLink = 'https://www.dropbox.com/oauth2/authorize?' + p.toString();
  return pbLoginLink;
}
function pbSave(j) {
  pbAuth.access = j.access_token; pbAuth.exp = Date.now() + ((j.expires_in || 14400) - 120) * 1000;
  if (j.refresh_token) pbAuth.refresh = j.refresh_token;
  ls.set('dg_prodby', JSON.stringify(pbAuth));
}
async function exchangeProdByCode(code) {
  const body = new URLSearchParams({ code: code.trim(), grant_type: 'authorization_code', client_id: PB_KEY, code_verifier: ls.get('dg_pb_verifier') || '', redirect_uri: REDIRECT });
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body });
  if (!r.ok) throw new Error('prodby login ' + r.status + ' ' + (await r.text().catch(() => '')));
  pbSave(await r.json());
  ls.del('dg_pb_verifier'); pbLoginLink = null;
  try { const a = await pbRpc('users/get_current_account', null); pbAuth.email = a.email; ls.set('dg_prodby', JSON.stringify(pbAuth)); } catch {}
}
async function pbToken() {
  if (pbAuth.access && Date.now() < pbAuth.exp) return pbAuth.access;
  if (!pbAuth.refresh) throw new PbAuthError('not connected');
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: pbAuth.refresh, client_id: PB_KEY }) });
  if (r.status === 400 || r.status === 401) { pbSignOut(); throw new PbAuthError('expired'); }
  if (!r.ok) throw new Error('prodby token ' + r.status);
  pbSave(await r.json());
  return pbAuth.access;
}
function pbSignOut() { pbAuth = {}; ls.del('dg_prodby'); }
async function pbRpc(endpoint, args) {
  const r = await fetch('https://api.dropboxapi.com/2/' + endpoint, { method: 'POST', headers: { Authorization: 'Bearer ' + await pbToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (r.status === 401) { pbSignOut(); throw new PbAuthError('401'); }
  if (!r.ok) throw await dbxError(r);
  return r.json();
}
const PB_APP = { token: pbToken, on401: () => pbSignOut() };

function takenSendOf(d) {
  return (d.sends || []).filter((s) => sendStatus(s) === 'taken').sort((a, b) => ms(b.date) - ms(a.date))[0] || null;
}
const isoNoMs = (v) => new Date(v).toISOString().replace(/\.\d{3}Z$/, 'Z');

function openSendToProdBy(draftId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId);
  if (!d || !takenSendOf(d)) return;
  if (!pbAuth.refresh) {
    openSheet('<h3>שליחה ל-PROD BY</h3><p class="note">כדי לשלוח סקיצות שנלקחו ל-PROD BY צריך להתחבר פעם אחת. אחרי ההתחברות חוזרים לכאן ולוחצים שוב ״שלח ל-PROD BY״.</p>' +
      '<a class="btn primary" id="pbConnect" href="#">חבר ל-PROD BY</a>', (host) => {
      const a = host.querySelector('#pbConnect');
      prepareProdByLogin().then((link) => { a.href = link; });
      a.onclick = (e) => { if (a.getAttribute('href') === '#') { e.preventDefault(); toast('רגע, מכין את ההתחברות…'); } };
    });
    return;
  }
  if (d.sentToProdBy) {
    openSheet('<h3>כבר נשלחה ל-PROD BY</h3><p class="note">הסקיצה נשלחה ב-' + fmtDate(d.sentToProdBy) + '. PROD BY מזהה שליחה כפולה, אבל אפשר לשלוח שוב.</p>' +
      '<button class="btn primary" id="pbAgain">שלח שוב</button><button class="btn plain" id="pbNo">ביטול</button>', (host) => {
      host.querySelector('#pbAgain').onclick = () => sendToProdBy(d);
      host.querySelector('#pbNo').onclick = closeSheet;
    });
    return;
  }
  sendToProdBy(d);
}

async function sendToProdBy(d) {
  const taken = takenSendOf(d);
  openSheet('<h3>שולח ל-PROD BY</h3><p class="note" dir="auto">' + esc(displayTitle(d)) + '</p>' +
    '<div class="bar-track" style="height:6px"><div class="bar-fill" id="pbBar" style="width:0%"></div></div><p class="note" id="pbStep" style="margin-top:10px">מכין…</p>', () => {});
  const step = (text, frac) => { if ($('pbStep')) $('pbStep').textContent = text; if ($('pbBar') && frac !== undefined) $('pbBar').style.width = Math.round(frac * 100) + '%'; };
  const handoffId = newID();
  const base = '/Handoff/Inbox/' + handoffId;
  const versions = [...(d.versions || [])].sort((a, b) => ms(a.dateAdded) - ms(b.dateAdded));
  const latest = versions[versions.length - 1];
  const used = new Set();
  const uniqueName = (name) => {
    const m = name.match(/^(.*?)(\.[^.]+)?$/); let cand = name; let n = 2;
    while (used.has(cand.toLowerCase())) { cand = m[1] + ' ' + n + (m[2] || ''); n++; }
    used.add(cand.toLowerCase()); return cand;
  };
  const withFile = versions.filter((v) => v.syncPath);
  const outVersions = [];
  try {
    let i = 0;
    for (const v of versions) {
      let file = null;
      if (v.syncPath) {
        const name = uniqueName(relPath(v.syncPath).split('/').pop());
        step('מוריד את ' + v.label + '…', i / Math.max(1, withFile.length));
        const blob = await (await contentRequest('files/download', { path: '/' + relPath(v.syncPath) })).blob();
        await uploadAudio(blob, base + '/audio/' + name, (pct) => step('מעלה את ' + v.label + '… ' + pct + '%', (i + pct / 100) / Math.max(1, withFile.length)), PB_APP);
        file = 'audio/' + name;
        i++;
      }
      outVersions.push({ label: v.label, dateAdded: isoNoMs(v.dateAdded), file, isLatest: v === latest, sentToArtist: v.id === taken.versionID });
    }
    const hist = sortedHistory(taken);
    const takenStep = [...hist].reverse().find((h) => h.status === 'taken');
    const pkg = {
      format: 'demogod-handoff', formatVersion: 1, handoffId, createdAt: nowISO(),
      source: { app: 'Demo God', appVersion: APP_VERSION.replace(/^Demo God /, ''), demoId: d.id, device: 'iPhone' },
      title: displayTitle(d), artist: taken.artist, takenDate: takenStep ? toDateInput(takenStep.date) : null,
      writers: d.writers || [], bpm: d.bpm || null, key: d.key || null, genres: d.genres || [],
      lyrics: d.lyrics || null, notes: d.notes || null, versions: outVersions,
      sendHistory: hist.map((h) => ({ date: toDateInput(h.date), status: h.status, note: h.note || '' })),
    };
    if ((lib.ownerName || '').trim()) pkg.producer = lib.ownerName.trim();
    step('מסיים…', 0.99);
    await uploadAudio(new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }), base + '/song.json', null, PB_APP);
    const cur = currentDraft(d);
    if (cur) { cur.sentToProdBy = nowISO(); touch(cur); }
    closeSheet(); toast('נשלחה ל-PROD BY');
  } catch (e) {
    console.log('prodby', e, e && e.body);
    if (e instanceof AuthError && !pbAuth.refresh) { closeSheet(); toast('החיבור ל-PROD BY פג. התחבר שוב בהגדרות.', 4000); return; }
    if (e instanceof AuthError) { closeSheet(); render(); return; }
    if (e instanceof PbAuthError) { closeSheet(); toast('החיבור ל-PROD BY פג. התחבר שוב בהגדרות.', 4000); return; }
    // Leave nothing half-sent behind (without song.json PROD BY ignores it anyway).
    pbRpc('files/delete_v2', { path: base }).catch(() => {});
    closeSheet();
    toast(isSpaceError(e) ? SPACE_MSG : 'השליחה ל-PROD BY לא הצליחה. נסה שוב.', 4000);
  }
}

async function deleteFile(syncPath) {
  try { await rpc('files/delete_v2', { path: '/' + relPath(syncPath) }); } catch (e) {
    if (e.status !== 409) console.log('delete', e, e.body); // 409: already gone
  }
}

// ---- add version ----
function openAddVersion(draftId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId); if (!d) return;
  openSheet(
    '<h3>גרסה חדשה</h3><p class="note">' + esc(displayTitle(d)) + '</p>' +
    '<label class="field"><span>שם הגרסה</span><input type="text" id="vLabel" autocomplete="off" value="' + esc(nextVersionLabel(d)) + '"></label>' +
    '<button class="btn primary" id="vFiles">מהקבצים</button>' +
    '<button class="btn plain" id="vInbox">מקבצים ששיתפת</button>' +
    '<p class="note">״מקבצים ששיתפת״: קבצים ששלחת מוואטסאפ (או מכל אפליקציה) עם שתף › Demo God.</p>' +
    '<input type="file" id="vFile" accept="audio/*,.wav,.mp3,.aif,.aiff,.m4a,.flac" class="hidden">',
    (host) => {
      const label = () => host.querySelector('#vLabel').value.trim() || nextVersionLabel(d);
      const fileIn = host.querySelector('#vFile');
      host.querySelector('#vFiles').onclick = () => fileIn.click();
      fileIn.onchange = () => {
        const f = fileIn.files && fileIn.files[0]; if (!f) return;
        const u = { id: newID(), label: label(), pct: 0, file: f, error: null };
        uploads.set(d.id, [...(uploads.get(d.id) || []), u]);
        closeSheet(); render(); runUpload(d.id, u);
      };
      host.querySelector('#vInbox').onclick = () => openInbox(d, label());
    });
}
async function openInbox(d, label) {
  openSheet('<h3>קבצים ששיתפת</h3><div style="display:flex;justify-content:center;padding:20px"><span class="spin"></span></div>', () => {});
  let files = [];
  try {
    await ensureFolder('/Inbox');
    let page = await rpc('files/list_folder', { path: '/Inbox', limit: 500 });
    files = page.entries;
    while (page.has_more) { page = await rpc('files/list_folder/continue', { cursor: page.cursor }); files = files.concat(page.entries); }
  } catch (e) { closeSheet(); toast('לא הצלחתי לפתוח את הקבצים ששיתפת.'); console.log(e, e.body); return; }
  files = files.filter((m) => m['.tag'] === 'file' && AUDIO_EXT.test(m.name)).sort((a, b) => ms(b.server_modified) - ms(a.server_modified));
  openSheet(
    '<h3>קבצים ששיתפת</h3><p class="note">בחר קובץ שיהפוך ל״' + esc(label) + '״ של ' + esc(displayTitle(d)) + '.</p>' +
    (files.length ? '<div class="box">' + files.map((m, i) => '<button class="srow" data-in="' + i + '"><div class="info"><div class="vl" dir="auto">' + esc(m.name) + '</div><div class="vs">' + fmtDate(m.server_modified) + ' · <bdi dir="ltr">' + fmtBytes(m.size) + '</bdi></div></div></button>').join('') + '</div>'
      : '<div class="empty" style="padding:20px">אין קבצים ששיתפת. בוואטסאפ: לחיצה ארוכה על ההקלטה › שתף › Demo God.</div>') +
    '<button class="btn plain" id="inClose">סגור</button>',
    (host) => {
      host.querySelector('#inClose').onclick = closeSheet;
      host.querySelectorAll('[data-in]').forEach((b) => b.onclick = async () => {
        const m = files[+b.dataset.in];
        b.disabled = true; b.style.opacity = '.5';
        try {
          await ensureFolder(audioFolderFor(d));
          const res = await rpc('files/move_v2', { from_path: m.path_lower, to_path: audioFolderFor(d) + '/' + safeName(label) + '.' + extOf(m.name), autorename: true });
          addVersionToDraft(d, label, res.metadata.path_display);
          closeSheet(); toast('הגרסה נוספה');
        } catch (e) {
          if (isSpaceError(e)) toast(SPACE_MSG, 4000); else toast('ההעברה לא הצליחה. נסה שוב.');
          console.log(e, e.body); b.disabled = false; b.style.opacity = '';
        }
      });
    });
}

// ---- edit version (name in the app only, or delete) ----
function openVersionSheet(draftId, versionId) {
  const d = lib.drafts.find((x) => x.id.toUpperCase() === draftId);
  const v = d && (d.versions || []).find((x) => x.id === versionId);
  if (!v) return;
  const sentTo = (d.sends || []).filter((s) => s.versionID === v.id).map((s) => s.artist);
  openSheet(
    '<h3>עריכת גרסה</h3><p class="note">' + esc(displayTitle(d)) + ' · נוספה ' + fmtDate(v.dateAdded) + '</p>' +
    '<label class="field"><span>שם הגרסה</span><input type="text" id="vlName" autocomplete="off" value="' + esc(v.label) + '"></label>' +
    '<p class="note">משנה את השם רק באפליקציה. הקובץ ב-Dropbox נשאר עם השם שלו.</p>' +
    '<textarea id="vlNotes" placeholder="הערות לגרסה" dir="auto">' + esc(v.notes || '') + '</textarea>' +
    '<button class="btn primary" id="vlSave">שמור</button><button class="btn danger" id="vlDel">מחק גרסה</button>',
    (host) => {
      host.querySelector('#vlSave').onclick = () => {
        const name = host.querySelector('#vlName').value.trim();
        if (!name) { host.querySelector('#vlName').focus(); return; }
        v.label = name; v.notes = host.querySelector('#vlNotes').value;
        touch(d); closeSheet();
      };
      const del = host.querySelector('#vlDel');
      del.onclick = async () => {
        if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = sentTo.length ? 'נשלחה ל-' + sentTo.join(', ') + '. לחץ שוב כדי למחוק' : 'לחץ שוב: גם הקובץ יימחק מ-Dropbox'; return; }
        del.disabled = true;
        if (v.syncPath) await deleteFile(v.syncPath);
        const cur = currentDraft(d);
        if (cur) {
          cur.versions = (cur.versions || []).filter((x) => x.id !== v.id);
          for (const s of cur.sends || []) if (s.versionID === v.id) delete s.versionID;
          touch(cur);
        }
        closeSheet(); toast('הגרסה נמחקה');
      };
    });
}

// The shortcut's iCloud page must open in Safari: opened from the home-screen app,
// Shortcuts says it "failed to verify this shortcut".
function openShortcutInSafari() {
  const url = CONFIG.shortcutURL;
  let left = false;
  const onHide = () => { if (document.visibilityState === 'hidden') left = true; };
  document.addEventListener('visibilitychange', onHide);
  location.href = 'x-safari-' + url;
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide);
    if (left) return;
    // Safari didn't open: let them do it by hand.
    openSheet('<h3>התקנת קיצור הדרך</h3>' +
      '<p class="note" style="text-align:right;line-height:1.7">1. לחץ ״העתק קישור״ והדבק אותו בשורת הכתובת של Safari.<br>2. ב-Shortcuts לחץ Add Shortcut.<br>3. כשמופיעה השאלה על הקוד, חזור לכאן, לחץ ״העתק קוד״ והדבק אותו שם.</p>' +
      '<p class="note" dir="ltr" style="word-break:break-all;text-align:left">' + esc(url) + '</p>' +
      '<button class="btn primary" id="scLink">העתק קישור</button><button class="btn plain" id="scCode">העתק קוד</button>', (host) => {
      host.querySelector('#scLink').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק. הדבק ב-Safari.'); } catch { toast('לא הצלחתי להעתיק.'); } };
      host.querySelector('#scCode').onclick = async () => { try { await navigator.clipboard.writeText(auth.refresh || ''); toast('הקוד הועתק'); } catch { toast('לא הצלחתי להעתיק.'); } };
    });
  }, 2500);
}

// ---- settings ----
const WEEKDAYS = [[1, 'א׳'], [2, 'ב׳'], [3, 'ג׳'], [4, 'ד׳'], [5, 'ה׳'], [6, 'ו׳'], [7, 'ש׳']];
let accountEmail = null;
function openMenu() {
  const weekend = lib ? (lib.weekendDays || [6, 7]) : [6, 7];
  openSheet(
    '<h3>הגדרות</h3>' +
    '<div class="field col"><span>השם שלי</span><input type="text" id="sName" autocomplete="off" value="' + esc(lib ? lib.ownerName || '' : '') + '" placeholder="השם שלך ככותב"></div>' +
    '<p class="note">נוסף אוטומטית ככותב ראשון בכל סקיצה חדשה. אותו שם גם במק.</p>' +
    '<label class="field"><span>פולואפ אחרי (ימי עסקים)</span><input type="number" inputmode="numeric" id="sDays" dir="ltr" min="1" max="30" value="' + esc(lib ? lib.followUpBusinessDays || 2 : 2) + '"></label>' +
    '<div class="field col"><span>ימי סוף שבוע</span><div class="statuses" id="sWeekend">' + WEEKDAYS.map(([n, l]) => '<button type="button" data-wd="' + n + '" class="' + (weekend.includes(n) ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>' +
    '<h4 class="subhead">Dropbox</h4>' +
    '<div class="field col"><span>חשבון</span><span class="vs" id="sAcct" dir="ltr">' + esc(accountEmail || '…') + '</span></div>' +
    '<div class="field col"><span>מקום</span><span class="vs" id="setSpace">' + (spaceLine() || '…') + '</span></div>' +
    (outOfSpace ? '<div class="warn">' + SPACE_MSG + '</div>' : space && space.low ? '<div class="warn">נשאר מעט מקום ב-Dropbox (<bdi dir="ltr">' + fmtBytes(space.free) + '</bdi>)</div>' : '') +
    '<p class="note">' + (lastSynced ? 'סונכרן לאחרונה ב-' + new Date(lastSynced).toLocaleString('he-IL', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' }) : 'עוד לא סונכרן') + '</p>' +
    '<button class="btn primary" id="mSync">סנכרן עכשיו</button>' +
    '<h4 class="subhead">PROD BY</h4>' +
    (pbAuth.refresh
      ? '<div class="field col"><span>מחובר ל-PROD BY</span><span class="vs" dir="ltr">' + esc(pbAuth.email || '') + '</span></div>' +
        '<p class="note">״שלח ל-PROD BY״ בסקיצה שנלקחה מעלה אותה לתיקייה של PROD BY ב-Dropbox, ו-PROD BY קולט אותה במק או באייפון.</p>' +
        '<button class="btn plain" id="mPbOut">התנתק מ-PROD BY</button>'
      : '<p class="note">חיבור חד-פעמי כדי לשלוח סקיצות שנלקחו ל-PROD BY.</p>' +
        '<a class="btn plain" id="mPbIn" href="#">חבר ל-PROD BY</a>') +
    '<h4 class="subhead">שיתוף מוואטסאפ</h4>' +
    '<p class="note" style="text-align:right;line-height:1.7"><b>דרך 1:</b> בוואטסאפ, לחיצה ארוכה על ההקלטה › שתף › ״שמור בקבצים״. אחר כך כאן: ״+ גרסה״ › ״מהקבצים״.<br>' +
    '<b>דרך 2 (מהירה):</b> קיצור דרך ששולח את הקובץ ישר ל-Demo God. מתקינים פעם אחת: הכפתור מעתיק קוד אישי ופותח את קיצור הדרך, ובהתקנה מדביקים את הקוד. אחר כך: שתף › Demo God, ופותחים את Demo God: חלון של סקיצה חדשה כבר פתוח עם הקובץ.</p>' +
    '<button class="btn plain" id="mShortcut">התקן את קיצור הדרך</button>' +
    '<p class="note">הקוד האישי נותן גישה רק לתיקייה של Demo God ב-Dropbox שלך. אל תשלח אותו לאחרים.</p>' +
    '<button class="btn plain" id="mOut">התנתק מ-Dropbox</button>' +
    '<p class="note" style="text-align:center;margin-top:18px">' + APP_VERSION + ' · by STUDIO MIRI · © 2026 Amir Aharon</p>',
    (host) => {
      const name = host.querySelector('#sName');
      name.onchange = () => { if (!lib) return; const v = name.value.trim(); if (v) lib.ownerName = v; else delete lib.ownerName; touchSettings(); };
      const days = host.querySelector('#sDays');
      days.onchange = () => { if (!lib) return; const n = parseInt(days.value, 10); if (n >= 1 && n <= 30) { lib.followUpBusinessDays = n; touchSettings(); } };
      host.querySelectorAll('[data-wd]').forEach((b) => b.onclick = () => {
        if (!lib) return;
        const n = +b.dataset.wd; const set = new Set(lib.weekendDays || [6, 7]);
        if (set.has(n)) set.delete(n); else set.add(n);
        if (set.size >= 7) return;
        lib.weekendDays = [...set].sort(); b.classList.toggle('on', set.has(n)); touchSettings();
      });
      host.querySelector('#mSync').onclick = () => { closeSheet(); sync(); refreshSpace(); };
      host.querySelector('#mShortcut').onclick = async () => {
        try { await navigator.clipboard.writeText(auth.refresh || ''); toast('הקוד הועתק. הדבק אותו בהתקנת קיצור הדרך.', 3500); } catch { toast('לא הצלחתי להעתיק את הקוד.'); return; }
        if (CONFIG.shortcutURL) setTimeout(() => openShortcutInSafari(), 900);
      };
      const pbIn = host.querySelector('#mPbIn');
      if (pbIn) {
        prepareProdByLogin().then((link) => { pbIn.href = link; });
        pbIn.onclick = (e) => { if (pbIn.getAttribute('href') === '#') { e.preventDefault(); toast('רגע, מכין את ההתחברות…'); } };
      }
      const pbOut = host.querySelector('#mPbOut');
      if (pbOut) pbOut.onclick = () => { pbSignOut(); closeSheet(); toast('התנתקת מ-PROD BY'); };
      const out = host.querySelector('#mOut');
      out.onclick = () => {
        if (!out.dataset.armed) { out.dataset.armed = '1'; out.textContent = 'לחץ שוב כדי להתנתק'; return; }
        signOut(); ls.del('dg_cache'); lib = null; rev = null; dirty = false; settingsDirty = false; space = null; folderBytes = null; accountEmail = null; inboxChecked = false; closeSheet(); render();
      };
      if (!accountEmail) rpc('users/get_current_account', null).then((a) => { accountEmail = a.email; if ($('sAcct')) $('sAcct').textContent = accountEmail; }).catch(() => {});
      if (Date.now() - spaceCheckedAt > 60000) refreshSpace();
    });
}

// ---------- start ----------
async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.get('code') && params.get('state') === 'prodby') {
    try { await exchangeProdByCode(params.get('code')); toast('מחובר ל-PROD BY'); } catch (e) { console.log(e); toast('ההתחברות ל-PROD BY נכשלה. נסה שוב.'); }
    history.replaceState(null, '', REDIRECT + location.hash);
  } else if (params.get('code')) {
    try { await exchangeCode(params.get('code')); } catch (e) { console.log(e); toast('ההתחברות ל-Dropbox נכשלה. נסה שוב.'); }
    history.replaceState(null, '', REDIRECT + location.hash);
  } else if (params.get('error')) {
    history.replaceState(null, '', REDIRECT);
  }
  loadCache();
  render();
  if (auth.refresh) sync({ quiet: !!lib }).then(() => checkShared());
}
boot();
}
