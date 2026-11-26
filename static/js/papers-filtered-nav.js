(function () {
  'use strict';

  var NAV_KEY = 'bioguide-qb-nav';
  var FILTERS_KEY = 'bioguide-qb-filters';
  var BANK_PATH = '/papers/question-bank/';
  var RESTORE_HASH = '#filtered';

  function readJSON(key) {
    try {
      var raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeJSON(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function removeKey(key) {
    try { sessionStorage.removeItem(key); } catch (e) {}
  }

  function isSitePath(u) {
    return typeof u === 'string' && u.indexOf('/papers/') === 0 && u.indexOf('//') === -1;
  }

  function readNavState() {
    var s = readJSON(NAV_KEY);
    if (!s || !s.id || !Array.isArray(s.items)) return null;
    s.items = s.items.filter(function (it) { return it && isSitePath(it.u); });
    return s.items.length ? s : null;
  }

  function initBank() {
    var table = document.getElementById('qb-table');
    if (!table) return;
    var tbody = table.querySelector('tbody');
    var input = document.getElementById('qb-filter');
    var olympiadSelect = document.getElementById('qb-olympiad-filter');
    var yearSelect = document.getElementById('qb-year-filter');
    var topicSelect = document.getElementById('qb-topic-filter');
    var diffWrap = document.getElementById('qb-difficulty-filter');
    var weakToggle = document.getElementById('qb-weak-first-toggle');

    function activeDifficulty() {
      var btn = diffWrap ? diffWrap.querySelector('.papers-diff-btn.is-active') : null;
      return btn ? (btn.dataset.difficulty || '') : '';
    }

    function currentFilters() {
      return {
        q: input ? input.value.trim() : '',
        olympiad: olympiadSelect ? olympiadSelect.value : '',
        year: yearSelect ? yearSelect.value : '',
        topic: topicSelect ? topicSelect.value : '',
        difficulty: activeDifficulty(),
        weak: !!(weakToggle && weakToggle.classList.contains('is-active'))
      };
    }

    function hasFilters(f) {
      return !!(f.q || f.olympiad || f.year || f.topic || f.difficulty || f.weak);
    }

    function optionText(select) {
      var opt = select && select.options[select.selectedIndex];
      return opt ? opt.textContent.trim() : '';
    }

    function describe(f) {
      var parts = [];
      if (f.difficulty) parts.push(f.difficulty.charAt(0).toUpperCase() + f.difficulty.slice(1));
      if (f.topic) parts.push(f.topic);
      if (f.olympiad) parts.push(optionText(olympiadSelect));
      if (f.year) parts.push(optionText(yearSelect));
      if (f.q) parts.push('"' + f.q + '"');
      if (f.weak) parts.push('weak areas first');
      return parts.join(', ');
    }

    function saveFilters() {
      writeJSON(FILTERS_KEY, currentFilters());
    }

    function capture(clickedHref) {
      var f = currentFilters();
      if (!hasFilters(f)) {
        removeKey(NAV_KEY);
        return;
      }
      var items = [];
      tbody.querySelectorAll('tr.qb-row').forEach(function (row) {
        if (row.style.display === 'none') return;
        var a = row.querySelector('a[href]');
        if (!a) return;
        items.push({ u: a.getAttribute('href'), l: row.dataset.label || a.textContent.trim(), t: row.dataset.title || a.textContent.trim() });
      });
      writeJSON(NAV_KEY, {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        label: describe(f),
        filters: f,
        items: items,
        current: clickedHref
      });
    }

    function restore(f) {
      if (!f) return;
      if (input && typeof f.q === 'string' && f.q) {
        input.value = f.q;
        input.dispatchEvent(new Event('input'));
      }
      if (olympiadSelect && f.olympiad) {
        olympiadSelect.value = f.olympiad;
        olympiadSelect.dispatchEvent(new Event('change'));
      }
      if (yearSelect && f.year) {
        yearSelect.value = f.year;
        yearSelect.dispatchEvent(new Event('change'));
      }
      if (topicSelect && f.topic) {
        topicSelect.value = f.topic;
        topicSelect.dispatchEvent(new Event('change'));
      }
      if (diffWrap && f.difficulty) {
        var btn = diffWrap.querySelector('.papers-diff-btn[data-difficulty="' + f.difficulty.replace(/[^a-z]/g, '') + '"]');
        if (btn) btn.click();
      }
      if (weakToggle && f.weak && weakToggle.style.display !== 'none' && !weakToggle.classList.contains('is-active')) {
        weakToggle.click();
      }
    }

    function scrollToCurrent(state) {
      if (!state || !state.current) return;
      tbody.querySelectorAll('tr.qb-row a[href]').forEach(function (a) {
        if (a.getAttribute('href') !== state.current) return;
        var row = a.closest('tr');
        if (!row || row.style.display === 'none') return;
        row.classList.add('qb-row-current');
        row.scrollIntoView({ block: 'center' });
      });
    }

    tbody.addEventListener('click', function (e) {
      var a = e.target.closest('tr.qb-row a[href]');
      if (!a) return;
      capture(a.getAttribute('href'));
    });

    [input, olympiadSelect, yearSelect, topicSelect].forEach(function (el) {
      if (!el) return;
      el.addEventListener(el === input ? 'input' : 'change', saveFilters);
    });
    if (diffWrap) diffWrap.addEventListener('click', function () { setTimeout(saveFilters, 0); });
    if (weakToggle) weakToggle.addEventListener('click', function () { setTimeout(saveFilters, 0); });

    var navType = '';
    try {
      var entries = performance.getEntriesByType('navigation');
      navType = entries && entries[0] ? entries[0].type : '';
    } catch (e) {}

    if (location.hash === RESTORE_HASH) {
      var state = readNavState();
      restore(state ? state.filters : readJSON(FILTERS_KEY));
      saveFilters();
      history.replaceState(history.state, '', location.pathname + location.search);
      scrollToCurrent(state);
    } else if (navType === 'back_forward') {
      restore(readJSON(FILTERS_KEY));
    }
  }

  function makeLink(className, href, prefix, longPart, label, title, iconBefore, iconAfter) {
    var a = document.createElement('a');
    a.className = className;
    a.href = href;
    if (title) a.title = title;
    if (iconBefore) a.appendChild(iconBefore.cloneNode(true));
    if (prefix) a.appendChild(document.createTextNode(prefix));
    if (longPart) {
      var span = document.createElement('span');
      span.className = 'papers-nav-long';
      span.textContent = longPart;
      a.appendChild(span);
    }
    if (label) a.appendChild(document.createTextNode(label));
    if (iconAfter) a.appendChild(iconAfter.cloneNode(true));
    return a;
  }

  function apply(nav) {
    if (!nav || nav.dataset.filteredNav) return;
    var state = readNavState();
    if (!state) return;
    var path = location.pathname;
    var idx = -1;
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].u === path) { idx = i; break; }
    }
    if (idx < 0) return;
    var hs = history.state && typeof history.state === 'object' ? history.state : {};
    if (state.current !== path && hs.qbNav !== state.id) return;

    state.current = path;
    writeJSON(NAV_KEY, state);
    try {
      history.replaceState(Object.assign({}, hs, { qbNav: state.id }), '', location.href);
    } catch (e) {}

    var oldPrev = nav.querySelector('.papers-nav-prev');
    var oldNext = nav.querySelector('.papers-nav-next');
    var leftIcon = oldPrev ? oldPrev.querySelector('svg') : null;
    var rightIcon = oldNext ? oldNext.querySelector('svg') : null;
    var listHref = BANK_PATH + RESTORE_HASH;
    var listTitle = 'Back to filtered list' + (state.label ? ': ' + state.label : '');
    var prev = state.items[idx - 1];
    var next = state.items[idx + 1];

    function track(a, target) {
      a.addEventListener('click', function () {
        var s = readNavState();
        if (!s || s.id !== state.id) return;
        s.current = target;
        writeJSON(NAV_KEY, s);
      });
    }

    var prevEl;
    if (prev) {
      prevEl = makeLink('papers-nav-btn papers-nav-prev', prev.u, '', 'Previous in your filter: ', prev.l, prev.t, leftIcon, null);
      prevEl.setAttribute('aria-label', 'Previous in your filter: ' + prev.l);
      track(prevEl, prev.u);
    } else {
      prevEl = makeLink('papers-nav-btn papers-nav-prev', listHref, '', 'Start of list: ', 'Back to list', listTitle, leftIcon, null);
      prevEl.setAttribute('aria-label', 'Start of list. ' + listTitle);
      prevEl.dataset.focusWired = '1';
    }

    var listEl = makeLink('papers-nav-btn papers-nav-list', listHref, '', 'List ', (idx + 1) + ' of ' + state.items.length, listTitle, null, null);
    listEl.dataset.focusWired = '1';
    listEl.setAttribute('aria-label', listTitle + ', question ' + (idx + 1) + ' of ' + state.items.length);

    var nextEl;
    if (next) {
      nextEl = makeLink('papers-nav-btn papers-nav-next', next.u, '', 'Next in your filter: ', next.l, next.t, null, rightIcon);
      nextEl.setAttribute('aria-label', 'Next in your filter: ' + next.l);
      track(nextEl, next.u);
    } else {
      nextEl = makeLink('papers-nav-btn papers-nav-next', listHref, '', 'End of list: ', 'Back to list', listTitle, null, rightIcon);
      nextEl.setAttribute('aria-label', 'End of list. ' + listTitle);
      nextEl.dataset.focusWired = '1';
    }

    nav.innerHTML = '';
    nav.appendChild(prevEl);
    nav.appendChild(listEl);
    nav.appendChild(nextEl);
    nav.dataset.filteredNav = '1';
    nav.classList.add('papers-quiz-nav-filtered');
    nav.setAttribute('aria-label', 'Filtered question navigation, ' + (idx + 1) + ' of ' + state.items.length);
  }

  window.BioFilteredNav = { apply: apply };

  function init() {
    initBank();
    if (!document.getElementById('focus-reader-root')) {
      apply(document.querySelector('.papers-quiz-nav'));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
