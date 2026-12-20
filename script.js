(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Year ---------- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Car colour (configurator preview) ---------- */
  window.setCarColour = function (hex) {
    document.documentElement.style.setProperty('--car', hex);
  };

  /* ---------- Light reveals, count-ups and bars ---------- */
  function setFinalValues() {
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      el.textContent = parseFloat(el.getAttribute('data-count')).toFixed(dec);
    });
    document.querySelectorAll('.bar i').forEach(function (el) {
      el.style.width = el.getAttribute('data-w') + '%';
    });
  }

  function animateCount(el) {
    var end = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    if (prefersReduced || !window.requestAnimationFrame) {
      el.textContent = end.toFixed(dec);
      return;
    }
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / 1400, 1);
      el.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(dec);
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function initReveals() {
    var revealEls = document.querySelectorAll('.reveal');
    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
      setFinalValues();
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add('is-visible');
        el.querySelectorAll('[data-count]').forEach(animateCount);
        if (el.hasAttribute('data-count')) animateCount(el);
        el.querySelectorAll('.bar i').forEach(function (bar) {
          bar.style.width = bar.getAttribute('data-w') + '%';
        });
        io.unobserve(el);
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
    // Counts/bars outside reveal blocks
    document.querySelectorAll('[data-count]').forEach(function (el) {
      if (!el.closest('.reveal')) animateCount(el);
    });
  }

  /* ---------- Nav style over the white hero ---------- */
  function initNav() {
    var nav = document.querySelector('.nav');
    var hero = document.querySelector('.hero-liquid');
    if (!nav || !hero || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      nav.classList.toggle('nav-light', es[0].isIntersecting && es[0].intersectionRatio > 0.35);
    }, { threshold: [0, 0.35, 0.6] }).observe(hero);
  }

  /* ---------- Scroll progress ---------- */
  function initProgress() {
    var bar = document.getElementById('progressBar');
    if (!bar) return;
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ============================================================
     CONFIGURATOR
     ============================================================ */
  var config = { model: 'VELOCE GT', colour: 'Aurum Gold', hex: '#e8c15a' };

  function applyConfig() {
    var summary = document.getElementById('configSummary');
    var name = document.getElementById('configName');
    var glow = document.getElementById('configGlow');
    var select = document.getElementById('tdModel');
    if (summary) {
      summary.textContent = 'Your ' + config.model + ' in ' + config.colour +
        ' — concept configuration, demo only.';
    }
    if (name) name.textContent = config.model;
    if (glow) glow.style.background = config.hex;
    if (select) select.value = config.model;
    window.setCarColour(config.hex);
  }

  function selectModel(modelName) {
    config.model = modelName;
    document.querySelectorAll('.pill[data-model-name]').forEach(function (pill) {
      var active = pill.getAttribute('data-model-name') === modelName;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    applyConfig();
  }

  function initConfigurator() {
    document.querySelectorAll('.pill[data-model-name]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        selectModel(pill.getAttribute('data-model-name'));
      });
    });

    document.querySelectorAll('.swatch[data-colour]').forEach(function (sw) {
      sw.addEventListener('click', function () {
        config.colour = sw.getAttribute('data-colour');
        config.hex = sw.getAttribute('data-hex');
        document.querySelectorAll('.swatch').forEach(function (s) {
          var active = s === sw;
          s.classList.toggle('is-active', active);
          s.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyConfig();
      });
    });

    document.querySelectorAll('[data-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectModel(btn.getAttribute('data-pick'));
        var target = document.getElementById('configure');
        if (target) target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      });
    });

    applyConfig();
  }

  /* ============================================================
     TEST DRIVE FORM — front-end only
     ============================================================ */
  function initForm() {
    var form = document.getElementById('tdForm');
    if (!form) return;
    var msg = document.getElementById('formMsg');
    var dateInput = document.getElementById('tdDate');
    if (dateInput) {
      var today = new Date();
      var iso = today.getFullYear() + '-' +
        String(today.getMonth() + 1).padStart(2, '0') + '-' +
        String(today.getDate()).padStart(2, '0');
      dateInput.min = iso;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('tdName').value.trim();
      var email = document.getElementById('tdEmail').value.trim();
      var model = document.getElementById('tdModel').value;
      var date = dateInput ? dateInput.value : '';

      function fail(text) {
        msg.textContent = text;
        msg.className = 'form-msg error';
      }

      if (!name) { fail('Please enter your name.'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fail('Please enter a valid email address.');
        return;
      }
      if (!model) { fail('Please choose a model.'); return; }
      if (!date) { fail('Please choose a preferred date.'); return; }

      var pretty = date;
      try {
        pretty = new Date(date + 'T00:00:00').toLocaleDateString(undefined, {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
      } catch (err) { /* keep ISO date */ }

      msg.textContent = 'Thank you, ' + name.split(' ')[0] + '. Your fictional ' + model +
        ' test drive is pencilled in for ' + pretty +
        ' (demo only — nothing was sent).';
      msg.className = 'form-msg success';
      form.reset();
      var select = document.getElementById('tdModel');
      if (select) select.value = config.model;
    });
  }

  function boot() {
    initNav();
    initReveals();
    initProgress();
    initConfigurator();
    initForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
