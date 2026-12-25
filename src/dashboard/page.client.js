// Keeps the page true while it is open, and sends the person's answers. It asks for this same
// page once a second; a page that has not changed costs one short "not modified".
(function () {
  'use strict';
  var $ = function (selector, from) { return (from || document).querySelector(selector); };
  var all = function (selector, from) { return Array.from((from || document).querySelectorAll(selector)); };
  var token = $('meta[name="super-loop-decision-token"]').content;
  var runId = document.body.getAttribute('data-run');
  var isFile = location.protocol === 'file:' || !token;
  var drafts = {}; // review id -> { decision, notes, reviewSha256 }, chosen here and not sent yet
  var filters = $('#filters');
  var filter = filters ? filters.getAttribute('data-start') : 'ALL';
  var etag = null;
  var lastGood = Date.now();
  var pressedStop = false;

  function announce(words) { $('[data-announce]').textContent = words; }

  function tellTimes() {
    all('time[data-ago]').forEach(function (time) {
      var seconds = Math.max(0, Math.round((Date.now() - Date.parse(time.dateTime)) / 1000));
      var n = seconds < 60 ? 0 : seconds < 3600 ? Math.round(seconds / 60) : seconds < 86400 ? Math.round(seconds / 3600) : Math.round(seconds / 86400);
      var unit = seconds < 3600 ? 'minute' : seconds < 86400 ? 'hour' : 'day';
      time.textContent = n === 0 ? 'just now' : n + ' ' + unit + (n === 1 ? '' : 's') + ' ago';
      time.title = new Date(time.dateTime).toLocaleString();
    });
    // A list where every line says "8 minutes ago" says it once.
    all('.story').forEach(function (story) {
      var above = '';
      all(':scope > li > time', story).forEach(function (time) { time.hidden = time.textContent === above; above = time.textContent; });
    });
  }

  // ------------------------------------------------------------ staying true

  function poll() {
    fetch(location.href, { cache: 'no-store', headers: etag ? { 'If-None-Match': etag } : {} })
      .then(function (response) {
        if (response.status === 304) return null;
        if (!response.ok) throw new Error('status ' + response.status);
        etag = response.headers.get('etag');
        return response.text();
      })
      .then(function (html) {
        connected(true);
        if (html) update(new DOMParser().parseFromString(html, 'text/html'));
      })
      .catch(function () { connected(false); });
  }

  function connected(yes) {
    if (yes) lastGood = Date.now();
    var lost = !yes && Date.now() - lastGood > 2500;
    $('[data-connection]').classList.toggle('live--lost', lost);
    $('[data-connection-words]').textContent = lost ? 'Live state is unavailable' : 'Live';
    if (lost) problem('This page has lost touch with the dashboard server. What you see is from ' + new Date(lastGood).toLocaleTimeString() + '.');
    else if (yes) problem('');
  }

  function problem(words) {
    var box = $('[data-problem]');
    if (!box) return;
    box.textContent = words;
    box.hidden = !words;
  }

  function busy(element) { return element.contains(document.activeElement) && element !== document.body; }

  function isStopped(panel) { return Boolean($('[data-stop="false"]', panel)); }

  function update(next) {
    var before = Number($('#answer').getAttribute('data-waiting'));
    if ($('meta[name="super-loop-decision-token"]', next).content !== token) return location.reload();
    all('[data-live]').forEach(function (part) {
      var other = next.getElementById(part.id);
      if (!other || part.outerHTML === other.outerHTML) return;
      if (part.id === 'stop' ? isStopped(part) === isStopped(other) : busy(part)) return;
      var open = all('details', part).map(function (one) { return one.open; });
      var hadFocus = busy(part) || (part.id === 'stop' && pressedStop);
      part.replaceWith(other);
      if (hadFocus && $('button', other)) $('button', other).focus();
      if (part.id === 'stop') pressedStop = false;
      all('details', other).forEach(function (one, i) { if (open[i] !== undefined) one.open = open[i]; });
    });
    var list = $('[data-reviews]');
    if (list) updateReviews(list, $('[data-reviews]', next));
    document.title = next.title;
    var waiting = Number($('#answer').getAttribute('data-waiting'));
    if (waiting > before) announce(waiting + ' waiting for your decision.');
    showReviews();
    find();
    tellTimes();
  }

  function updateReviews(list, fresh) {
    var order = all('[data-review]', fresh);
    order.forEach(function (card, i) {
      var id = card.getAttribute('data-review');
      var old = document.getElementById(card.id);
      if (!old) { list.insertBefore(card, list.children[i] || null); return; }
      var draft = drafts[id];
      var moved = old.getAttribute('data-review-sha') !== card.getAttribute('data-review-sha');
      var settled = card.getAttribute('data-review-status') !== 'PENDING';
      if (draft && !moved && !settled) return; // the person is in the middle of answering
      if (!draft && busy(old) && !moved && !settled) return;
      if (draft) {
        delete drafts[id];
        enableExport();
        if (moved && !settled) $('[data-decision-state]', card).textContent = 'The evidence changed while you were deciding. Look again.';
      }
      var open = all('details', old).map(function (one) { return one.open; });
      old.replaceWith(card);
      all('details', card).forEach(function (one, n) { if (open[n] !== undefined) one.open = open[n]; });
    });
  }

  // ------------------------------------------------------------ answering

  function showReviews() {
    var shown = 0;
    all('[data-review]').forEach(function (card) {
      var show = filter === 'ALL' || card.getAttribute('data-review-status') === filter;
      card.hidden = !show;
      if (show) shown += 1;
    });
    all('[data-review-filter]').forEach(function (button) { button.setAttribute('aria-pressed', String(button.getAttribute('data-review-filter') === filter)); });
    var none = $('[data-none-here]');
    if (none) none.hidden = shown > 0 || all('[data-review]').length === 0;
  }

  function choose(card, decision) {
    var id = card.getAttribute('data-review');
    drafts[id] = { decision: decision, notes: $('.notes', card).value || null, reviewSha256: card.getAttribute('data-review-sha') || null };
    all('[data-act]', card).forEach(function (button) { button.setAttribute('aria-pressed', String(button.getAttribute('data-act') === decision)); });
    $('.review__why', card).hidden = false;
    var send = $('[data-submit]', card);
    send.disabled = false;
    send.hidden = isFile;
    send.textContent = decision === 'approve' ? 'Queue approval' : 'Queue denial';
    $('[data-decision-state]', card).textContent = isFile
      ? 'local draft - export to apply'
      : decision === 'approve' ? 'Approval selected. Queue to confirm.' : 'Denial selected. Queue to confirm.';
    enableExport();
  }

  function send(card) {
    var id = card.getAttribute('data-review');
    var draft = drafts[id];
    if (!draft) return;
    var controls = all('button, textarea', card);
    controls.forEach(function (one) { one.disabled = true; });
    post('/apply', { runId: runId, reviewId: id, decision: draft.decision, notes: draft.notes, reviewSha256: draft.reviewSha256 })
      .then(function (answer) {
        delete drafts[id];
        enableExport();
        var yes = draft.decision === 'approve';
        announce(answer.state === 'NOT_APPLIED' ? 'Not applied. The card says why.'
          : answer.state === 'APPLIED' ? (yes ? 'Approved, and applied.' : 'Denied.')
            : (yes ? 'Approval queued.' : 'Denial queued.'));
        poll();
      })
      .catch(function (error) {
        controls.forEach(function (one) { one.disabled = false; });
        $('[data-decision-state]', card).textContent = 'Not sent: ' + error.message + '. Try again.';
      });
  }

  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-super-loop-decision-token': token }, body: JSON.stringify(body) })
      .then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (result) {
          if (!response.ok) throw new Error(result.error || 'the server said ' + response.status);
          return result;
        });
      });
  }

  // ------------------------------------------------------------ a saved copy of the page

  function payload() { return JSON.stringify({ runId: runId, decisions: drafts }, null, 2); }
  function enableExport() {
    all('[data-export], [data-copy]').forEach(function (button) { button.disabled = Object.keys(drafts).length === 0; });
  }
  function saveFile() {
    var link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([payload()], { type: 'application/json' }));
    link.download = 'inbox-decisions.json';
    link.click();
  }

  // ------------------------------------------------------------ the list of runs

  function find() {
    var input = $('#runSearch');
    if (!input) return;
    var words = input.value.trim().toLowerCase();
    var rows = all('[data-run-row]');
    rows.forEach(function (row) { row.hidden = Boolean(words) && row.getAttribute('data-search').indexOf(words) < 0; });
    $('#noMatch').hidden = !words || rows.some(function (row) { return !row.hidden; });
  }

  // ------------------------------------------------------------ one place for every press

  function askToStop(ask) {
    $('[data-stop-ask]').hidden = ask;
    $('.stop__sure').hidden = !ask;
    $(ask ? '[data-stop="true"]' : '[data-stop-ask]').focus();
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (!button || button.disabled) return;
    var card = button.closest('[data-review]');
    if (button.hasAttribute('data-act')) choose(card, button.getAttribute('data-act'));
    else if (button.hasAttribute('data-submit')) send(card);
    else if (button.hasAttribute('data-review-filter')) { filter = button.getAttribute('data-review-filter'); showReviews(); }
    else if (button.hasAttribute('data-stop-ask')) askToStop(true);
    else if (button.hasAttribute('data-stop-no')) askToStop(false);
    else if (button.hasAttribute('data-stop')) {
      var stop = button.getAttribute('data-stop') === 'true';
      button.disabled = true;
      pressedStop = true;
      post('/stop', { stop: stop })
        .then(function () { announce(stop ? 'Everything is stopped.' : 'Agents may start again.'); poll(); })
        .catch(function (error) { button.disabled = false; problem('That did not work: ' + error.message + '.'); announce('That did not work.'); });
    } else if (button.hasAttribute('data-export')) saveFile();
    else if (button.hasAttribute('data-copy')) navigator.clipboard.writeText(payload()).then(function () { announce('Copied.'); button.textContent = 'Copied'; });
  });
  document.addEventListener('input', function (event) {
    if (event.target.id === 'runSearch') find();
    if (!event.target.classList.contains('notes')) return;
    var draft = drafts[event.target.closest('[data-review]').getAttribute('data-review')];
    if (draft) draft.notes = event.target.value || null;
  });

  showReviews();
  find();
  tellTimes();
  setInterval(tellTimes, 15000);
  if (!isFile) setInterval(poll, 1000);
})();
