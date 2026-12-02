// Progressive enhancement only. The page is complete without this file.
(function () {
  'use strict';

  // A link to something inside a closed <details> opens it.
  function openTo(hash) {
    if (!hash || hash.length < 2) return;
    var el = document.getElementById(decodeURIComponent(hash.slice(1)));
    while (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      el = el.parentElement;
    }
  }
  window.addEventListener('hashchange', function () { openTo(location.hash); });
  openTo(location.hash);

  // Printing shows every detail, then puts them back.
  var opened = [];
  window.addEventListener('beforeprint', function () {
    var grid = document.querySelector('[data-replay-grid]');
    if (grid) { grid.classList.remove('is-armed'); }
    document.querySelectorAll('details:not([open])').forEach(function (d) { d.open = true; opened.push(d); });
  });
  window.addEventListener('afterprint', function () {
    opened.forEach(function (d) { d.open = false; });
    opened = [];
  });

  // Mark the section being read in the contents list.
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        var link = byId[e.target.id];
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  // The one moving moment: the five repeats fill in, in the order they ran, the first time
  // the grid scrolls into view. Skipped when reduced motion is asked for.
  var grid = document.querySelector('[data-replay-grid]');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (grid && !still && 'IntersectionObserver' in window && grid.getBoundingClientRect().top > window.innerHeight) {
    grid.classList.add('is-armed');
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      grid.classList.remove('is-armed');
      grid.classList.add('is-playing');
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(grid);
  }

  // The data behind the page, for anyone reading it in the console.
  if (window.LOOP_REPLAY) document.documentElement.setAttribute('data-replay', 'loaded');
})();
