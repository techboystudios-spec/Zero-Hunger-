/* ==========================================================================
   Zero Hunger — public homepage behaviour.
   Loads real statistics and a sanitized donation preview from the C++ API.
   ========================================================================== */
(function (global) {
  'use strict';

  function renderIcons() {
    document.querySelectorAll('[data-icon]').forEach(function (el) {
      var name = el.getAttribute('data-icon');
      el.innerHTML = UI.icon(name);
      if (el.classList.contains('dot') || el.classList.contains('stat-icon')) {
        el.querySelector('svg').style.width = '50%';
        el.querySelector('svg').style.height = '50%';
      }
    });
  }

  function statCard(value, label, iconName, accent) {
    return '<div class="stat-card fade-up"><div class="stat-icon" style="' + (accent || '') + '">' + UI.icon(iconName) + '</div>' +
      '<div class="stat-value">' + UI.esc(UI.fmtNumber(value)) + '</div><div class="stat-label">' + UI.esc(label) + '</div></div>';
  }

  async function loadStats() {
    var host = document.getElementById('public-stats');
    var note = document.getElementById('stats-note');
    try {
      var d = await ZH.get('/api/public/stats');
      host.innerHTML =
        statCard(d.total_donations || 0, 'Donations listed', 'box') +
        statCard(d.active_donations || 0, 'Available right now', 'leaf', 'color:var(--green-dark);background:rgba(40,199,141,.13)') +
        statCard(d.completed_donations || 0, 'Handovers completed', 'check', 'color:var(--orange-dark);background:rgba(243,106,69,.12)') +
        statCard((Number(d.verified_donors) || 0) + (Number(d.verified_receivers) || 0), 'Verified community members', 'users', 'color:var(--teal-dark)');
      note.textContent = d.demo
        ? 'Demo mode: figures come from fictional in-memory sample data and reset when the server restarts.'
        : 'Live figures from Supabase. Updated whenever the page loads.';
    } catch (e) {
      host.innerHTML = statCard(0, 'Donations listed', 'box') + statCard(0, 'Available right now', 'leaf') +
        statCard(0, 'Handovers completed', 'check') + statCard(0, 'Verified community members', 'users');
      note.textContent = 'Statistics are currently unavailable. Showing zero until the API is reachable.';
    }
  }

  function donationCard(d) {
    var img = d.image_url
      ? '<img src="' + UI.esc(d.image_url) + '" alt="Photo of ' + UI.esc(d.food_name || 'donated food') + '" width="600" height="338" loading="lazy">'
      : '<div style="display:grid;place-items:center;height:100%">' + UI.icon('leaf') + '</div>';
    var qty = d.remaining_quantity != null ? d.remaining_quantity : d.quantity;
    return '<article class="donation-card fade-up">' +
      '<div class="thumb">' + img + '<span class="cat-pill">' + UI.esc(d.category || 'Food') + '</span></div>' +
      '<div class="donation-body"><h3>' + UI.esc(d.food_name) + '</h3>' +
      '<div class="meta"><span>' + UI.icon('pin') + UI.esc(d.city || 'Location shared after sign-in') + '</span>' +
      '<span>' + UI.icon('clock') + UI.esc(UI.fmtDate(d.safe_collection_deadline)) + '</span></div>' +
      '<div class="donation-foot"><span class="qty-chip">' + UI.esc(qty) + ' ' + UI.esc(d.unit || '') + ' available</span>' +
      '<button class="btn btn-outline btn-xs" data-auth="register" data-role="receiver">Request</button></div></div></article>';
  }

  async function loadDonations() {
    var host = document.getElementById('public-donations');
    try {
      var list = await ZH.get('/api/public/donations');
      var arr = Array.isArray(list) ? list : (list.items || list.donations || []);
      host.innerHTML = arr.length ? arr.slice(0, 6).map(donationCard).join('')
        : '<div class="panel" style="grid-column:1/-1"><div class="empty-state">' + UI.icon('box') +
          '<strong>No donations available yet</strong><span>Be the first to share surplus food in your community.</span>' +
          '<button class="btn btn-primary btn-sm" data-auth="register" data-role="donor" style="margin-top:14px">Donate Food</button></div></div>';
      bindAuthButtons(host);
      renderIcons();
    } catch (e) {
      host.innerHTML = '<div class="panel" style="grid-column:1/-1"><div class="empty-state">' + UI.icon('box') +
        '<strong>Preview unavailable</strong><span>The donation feed will appear when the API is reachable.</span></div></div>';
    }
  }

  function bindAuthButtons(scope) {
    (scope || document).querySelectorAll('[data-auth]').forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (global.openAuth) global.openAuth(btn.dataset.auth || 'login', btn.dataset.role || '');
      });
    });
  }

  function initHeroCarousel() {
    var root = document.getElementById('hero-carousel');
    if (!root) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll('.hero-slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.hero-dot'));
    var label = document.getElementById('hero-carousel-label');
    var captions = [
      'Community moments',
      'Fresh food, shared fast',
      'Care in every handover',
      'Local support in action',
      'Hope delivered together'
    ];
    if (slides.length < 2) return;
    var index = 0;
    var timer = null;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function show(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach(function (slide, i) { slide.classList.toggle('is-active', i === index); });
      dots.forEach(function (dot, i) {
        var active = i === index;
        dot.classList.toggle('is-active', active);
        if (active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      if (label) label.textContent = captions[index] || captions[0];
    }

    function start() {
      if (reduce || timer) return;
      timer = window.setInterval(function () { show(index + 1); }, 5000);
    }
    function stop() {
      if (!timer) return;
      window.clearInterval(timer);
      timer = null;
    }

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        show(Number(dot.getAttribute('data-slide') || 0));
        stop();
        start();
      });
    });

    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', start);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });

    show(0);
    start();
  }

  function bindArticleLinks() {
    document.querySelectorAll('a[href^="/blog-"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var href = link.getAttribute('href');
        if (href) window.location.assign(href);
      });
    });
  }

  function initHeroTagline() {
    var host = document.getElementById('hero-tagline');
    var textEl = document.getElementById('hero-tagline-text');
    if (!host || !textEl) return;
    var phrases = [
      'Turning Surplus Food Into Shared Hope.',
      'Connecting Food With Those Who Need It.',
      'Reducing Food Waste. Fighting Hunger.',
      'Every Meal Deserves a Purpose.',
      'Together, Building a Hunger-Free Tomorrow.'
    ];
    var highlight = { 'Food': 1, 'Hope.': 1, 'Hope': 1, 'Hunger.': 1, 'Hunger-Free': 1, 'Hunger': 1 };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var timer = null;
    var phraseIndex = 0;
    var charIndex = 0;
    var deleting = false;
    var running = false;
    var destroyed = false;

    function escapeHtml(s) {
      return s.replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function render(text) {
      var parts = text.split(/(\s+)/);
      var html = '';
      parts.forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { html += part; return; }
        var clean = part.replace(/[.,!?]/g, '');
        if (highlight[part] || highlight[clean]) html += '<span class="tag-accent">' + escapeHtml(part) + '</span>';
        else html += escapeHtml(part);
      });
      textEl.innerHTML = html;
    }
    function clearTimer() {
      if (timer) { window.clearTimeout(timer); timer = null; }
    }
    function schedule(fn, delay) {
      if (destroyed) return;
      clearTimer();
      timer = window.setTimeout(fn, delay);
    }
    function step() {
      if (destroyed) return;
      var phrase = phrases[phraseIndex];
      if (!deleting) {
        charIndex += 1;
        render(phrase.slice(0, charIndex));
        if (charIndex >= phrase.length) {
          deleting = true;
          schedule(step, 2000);
          return;
        }
        schedule(step, 75);
        return;
      }
      charIndex -= 1;
      render(phrase.slice(0, Math.max(0, charIndex)));
      if (charIndex <= 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        schedule(step, 280);
        return;
      }
      schedule(step, 40);
    }
    function start() {
      if (destroyed || running || reduce) return;
      running = true;
      schedule(step, deleting ? 40 : 75);
    }
    function stop() {
      running = false;
      clearTimer();
    }

    if (reduce) {
      host.classList.add('is-static');
      render(phrases[0]);
      return;
    }

    render('');
    start();

    document.addEventListener('visibilitychange', function () {
      if (destroyed) return;
      if (document.hidden) stop();
      else start();
    });
    window.addEventListener('beforeunload', function cleanup() {
      destroyed = true;
      stop();
      window.removeEventListener('beforeunload', cleanup);
    }, { once: true });
  }

  global.applySocialLinks = async function () {
    var host = document.getElementById('footer-social');
    if (!host) return;
    var links = null;
    try {
      var cfg = await ZH.get('/api/config');
      links = cfg.social_links || global.ZH_SOCIAL_LINKS || null;
    } catch (e) { links = global.ZH_SOCIAL_LINKS || null; }
    var keys = links ? Object.keys(links).filter(function (k) { return !!links[k]; }) : [];
    if (!keys.length) { host.style.display = 'none'; return; }
    host.innerHTML = keys.map(function (k) {
      var href = links[k];
      if (k.toLowerCase() === 'email' && !/^(mailto:|https?:)/i.test(href)) href = 'mailto:' + href;
      return '<a href="' + UI.esc(href) + '" target="_blank" rel="noopener">' + UI.esc(k) + '</a>';
    }).join(' ');
    host.style.display = 'block';
  };

  document.addEventListener('DOMContentLoaded', function () {
    renderIcons();
    bindAuthButtons(document);
    bindArticleLinks();
    initHeroCarousel();
    initHeroTagline();
    loadStats();
    loadDonations();
    window.addEventListener('pageshow', function (e) { if (e.persisted) loadStats(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) loadStats();
    });
  });
})(window);
