#!/usr/bin/env node
// The dashboard, served on this computer only.
//
//   node scripts/dashboard-server.mjs [--port 8787] [--home <dir>]
//
// It shows every run, takes the person's Approve or Deny, and has one button that stops
// everything. An answer goes into the run's inbox (runs/<runId>/inbox-decisions.json). It is
// checked against the evidence again before it is applied: by the campaign while that runs,
// and by this page once it has ended.
//
// It listens on 127.0.0.1. An answer or a stop needs a request from this same page, the
// token of this session, and for an answer the hash of exactly what was reviewed. No MCP
// tool reaches any of this.
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createStore } from '../src/store.mjs';
import { createEngine } from '../src/engine.mjs';
import { buildConsoleSnapshot } from '../src/console.mjs';
import { renderDashboard, renderRunSelector } from '../src/dashboard.mjs';
import { isSafeId, sha256 } from '../src/util.mjs';
import { isReviewDecisionBinding, reviewDecisionBinding } from '../src/review-decisions.mjs';
import { resolveStateHome } from '../src/state-home.mjs';

function flag(name, dflt) {
  const i = process.argv.indexOf(name);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : dflt;
}
const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const home = resolveStateHome(PKG_ROOT, { home: flag('--home') }).homeDir;
const port = Number(flag('--port', process.env.SUPER_LOOP_DASHBOARD_PORT || '8787'));
const store = createStore(home);

const send = (res, code, type, body, headers = {}) => {
  res.writeHead(code, {
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    ...headers
  });
  res.end(body);
};
const json = (res, code, obj, headers) => send(res, code, 'application/json', JSON.stringify(obj), headers);

const PAGE = 'text/html; charset=utf-8';
// Nothing on the page may load from, or send to, anywhere else, and no other page may frame it.
const PAGE_HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};
function sendPage(req, res, html) {
  const etag = `"${sha256(html)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ...PAGE_HEADERS, etag });
    return res.end();
  }
  return send(res, 200, PAGE, html, { ...PAGE_HEADERS, etag });
}

function readJson(req, res, use) {
  let text = '';
  req.on('data', (chunk) => { text += chunk; if (text.length > 1e6) req.destroy(); });
  req.on('end', () => {
    let body;
    try { body = JSON.parse(text || '{}'); } catch { body = null; }
    if (!body || typeof body !== 'object') return json(res, 400, { ok: false, error: 'bad json' });
    return use(body);
  });
}

function readInbox(theStore, runId) {
  const raw = theStore.readRunFile(runId, 'inbox-decisions.json');
  if (raw == null) return { status: 'NONE', runId, decisions: {} };
  try {
    const payload = JSON.parse(raw);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { status: 'INVALID', runId, decisions: {} };
    }
    const decisions = payload.decisions == null ? payload : payload.decisions;
    if (!decisions || typeof decisions !== 'object' || Array.isArray(decisions)) {
      return { status: 'INVALID', runId, decisions: {} };
    }
    if (payload.runId != null && payload.runId !== runId) {
      return { status: 'INVALID', runId, decisions: {} };
    }
    return { status: 'OK', runId, decisions };
  } catch {
    return { status: 'INVALID', runId, decisions: {} };
  }
}

function buildServedSnapshot(theStore, runId, state = theStore.load(runId)) {
  const snapshot = buildConsoleSnapshot(state);
  if (!snapshot.reviews || !Array.isArray(snapshot.reviews.items)) return snapshot;
  const inbox = readInbox(theStore, runId);
  let queued = 0;
  let stale = 0;
  for (const review of snapshot.reviews.items) {
    if (review.status !== 'PENDING') continue;
    const decision = inbox.decisions[review.id];
    if (!decision || !['approve', 'sludge'].includes(decision.decision)) continue;
    review.queuedDecision = decision.decision;
    review.queuedAt = typeof decision.queuedAt === 'string' && !/[\0\r\n]/.test(decision.queuedAt)
      ? decision.queuedAt.slice(0, 40)
      : null;
    review.queueBindingValid = decision.reviewSha256 === review.decisionBindingSha256;
    if (review.queueBindingValid) queued += 1;
    else stale += 1;
  }
  snapshot.reviews.queued = queued;
  snapshot.reviews.stale = stale;
  snapshot.reviews.awaiting = Math.max(0, snapshot.reviews.pending - queued);
  snapshot.reviews.inboxStatus = inbox.status;
  return snapshot;
}

export function buildDashboardServer(theStore = store, thePort = port, options = {}) {
  const decisionToken = String(options.decisionToken || randomBytes(32).toString('hex'));
  const hostOk = (req) => /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(String(req.headers.host || ''));
  const originOk = (req) => {
    const o = req.headers.origin;
    if (!o) return false;
    const host = String(req.headers.host || '');
    return o === `http://${host}`;
  };
  const decisionTokenOk = (req) => {
    const supplied = Buffer.from(String(req.headers['x-super-loop-decision-token'] || ''), 'utf8');
    const expected = Buffer.from(decisionToken, 'utf8');
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  };
  const engine = createEngine(theStore);
  /** Applies the answers that wait, unless a campaign is alive to do it. False means it is. */
  const applyIfEnded = (runId) => {
    if (theStore.campaign(runId) === 'running') return false;
    engine.operator.applyInboxDecisions(runId);
    return true;
  };
  return createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (!hostOk(req)) return json(res, 403, { ok: false, error: 'non-loopback Host refused' });

    if (req.method === 'GET' && u.pathname === '/api/run') {
      const runId = String(u.searchParams.get('run') || '');
      if (!isSafeId(runId) || !theStore.exists(runId)) {
        return json(res, 404, { ok: false, error: 'unknown run' }, { 'cache-control': 'no-store' });
      }
      const snapshot = buildServedSnapshot(theStore, runId);
      const body = JSON.stringify(snapshot);
      const etag = `"${sha256(body)}"`;
      const headers = { etag, 'cache-control': 'no-store' };
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        return res.end();
      }
      return send(res, 200, 'application/json; charset=utf-8', body, headers);
    }

    if (req.method === 'POST' && u.pathname === '/stop') {
      if (!originOk(req)) return json(res, 403, { ok: false, error: 'same-origin browser POST required' });
      if (!decisionTokenOk(req)) return json(res, 403, { ok: false, error: 'decision session token required' });
      return readJson(req, res, (body) => {
        if (typeof body.stop !== 'boolean') return json(res, 400, { ok: false, error: 'stop must be true or false' });
        theStore.setStopped(body.stop);
        return json(res, 200, { ok: true, stopped: theStore.isStopped() });
      });
    }

    if (req.method === 'POST' && u.pathname === '/apply') {
      if (!originOk(req)) return json(res, 403, { ok: false, error: 'same-origin browser POST required' });
      if (!decisionTokenOk(req)) return json(res, 403, { ok: false, error: 'decision session token required' });
      return readJson(req, res, (body) => {
        const runId = String(body.runId || '');
        if (!runId || !theStore.exists(runId)) return json(res, 404, { ok: false, error: 'unknown run' });
        const state = theStore.load(runId);
        const reviews = new Map((Array.isArray(state.humanReviews) ? state.humanReviews : []).map((review) => [review.id, review]));
        const incoming = [];
        if (body.decisions && typeof body.decisions === 'object' && !Array.isArray(body.decisions)) {
          for (const [reviewId, value] of Object.entries(body.decisions)) {
            incoming.push([String(reviewId), value]);
          }
        } else if (body.reviewId && body.decision) {
          incoming.push([String(body.reviewId), {
            decision: body.decision,
            notes: body.notes,
            reviewSha256: body.reviewSha256
          }]);
        } else {
          return json(res, 400, { ok: false, error: 'need { reviewId, decision } or { decisions }' });
        }
        if (incoming.length === 0) {
          return json(res, 400, { ok: false, error: 'decisions must contain at least one review' });
        }
        const validated = {};
        for (const [reviewId, value] of incoming) {
          if (!isSafeId(reviewId)) return json(res, 400, { ok: false, error: 'invalid review id' });
          const review = reviews.get(reviewId);
          if (!review) return json(res, 404, { ok: false, error: `unknown review ${reviewId}` });
          if (review.status !== 'PENDING') {
            return json(res, 409, { ok: false, error: `review ${reviewId} is already ${review.status}` });
          }
          const decision = String(value && value.decision || '');
          if (!['approve', 'sludge'].includes(decision)) {
            return json(res, 400, { ok: false, error: 'decision must be approve or sludge' });
          }
          const notes = value && value.notes;
          if (notes != null && typeof notes !== 'string') {
            return json(res, 400, { ok: false, error: 'notes must be a string or null' });
          }
          const reviewSha256 = String(value && value.reviewSha256 || '').toLowerCase();
          const currentReviewSha256 = reviewDecisionBinding(state, review);
          if (!isReviewDecisionBinding(reviewSha256) || reviewSha256 !== currentReviewSha256) {
            return json(res, 409, {
              ok: false,
              error: 'review changed or is not bound; reload before deciding',
              code: isReviewDecisionBinding(reviewSha256) ? 'REVIEW_BINDING_CHANGED' : 'REVIEW_BINDING_REQUIRED'
            });
          }
          validated[reviewId] = {
            decision,
            notes: notes ? notes.slice(0, 4000) : null,
            reviewSha256,
            queuedAt: new Date().toISOString()
          };
        }
        // merge into the existing inbox so multiple clicks accumulate before the next drain
        const currentInbox = readInbox(theStore, runId);
        if (currentInbox.status === 'INVALID') {
          return json(res, 409, {
            ok: false,
            error: 'decision inbox is invalid; let the supervisor archive it before retrying'
          });
        }
        const inbox = { runId, decisions: { ...currentInbox.decisions } };
        const replaced = Object.keys(validated).filter((reviewId) => inbox.decisions[reviewId] != null);
        Object.assign(inbox.decisions, validated);
        theStore.writeRunFile(runId, 'inbox-decisions.json', JSON.stringify(inbox, null, 2));
        if (applyIfEnded(runId)) {
          const statuses = theStore.load(runId).humanReviews.filter((review) => validated[review.id]).map((review) => review.status);
          return json(res, 200, { ok: true, state: statuses.includes('PENDING') ? 'NOT_APPLIED' : 'APPLIED', replaced });
        }
        const decisions = Object.values(validated).map((item) => item.decision);
        const queuedState = decisions.length === 1
          ? (decisions[0] === 'approve' ? 'APPROVAL_QUEUED' : 'DENIAL_QUEUED')
          : 'DECISIONS_QUEUED';
        return json(res, 200, {
          ok: true,
          state: queuedState,
          queued: Object.keys(inbox.decisions).length,
          queuedThisRequest: Object.keys(validated).length,
          replaced,
          note: 'queued to the run inbox; persisted review state changes only when the running supervisor applies it'
        });
      });
    }

    if (req.method === 'GET' && u.pathname === '/') {
      const stopped = theStore.isStopped();
      const run = u.searchParams.get('run');
      if (!run) {
        const snapshots = theStore.listRuns().map((runId) => {
          try { return buildServedSnapshot(theStore, runId); } catch { return null; }
        }).filter(Boolean);
        return sendPage(req, res, renderRunSelector(snapshots, { decisionToken, stopped }));
      }
      if (!isSafeId(run) || !theStore.exists(run)) return send(res, 404, 'text/plain', 'unknown run');
      let html;
      try {
        applyIfEnded(run);
        const state = theStore.load(run);
        html = renderDashboard(state, {
          snapshot: buildServedSnapshot(theStore, run, state), decisionToken, stopped,
          currentLoop: (loopId) => theStore.readLoop(loopId)?.content ?? null,
          savedAt: (loopId) => theStore.loopTextPath(loopId),
          campaign: theStore.campaign(run)
        });
      } catch {
        const saved = theStore.readRunFile(run, 'dashboard.html');
        return saved ? send(res, 200, PAGE, saved, PAGE_HEADERS) : send(res, 500, 'text/plain', 'this run could not be read');
      }
      return sendPage(req, res, html);
    }
    send(res, 404, 'text/plain', 'not found');
  });
}

// Run standalone (not when imported by a test).
if (process.argv[1] && process.argv[1].endsWith('dashboard-server.mjs')) {
  const server = buildDashboardServer();
  server.on('error', (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Something is already using port ${port}. If it isn't this dashboard, try --port ${port + 1}.`);
    process.exitCode = 1;
  });
  // Opened by a campaign: that holds the other end of this pipe, and when it is gone, so is this.
  if (process.argv.includes('--with-campaign')) process.stdin.resume().on('close', () => process.exit(0));
  server.listen(port, '127.0.0.1', () => {
    console.log(`Dashboard: http://127.0.0.1:${port}  (runs in ${home})`);
  });
}
