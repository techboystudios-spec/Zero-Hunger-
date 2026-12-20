/* ==========================================================================
   Zero Hunger - one authenticated application shell.
   Hash routes: #/donor/*, #/receiver/*, #/admin/*
   Role is verified by the C++ API before any dashboard is rendered.
   ========================================================================== */
(function () {
  'use strict';

  var currentUser = null;
  var currentRole = '';
  var currentSection = '';
  var uploadedImageUrl = '';
  var lastDonations = [];
  var lastRequests = [];
  var donationSubmitInFlight = false;
  var confettiCleanupTimer = null;
  var successCardTimer = null;

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function ensureConfettiCanvas() {
    var existing = document.getElementById('donation-confetti-overlay');
    if (existing) return existing.querySelector('canvas');
    var overlay = document.createElement('div');
    overlay.id = 'donation-confetti-overlay';
    overlay.className = 'celebration-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    var canvas = document.createElement('canvas');
    overlay.appendChild(canvas);
    document.body.appendChild(overlay);
    return canvas;
  }

  function clearDonationCelebration() {
    if (confettiCleanupTimer) { clearTimeout(confettiCleanupTimer); confettiCleanupTimer = null; }
    var overlay = document.getElementById('donation-confetti-overlay');
    if (overlay) overlay.remove();
  }

  function launchDonationConfetti() {
    if (prefersReducedMotion()) return;
    if (typeof window.confetti !== 'function') return; // library unavailable; fail gracefully

    clearDonationCelebration();
    var canvas = ensureConfettiCanvas();
    var myConfetti;
    try {
      myConfetti = window.confetti.create(canvas, { resize: true, useWorker: true });
    } catch (e) {
      // Fallback: no worker/canvas issue
      try { myConfetti = window.confetti.create(canvas, { resize: true, useWorker: false }); }
      catch (e2) { clearDonationCelebration(); return; }
    }

    // Premium, brand-aligned palette (rich greens/teals with warm gold, soft coral, and calm blue accents)
    var colors = [
      '#1FAE72', '#34C98A', '#2C8C8B', '#46B5B4', // greens & teals
      '#E7C66A', '#F3D58A',                         // soft gold / champagne
      '#F29A6A', '#E86A5A',                         // warm orange / subtle coral-red
      '#6FAFE0', '#F4F1E8'                          // calm blue accent + warm ivory
    ];

    // Base shapes (always available)
    var baseShapes = ['circle', 'square'];
    var ribbonShapes = baseShapes.slice();
    var petalShapes = baseShapes.slice();

    // Premium custom shapes (rectangles, ribbons, diamonds, paper strips) when supported
    if (typeof window.confetti.shapeFromPath === 'function') {
      try {
        var ribbon = window.confetti.shapeFromPath({ path: 'M0 0 L10 2 L9 14 L-1 12 Z' });      // ribbon / streamer
        var strip = window.confetti.shapeFromPath({ path: 'M0 0 H3 V14 H0 Z' });                 // slim paper strip
        var diamond = window.confetti.shapeFromPath({ path: 'M5 0 L10 5 L5 10 L0 5 Z' });        // diamond
        var softRect = window.confetti.shapeFromPath({ path: 'M0 1 H10 V7 H0 Z' });              // rounded-feel rectangle
        var petal = window.confetti.shapeFromPath({ path: 'M5 0 C8 2 10 5 5 10 C0 5 2 2 5 0 Z' }); // petal
        ribbonShapes = ribbonShapes.concat([ribbon, strip, softRect, ribbon, strip]);
        petalShapes = petalShapes.concat([diamond, petal, softRect, diamond]);
      } catch (e) { /* fall back to default shapes */ }
    }

    var endAt = Date.now() + 3400;
    var defaults = {
      colors: colors,
      ticks: 420,
      gravity: 0.92,
      decay: 0.935,
      startVelocity: 38,
      zIndex: 600,
      scalar: 1
    };

    function shoot(opts) {
      myConfetti(Object.assign({}, defaults, opts));
    }

    // Elegant opening cascade from the top (layered for depth)
    shoot({
      particleCount: 70,
      angle: 90,
      spread: 85,
      startVelocity: 46,
      origin: { x: 0.5, y: 0.06 },
      shapes: petalShapes,
      scalar: 1.15,
      ticks: 460,
      gravity: 0.9
    });
    shoot({
      particleCount: 45,
      angle: 90,
      spread: 110,
      startVelocity: 34,
      origin: { x: 0.5, y: 0.08 },
      shapes: ribbonShapes,
      scalar: 0.9,
      ticks: 440
    });

    // Soft side accents for a balanced, premium composition
    setTimeout(function () {
      shoot({ particleCount: 28, angle: 65, spread: 60, startVelocity: 40, origin: { x: 0.15, y: 0.1 }, shapes: petalShapes, scalar: 1.05, drift: 0.25 });
      shoot({ particleCount: 28, angle: 115, spread: 60, startVelocity: 40, origin: { x: 0.85, y: 0.1 }, shapes: petalShapes, scalar: 1.05, drift: -0.25 });
    }, 160);
    setTimeout(function () {
      shoot({ particleCount: 18, angle: 75, spread: 55, startVelocity: 32, origin: { x: 0.28, y: 0.06 }, shapes: ribbonShapes, scalar: 0.85, drift: 0.15 });
      shoot({ particleCount: 18, angle: 105, spread: 55, startVelocity: 32, origin: { x: 0.72, y: 0.06 }, shapes: ribbonShapes, scalar: 0.85, drift: -0.15 });
    }, 320);

    function frame() {
      var timeLeft = endAt - Date.now();
      if (timeLeft <= 0) return;
      var progress = timeLeft / 3400;

      // Gentle continuous top shower (fewer, finer pieces for a polished feel)
      var count = Math.max(1, Math.round(6 * progress));
      shoot({
        particleCount: count,
        angle: 60,
        spread: 55,
        startVelocity: 30,
        origin: { x: 0, y: 0.1 },
        shapes: ribbonShapes,
        scalar: 0.85,
        drift: 0.35,
        ticks: 420,
        gravity: 0.95
      });
      shoot({
        particleCount: count,
        angle: 120,
        spread: 55,
        startVelocity: 30,
        origin: { x: 1, y: 0.1 },
        shapes: ribbonShapes,
        scalar: 0.85,
        drift: -0.35,
        ticks: 420,
        gravity: 0.95
      });

      // Occasional larger "hero" pieces drifting down the center
      if (Math.random() > 0.72) {
        shoot({
          particleCount: 2,
          angle: 90,
          spread: 70,
          startVelocity: 24,
          origin: { x: 0.2 + Math.random() * 0.6, y: 0.04 },
          shapes: petalShapes,
          scalar: 1.25,
          drift: (Math.random() - 0.5) * 0.6,
          ticks: 480,
          gravity: 0.88,
          flat: false
        });
      }

      // Light sparkle-like small dots for depth
      if (Math.random() > 0.78) {
        shoot({
          particleCount: 2,
          angle: 90,
          spread: 120,
          startVelocity: 18,
          origin: { x: Math.random(), y: 0.02 },
          shapes: ['circle'],
          colors: ['#F3D58A', '#F4F1E8', '#AEE8D2', '#9FD3F3'],
          scalar: 0.55,
          drift: (Math.random() - 0.5) * 0.4,
          ticks: 360,
          gravity: 0.85
        });
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    // Clean up after animation fully settles (a bit after endAt)
    confettiCleanupTimer = setTimeout(function () {
      var overlay = document.getElementById('donation-confetti-overlay');
      if (overlay) overlay.remove();
      confettiCleanupTimer = null;
    }, 5600);
  }

  function showDonationSuccessCard(details) {
    var existing = document.getElementById('donation-success-card');
    if (existing) existing.remove();
    if (successCardTimer) { clearTimeout(successCardTimer); successCardTimer = null; }

    var d = details || {};
    var summary = '';
    if (d.food_name) {
      var qtyText = (d.quantity ? (d.quantity + ' ' + (d.quantity_unit || '')) : '').trim();
      summary = '<div class="donation-success-summary">' +
        '<span class="trust-badge">' + UI.icon('leaf') + ' ' + esc(d.food_name) + (qtyText ? '  &middot;  ' + esc(qtyText) : '') + '</span>' +
        (d.city ? '<span class="trust-badge">' + UI.icon('pin') + ' ' + esc(d.city) + '</span>' : '') +
      '</div>';
    }

    var card = document.createElement('div');
    card.id = 'donation-success-card';
    card.className = 'donation-success-card';
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    card.innerHTML =
      '<div class="donation-success-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" opacity=".25"></circle><path d="m8 12 3 3 5-6"></path></svg>' +
      '</div>' +
      '<div class="donation-success-body">' +
        '<span class="donation-success-eyebrow">Donation created</span>' +
        '<h3 class="donation-success-title">Your Donation Has Been Created Successfully!</h3>' +
        '<p class="donation-success-text">Thank you for being part of the Zero Hunger mission. Your generosity can make a meaningful difference in someone\u2019s life.</p>' +
        summary +
        '<div class="donation-success-actions"><a class="btn btn-primary btn-xs" href="#/donor/donations">View my donation</a><a class="btn btn-outline btn-xs" href="#/donor/create">Create another</a></div>' +
      '</div>' +
      '<button type="button" class="donation-success-close" aria-label="Dismiss notification">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
      '</button>';

    function dismiss() {
      if (!card.parentNode) return;
      card.classList.add('is-leaving');
      setTimeout(function () { if (card.parentNode) card.remove(); }, 280);
    }

    card.querySelector('.donation-success-close').addEventListener('click', function () {
      if (successCardTimer) { clearTimeout(successCardTimer); successCardTimer = null; }
      dismiss();
    });
    card.querySelectorAll('a[href^="#/donor/"]').forEach(function (a) {
      a.addEventListener('click', function () { if (successCardTimer) { clearTimeout(successCardTimer); successCardTimer = null; } dismiss(); });
    });

    document.body.appendChild(card);
    successCardTimer = setTimeout(function () { successCardTimer = null; dismiss(); }, 8000);
  }

  function celebrateSuccessfulDonation(details) {
    launchDonationConfetti();
    showDonationSuccessCard(details);
  }

  // Values match the exact labels allowed by database/schema.sql and the demo seed.
  var CATEGORIES = [
    ['Cooked meals', 'Cooked Meals'], ['Bakery products', 'Bakery Products'],
    ['Fruits', 'Fruits'], ['Vegetables', 'Vegetables'], ['Dairy products', 'Dairy Products'],
    ['Packaged food', 'Packaged Food'], ['Grains', 'Grains & Cereals'], ['Other', 'Other']
  ];
  var CONDITIONS = ['Unopened / sealed', 'Freshly prepared', 'Chilled', 'Frozen', 'Baked today', 'Partially used'];

  var TITLES = {
    donor: {
      overview: ['Donor Overview', 'Your donation activity and request updates in one place.'],
      create: ['Create New Donation', 'Publish safe surplus food with clear collection details.'],
      donations: ['My Donations', 'Manage everything you have listed.'],
      status: ['Donation Status', 'Track quantity, expiry and collection progress.'],
      requests: ['Receiver Requests', 'Review and approve incoming requests fairly.'],
      history: ['Donation History', 'Completed, collected and expired listings.'],
      profile: ['Profile Settings', 'Keep your contact and collection details current.']
    },
    receiver: {
      overview: ['Receiver Overview', 'Food available near you and your request activity.'],
      browse: ['Browse Available Food', 'Search, filter and request surplus food.'],
      requests: ['My Requests', 'Track every request you have submitted.'],
      approved: ['Approved Requests', 'Food approved for your organisation to collect.'],
      history: ['Collection History', 'A record of completed collections.'],
      profile: ['Profile Settings', 'Keep your organisation details current.']
    },
    admin: {
      overview: ['Admin Overview', 'Platform-wide figures from real application data.'],
      users: ['User Management', 'Verify, review and suspend accounts.'],
      donors: ['Donor Management', 'All registered donors and their verification state.'],
      receivers: ['Receiver Management', 'All registered receivers and their verification state.'],
      donations: ['Donation Management', 'Monitor every donation on the platform.'],
      requests: ['Request Management', 'Monitor all food requests and handovers.'],
      reports: ['Reports', 'Simple reports generated from live records.'],
      logs: ['Activity Logs', 'Audit trail of important actions.'],
      disputes: ['Disputes', 'No disputes are recorded in this deployment.'],
      profile: ['Profile Settings', 'Your administrator account details.']
    }
  };

  function qs(id) { return document.getElementById(id); }
  function esc(v) { return UI.esc(v); }
  function view() { return qs('app-view'); }
  function all(arr) { return Array.isArray(arr) ? arr : []; }
  function isoLocal(offsetHours) {
    var d = new Date(Date.now() + (offsetHours || 24) * 3600 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function toIso(v) { return v ? new Date(v).toISOString() : null; }
  function catLabel(v) { var f = CATEGORIES.filter(function (c) { return c[0] === v; })[0]; return f ? f[1] : (v || 'Other'); }
  function qty(d) { return d.remaining_quantity != null ? d.remaining_quantity : d.quantity; }

  function panel(title, body, opts) {
    opts = opts || {};
    return '<section class="panel">' +
      '<div class="panel-head"><div><h3>' + esc(title) + '</h3>' + (opts.sub ? '<p class="small muted">' + esc(opts.sub) + '</p>' : '') + '</div>' +
      (opts.actions || '') + '</div><div class="panel-body' + (opts.flush ? ' flush' : '') + '">' + body + '</div></section>';
  }

  function statCard(label, value, iconName, tone) {
    var numeric = Number(value);
    var isNum = isFinite(numeric) && String(value).trim() !== '' && String(value).trim() !== '...';
    return '<div class="dash-stat"><div class="ds-top"><span class="ds-label">' + esc(label) + '</span>' +
      '<span class="ds-icon" style="' + (tone || '') + '">' + UI.icon(iconName || 'chart') + '</span></div>' +
      '<div class="ds-value" ' + (isNum ? 'data-count="' + esc(numeric) + '"' : '') + '>' + esc(isNum ? '0' : UI.fmtNumber(value)) + '</div></div>';
  }
  function statGrid(cards) { return '<div class="dash-stats">' + cards.join('') + '</div>'; }

  function table(cols, rows, emptyMsg, emptyActionHtml) {
    if (!rows || !rows.length) {
      return '<div class="empty-state empty-state-rich">' +
        '<div class="empty-illus" aria-hidden="true">' + UI.icon('leaf') + '</div>' +
        '<strong>' + esc(emptyMsg || 'Nothing here yet') + '</strong>' +
        '<span>When there is something to show, it will appear here.</span>' +
        (emptyActionHtml ? '<div class="empty-actions">' + emptyActionHtml + '</div>' : '') +
        '</div>';
    }
    var head = cols.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('');
    var body = rows.map(function (r) {
      return '<tr>' + cols.map(function (c) {
        var value = typeof c.render === 'function' ? c.render(r) : r[c.key];
        return '<td' + (c.strong ? ' class="cell-strong"' : '') + '>' + (value == null ? '-' : value) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="table-scroll"><table class="data-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function action(label, name, id, cls, extra) {
    return '<button class="btn ' + (cls || 'btn-outline') + ' btn-xs" data-action="' + name + '" data-id="' + esc(id || '') + '"' +
      (extra || '') + '>' + esc(label) + '</button>';
  }
  function actionsHtml(items) { return '<div class="cell-actions">' + items.filter(Boolean).join('') + '</div>'; }

  function showGlobal(msg, type) { UI.showMessage(qs('global-msg'), msg, type); }
  function bindActions() { /* handlers are delegated on #app-view / modal */ }

  function openModal(title, body, buttons) {
    qs('app-modal-title').textContent = title || 'Detail';
    qs('app-modal-body').innerHTML = body || '';
    qs('app-modal-foot').innerHTML = (buttons || []).map(function (b) {
      return '<button class="btn ' + b.cls + '" id="' + (b.id || 'app-modal-action') + '"' + (b.danger ? ' data-danger="1"' : '') + '>' + esc(b.label) + '</button>';
    }).join('');
    UI.openModal('app-modal');
    return qs('app-modal-foot');
  }

  function closeModal() { UI.closeModal('app-modal'); }

  function confirmAction(title, message, onYes) {
    UI.confirmDialog(title, message, onYes);
  }

  function field(label, input, full) {
    return '<div class="field' + (full ? ' full' : '') + '"><label>' + esc(label) + '</label>' + input + '</div>';
  }
  function input(id, type, value, placeholder, attrs) {
    return '<input id="' + id + '" class="form-control" type="' + (type || 'text') + '" value="' + esc(value || '') + '"' +
      (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') + ' ' + (attrs || '') + '>';
  }
  function select(id, options, selected) {
    return '<select id="' + id + '" class="form-control">' + options.map(function (o) {
      var value = Array.isArray(o) ? o[0] : o, label = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(value) + '"' + (String(selected) === String(value) ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('') + '</select>';
  }
  function textarea(id, value, placeholder) {
    return '<textarea id="' + id + '" class="form-control" placeholder="' + esc(placeholder || '') + '">' + esc(value || '') + '</textarea>';
  }

  function renderInsights(ins) {
    if (!ins) return '';
    var cats = ins.category_counts || {};
    var expiry = all(ins.expiry_watch || ins.expiry_watchlist || []);
    var cards = '';
    if (Object.keys(cats).length) {
      cards += panel('Category index (Hash Table)',
        '<div class="chip-row">' + Object.keys(cats).map(function (k) { return '<span class="chip">' + esc(catLabel(k)) + ': ' + esc(cats[k]) + '</span>'; }).join('') + '</div>');
    }
    if (expiry.length) {
      cards += panel('Collection deadline watch (Insertion Sort)',
        table([{ label: 'Food', key: 'food_name', strong: true }, { label: 'Deadline', render: function (x) {
          return esc(UI.fmtDate(x.safe_collection_deadline || x.deadline || (x.expiry_epoch ? Number(x.expiry_epoch) * 1000 : null)));
        } }], expiry));
    }
    return cards ? '<div class="grid-2">' + cards + '</div>' : '';
  }

  async function setModeBadge() {
    var badge = qs('mode-badge');
    if (!badge) return;
    try {
      var cfg = await ZH.get('/api/config');
      var demo = cfg.mode === 'demo' || (currentUser && currentUser.demo);
      badge.textContent = demo ? 'Demo Mode' : 'Live Mode';
      badge.className = 'mode-tag' + (demo ? ' demo' : '');
    } catch (e) { badge.textContent = 'Offline'; badge.className = 'mode-tag demo'; }
  }

  function donationColumns(withOwner) {
    var cols = [
      { label: 'Food', render: function (d) {
          var img = d.image_url ? '<img class="thumb-mini" src="' + esc(d.image_url) + '" alt="">' : '<span class="thumb-mini thumb-mini-fallback">' + UI.icon('leaf') + '</span>';
          return '<div class="food-cell">' + img + '<div><div class="cell-strong">' + esc(d.food_name) + '</div><div class="small muted">' + esc(catLabel(d.category)) + '</div></div></div>';
        } },
      { label: 'Available', render: function (d) { return '<span class="qty-pill">' + esc(qty(d)) + ' ' + esc(d.quantity_unit || d.unit || '') + '</span>'; } },
      { label: 'City', key: 'city' },
      { label: 'Status', render: function (d) { return UI.statusPill(d.status); } },
      { label: 'Safe until', render: function (d) { return UI.fmtDateWithUrgency(d.safe_collection_deadline, d.status); } }
    ];
    if (withOwner) cols.splice(1, 0, { label: 'Owner', render: function (d) { return esc((d.donors && (d.donors.business_name || d.donors.full_name)) || d.donor_id || '-'); } });
    return cols;
  }

  function requestColumns(forDonor) {
    var cols = [
      { label: 'Food', render: function (r) { return esc((r.donations && r.donations.food_name) || r.food_name || r.donation_id || '-'); }, strong: true },
      { label: forDonor ? 'Receiver' : 'Requested', render: function (r) { return forDonor ? esc((r.receivers && r.receivers.organization_name) || r.receiver_id || '-') : esc(r.requested_quantity); } },
      { label: 'Approved', key: 'approved_quantity' },
      { label: 'Status', render: function (r) { return !forDonor && receiverAcceptedStatus(r) ? receiverApprovedStatus(r) : UI.statusPill(r.status); } },
      { label: 'Date', render: function (r) { return esc(UI.fmtDate(r.created_at)); } }
    ];
    return cols;
  }

  /* ---------------- DONOR ---------------- */

  async function donorOverview() {
    view().innerHTML = '<div id="dash-stats">' + UI.skeleton('stats') + '</div>' + UI.skeleton('table');
    try {
      var d = await ZH.get('/api/donor/dashboard');
      lastDonations = all(d.recent_donations);
      lastRequests = all(d.requests);
      var impact = donorImpact(d, lastDonations);
      view().innerHTML = statGrid([
        statCard('Total donations', d.total_donations, 'box'),
        statCard('Active', d.active_donations, 'leaf', 'color:var(--green-dark);background:rgba(40,199,141,.13)'),
        statCard('Pending requests', d.pending_requests, 'bell', 'color:var(--orange-dark);background:rgba(243,106,69,.12)'),
        statCard('Completed', d.completed_donations, 'check')
      ]) +
        impactCard(impact) +
        panel('Recent donations', table(donationColumns(), lastDonations.slice(0, 6), 'No donations posted yet.', action('Create your first donation', 'goto', 'create', 'btn-primary btn-sm')),
          { flush: true, actions: action('New donation', 'goto', 'create', 'btn-primary') }) +
        '<div id="insights"></div>';
      animateStatValues(view());
      loadInsights('insights');
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  function donorImpact(d, donations) {
    var list = all(donations);
    var completed = Number(d && d.completed_donations || 0);
    var active = Number(d && d.active_donations || 0);
    var pending = Number(d && d.pending_requests || 0);
    var totalQty = list.reduce(function (s, x) { return s + Number(x.quantity || 0); }, 0);
    var unitCounts = {};
    list.forEach(function (x) { var u = String(x.quantity_unit || x.unit || 'items').toLowerCase(); unitCounts[u] = (unitCounts[u] || 0) + Number(x.quantity || 0); });
    var topUnit = Object.keys(unitCounts).sort(function(a,b){ return unitCounts[b]-unitCounts[a]; })[0] || 'items';
    var next = list.filter(function(x){ return ['available','partially_reserved'].indexOf(x.status) >= 0 && x.safe_collection_deadline; })
      .sort(function(a,b){ return new Date(a.safe_collection_deadline) - new Date(b.safe_collection_deadline); })[0];
    return { completed: completed, active: active, pending: pending, totalQty: totalQty, topUnit: topUnit, next: next, total: Number(d && d.total_donations || list.length || 0) };
  }

  function impactCard(impact) {
    var nextText = impact.next ? ('Next pickup: <strong>' + esc(impact.next.food_name || 'Donation') + '</strong>  &middot;  ' + UI.deadlineBadge(impact.next.safe_collection_deadline, impact.next.status)) : 'No upcoming pickup deadlines. You\'re all caught up.';
    var progress = impact.total > 0 ? Math.min(100, Math.round((impact.completed / impact.total) * 100)) : 0;
    var breakdown = [
      { label: 'Available', value: impact.active, color: 'linear-gradient(90deg,#46B5B4,#28C78D)' },
      { label: 'Completed', value: impact.completed, color: 'linear-gradient(90deg,#28C78D,#7DD9B5)' },
      { label: 'Pending requests', value: impact.pending, color: 'linear-gradient(90deg,#F4C95D,#F08A5D)' }
    ];
    var max = Math.max(1, breakdown.reduce(function(m,b){ return Math.max(m, b.value); }, 0));
    return '<section class="panel impact-panel">' +
      '<div class="panel-body impact-body">' +
        '<div class="impact-copy">' +
          '<span class="eyebrow">Your impact</span>' +
          '<h3>Turning surplus into real support</h3>' +
          '<p class="muted">You\'ve listed <strong>' + esc(UI.fmtNumber(impact.totalQty)) + ' ' + esc(impact.topUnit) + '</strong> of food so far. Every safe handover helps a neighbour and keeps good food out of landfill.</p>' +
          '<div class="impact-next">' + nextText + '</div>' +
          '<div class="impact-bars">' + breakdown.map(function(b){
            return '<div class="impact-bar-row"><div class="impact-bar-label"><span>' + esc(b.label) + '</span><span>' + esc(b.value) + '</span></div><div class="impact-bar-track"><div class="impact-bar-fill" style="width:' + Math.round((b.value/max)*100) + '%;background:' + b.color + '"></div></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="impact-metrics">' +
          '<div class="impact-metric"><span class="impact-metric-value">' + esc(UI.fmtNumber(impact.completed)) + '</span><span class="impact-metric-label">Completed handovers</span></div>' +
          '<div class="impact-metric"><span class="impact-metric-value">' + esc(UI.fmtNumber(impact.active)) + '</span><span class="impact-metric-label">Active listings</span></div>' +
          '<div class="impact-metric"><span class="impact-metric-value">' + esc(UI.fmtNumber(impact.pending)) + '</span><span class="impact-metric-label">Requests awaiting you</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="impact-progress"><div class="impact-progress-head"><span>Completion progress</span><span>' + progress + '%</span></div><div class="impact-progress-track"><div class="impact-progress-bar" style="width:' + progress + '%"></div></div></div>' +
    '</section>';
  }

  function animateStatValues(scope) {
    (scope || document).querySelectorAll('.ds-value[data-count]').forEach(function (el) {
      UI.animateCount(el, Number(el.getAttribute('data-count') || '0'), 900);
    });
  }

  async function loadInsights(hostId) {
    var host = qs(hostId);
    if (!host) return;
    host.innerHTML = '<div class="loading-block"><div class="spinner"></div><span>Computing app insights in C++...</span></div>';
    try { var ins = await ZH.get('/api/app-insights'); host.innerHTML = renderInsights(ins); }
    catch (e) { host.innerHTML = panel('Data structures', '<p class="muted">Insights are unavailable: ' + esc(e.message) + '</p>'); }
  }

function createDonationForm() {
    uploadedImageUrl = '';
    view().innerHTML =
      '<form id="create-donation-form" class="donation-form">' +
        panel('Create a donation',
          '<div class="form-stepper">' +
            '<div class="form-step-pill is-active" data-step-pill="1"><span class="num">1</span><span>Food details</span></div>' +
            '<div class="form-step-pill" data-step-pill="2"><span class="num">2</span><span>Pickup &amp; safety</span></div>' +
            '<div class="form-step-pill" data-step-pill="3"><span class="num">3</span><span>Review &amp; publish</span></div>' +
          '</div>' +
          '<div class="form-step is-active" data-step="1">' +
            '<div class="form-grid">' +
              field('Food name *', input('f-name', 'text', '', 'e.g. Cooked rice and curry')) +
              field('Category *', select('f-category', CATEGORIES, 'Cooked meals')) +
              field('Quantity *', input('f-qty', 'number', '1', 'e.g. 5', 'min="0.1" step="0.1"')) +
              field('Unit', select('f-unit', [['kg', 'Kilograms'], ['litres', 'Litres'], ['pieces', 'Pieces'], ['boxes', 'Boxes'], ['servings', 'Servings']], 'kg')) +
              field('Condition', select('f-condition', CONDITIONS, CONDITIONS[1])) +
              field('Preparation date/time', input('f-prep', 'datetime-local', '', '', '')) +
              field('Description', textarea('f-description', '', 'Describe the food, packaging and any important details'), true) +
              field('Food photo', '<input id="f-photo" class="form-control" type="file" accept="image/*">' +
                '<div class="form-actions" style="margin-top:8px">' + action('Upload photo', 'upload-photo', '', 'btn-outline btn-sm') +
                '<span class="small muted" id="photo-status">Optional. Max 5 MB.</span></div><div class="photo-preview" id="photo-preview"><img id="photo-preview-img" alt="Selected food photo preview"></div>', true) +
            '</div>' +
          '</div>' +
          '<div class="form-step" data-step="2">' +
            '<div class="form-grid">' +
              field('Safe collection deadline *', input('f-deadline', 'datetime-local', isoLocal(24)), '', '') +
              field('Preferred pickup time', input('f-pickup-time', 'datetime-local', isoLocal(20)), '', '') +
              field('City *', input('f-city', 'text', currentUser.city || '', 'e.g. Islamabad')) +
              field('Pickup address *', input('f-address', 'text', currentUser.address || '', 'Street, landmark, area'), true) +
              field('Allergen information', input('f-allergens', 'text', '', 'e.g. Contains nuts')) +
              field('Storage requirements', input('f-storage', 'text', '', 'e.g. Keep refrigerated')) +
              field('Special pickup instructions', textarea('f-instructions', '', 'Where to meet, who to ask for, timing notes'), true) +
              '<div class="field full checkbox-field"><input id="f-vegetarian" type="checkbox"><label for="f-vegetarian">Vegetarian</label></div>' +
              '<div class="field full checkbox-field"><input id="f-safety" type="checkbox"><label for="f-safety">I confirm this food is safe to consume and was handled hygienically. *</label></div>' +
            '</div>' +
            '<div class="trust-row" style="margin-top:14px"><span class="trust-badge">' + UI.icon('shield') + ' Safety confirmed before publishing</span><span class="trust-badge">' + UI.icon('clock') + ' Clear pickup deadline</span></div>' +
          '</div>' +
          '<div class="form-step" data-step="3">' +
            '<p class="muted" style="margin-bottom:14px">Review your donation before publishing. You can go back to make changes.</p>' +
            '<div class="review-grid" id="donation-review"></div>' +
          '</div>' +
          '<div class="form-nav">' +
            '<button type="button" class="btn btn-outline" data-action="goto" data-id="donations">Cancel</button>' +
            '<div class="form-nav-right">' +
              '<button type="button" class="btn btn-outline" id="donation-prev" style="display:none">Back</button>' +
              '<button type="button" class="btn btn-primary" id="donation-next">Continue</button>' +
              '<button type="submit" class="btn btn-primary" id="donation-submit" style="display:none">Publish Donation</button>' +
            '</div>' +
          '</div>',
        { sub: 'Share safe surplus food in a few simple steps.' }) +
      '</form>';
    qs('create-donation-form').onsubmit = submitDonation;
    initDonationFormStepper();
    bindActions(view());
  }function initDonationFormStepper() {
    var step = 1;
    var total = 3;
    var prev = qs('donation-prev');
    var next = qs('donation-next');
    var submit = qs('donation-submit');
    var form = qs('create-donation-form');
    if (!form || !prev || !next || !submit) return;

    function showStep(n) {
      step = n;
      view().querySelectorAll('[data-step]').forEach(function (el) {
        el.classList.toggle('is-active', Number(el.getAttribute('data-step')) === step);
      });
      view().querySelectorAll('[data-step-pill]').forEach(function (el) {
        var s = Number(el.getAttribute('data-step-pill'));
        el.classList.toggle('is-active', s === step);
        el.classList.toggle('is-done', s < step);
      });
      prev.style.display = step > 1 ? '' : 'none';
      next.style.display = step < total ? '' : 'none';
      submit.style.display = step === total ? '' : 'none';
      if (step === 3) renderDonationReview();
      // keep the form in view when moving between steps on smaller screens
      if (form && typeof form.scrollIntoView === 'function') {
        var rect = form.getBoundingClientRect();
        if (rect.top < 80 || rect.bottom > window.innerHeight) {
          try { form.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth', block: 'start' }); } catch (e) { form.scrollIntoView(); }
        }
      }
    }

    function clearMsg() {
      var g = qs('global-msg');
      if (g) { g.classList.add('hidden'); g.textContent = ''; g.className = 'message hidden'; }
    }

    function validateStep(n) {
      if (n === 1) {
        var name = UI.val('f-name');
        var q = parseFloat(UI.val('f-qty'));
        if (!name) { showGlobal('Enter a food name.', 'error'); return false; }
        if (!(q > 0)) { showGlobal('Quantity must be greater than zero.', 'error'); return false; }
        return true;
      }
      if (n === 2) {
        var deadline = UI.val('f-deadline');
        var prep = UI.val('f-prep');
        var pickup = UI.val('f-pickup-time');
        if (!deadline || new Date(deadline).getTime() <= Date.now()) { showGlobal('Choose a future collection deadline.', 'error'); return false; }
        if (prep && new Date(prep).getTime() >= new Date(deadline).getTime()) { showGlobal('Preparation time must be before the deadline.', 'error'); return false; }
        if (pickup && new Date(pickup).getTime() > new Date(deadline).getTime()) { showGlobal('Pickup time must be before the deadline.', 'error'); return false; }
        if (!UI.val('f-city') || !UI.val('f-address')) { showGlobal('City and pickup address are required.', 'error'); return false; }
        if (!UI.checked('f-safety')) { showGlobal('Please confirm food safety.', 'error'); return false; }
        return true;
      }
      return true;
    }

    function renderDonationReview() {
      var host = qs('donation-review');
      if (!host) return;
      var items = [
        ['Food name', UI.val('f-name')],
        ['Category', catLabel(UI.val('f-category'))],
        ['Quantity', (UI.val('f-qty') || '-') + ' ' + (UI.val('f-unit') || '')],
        ['Condition', UI.val('f-condition') || '-'],
        ['Preparation time', UI.val('f-prep') ? UI.fmtDate(UI.val('f-prep')) : 'Not specified'],
        ['Safe collection deadline', UI.val('f-deadline') ? UI.fmtDate(UI.val('f-deadline')) : '-'],
        ['Preferred pickup time', UI.val('f-pickup-time') ? UI.fmtDate(UI.val('f-pickup-time')) : 'Not specified'],
        ['City', UI.val('f-city') || '-'],
        ['Pickup address', UI.val('f-address') || '-'],
        ['Allergens', UI.val('f-allergens') || 'None specified'],
        ['Storage', UI.val('f-storage') || 'Not specified'],
        ['Instructions', UI.val('f-instructions') || 'None'],
        ['Photo', uploadedImageUrl ? 'Uploaded' : ((qs('f-photo') && qs('f-photo').files && qs('f-photo').files[0]) ? 'Selected (not uploaded yet)' : 'No photo uploaded')]
      ];
      host.innerHTML = items.map(function (it) {
        var full = (it[0] === 'Pickup address' || it[0] === 'Instructions' || it[0] === 'Description');
        return '<div class="review-item' + (full ? ' full' : '') + '"><span class="k">' + esc(it[0]) + '</span><div class="v">' + esc(String(it[1])) + '</div></div>';
      }).join('');
    }

    prev.addEventListener('click', function () {
      if (step > 1) { clearMsg(); showStep(step - 1); }
    });
    next.addEventListener('click', function () {
      if (validateStep(step)) { clearMsg(); showStep(step + 1); }
    });

    // Prevent accidental Enter-submit on steps 1-2 (except textarea). Enter triggers Continue instead.
    form.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'textarea') return;
      if (step < total) {
        ev.preventDefault();
        next.click();
      }
      // On step 3, allow normal submit behavior (button/Enter submits the form)
    });

    // Photo preview (UI only)
    var photoInput = qs('f-photo');
    if (photoInput) {
      photoInput.addEventListener('change', function () {
        var file = photoInput.files && photoInput.files[0];
        var wrap = qs('photo-preview');
        var img = qs('photo-preview-img');
        if (!wrap || !img) return;
        if (!file) { wrap.classList.remove('has-image'); img.removeAttribute('src'); return; }
        var reader = new FileReader();
        reader.onload = function (ev) { img.src = String(ev.target && ev.target.result || ''); wrap.classList.add('has-image'); };
        reader.readAsDataURL(file);
      });
    }

    showStep(1);
  }  async function submitDonation(e) {
    e.preventDefault();
    if (donationSubmitInFlight) return; // prevent duplicate submissions while request is processing
    showGlobal('', 'info'); qs('global-msg').classList.add('hidden');
    var name = UI.val('f-name'), q = parseFloat(UI.val('f-qty'));
    var deadline = UI.val('f-deadline'), prep = UI.val('f-prep'), pickup = UI.val('f-pickup-time');
    if (!name) return showGlobal('Enter a food name.', 'error');
    if (!(q > 0)) return showGlobal('Quantity must be greater than zero.', 'error');
    if (!deadline || new Date(deadline).getTime() <= Date.now()) return showGlobal('Choose a future collection deadline.', 'error');
    if (prep && new Date(prep).getTime() >= new Date(deadline).getTime()) return showGlobal('Preparation time must be before the deadline.', 'error');
    if (pickup && new Date(pickup).getTime() > new Date(deadline).getTime()) return showGlobal('Pickup time must be before the deadline.', 'error');
    if (!UI.val('f-city') || !UI.val('f-address')) return showGlobal('City and pickup address are required.', 'error');
    if (!UI.checked('f-safety')) return showGlobal('Please confirm food safety.', 'error');
    var body = {
      food_name: name, category: UI.val('f-category'), food_condition: UI.val('f-condition'),
      quantity: q, quantity_unit: UI.val('f-unit'), description: UI.val('f-description'),
      preparation_time: toIso(prep), safe_collection_deadline: toIso(deadline), pickup_time: toIso(pickup),
      pickup_address: UI.val('f-address'), city: UI.val('f-city'),
      allergen_information: UI.val('f-allergens'), storage_requirements: UI.val('f-storage'),
      instructions: UI.val('f-instructions'), is_vegetarian: UI.checked('f-vegetarian'),
      image_url: uploadedImageUrl, food_safety_confirmed: true
    };
    var btn = e.target.querySelector('[type="submit"]');
    donationSubmitInFlight = true;
    btn.disabled = true; btn.textContent = 'Publishing...';
    try {
      var created = await ZH.post('/api/donations', body);
      // Trigger celebration ONLY after Supabase/API confirms the donation was saved successfully
      if (created && (created.id || created.food_name)) {
        celebrateSuccessfulDonation(created);
      } else {
        // Defensive: treat a truthy/returned response as success, but still be safe
        celebrateSuccessfulDonation(body);
      }
      UI.toast('Your donation is now visible to receivers.', 'success', 'Donation published');
      location.hash = '#/donor/donations';
    } catch (err) {
      // No confetti on failure
      showGlobal(err.message, 'error');
    } finally {
      donationSubmitInFlight = false;
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = 'Publish Donation'; }
    }
  }

  async function uploadPhoto() {
    var input = qs('f-photo'), status = qs('photo-status');
    if (!input || !input.files || !input.files[0]) return showGlobal('Choose a photo first.', 'error');
    var file = input.files[0];
    if (file.size > 5 * 1024 * 1024) return showGlobal('Photo must be 5 MB or smaller.', 'error');
    status.textContent = 'Uploading...';
    try {
      var dataUrl = await new Promise(function (resolve, reject) {
        var reader = new FileReader(); reader.onload = function () { resolve(reader.result); }; reader.onerror = reject; reader.readAsDataURL(file);
      });
      var r = await ZH.post('/api/upload', { file_name: file.name, content_type: file.type, base64: dataUrl.split(',')[1] });
      uploadedImageUrl = r.url || '';
      status.textContent = r.demo ? 'Demo upload complete (not stored live).' : 'Photo uploaded.';
      UI.toast(r.demo ? 'Demo upload only.' : 'Photo uploaded.', 'success', 'Image ready');
    } catch (e) { status.textContent = 'Upload failed.'; showGlobal(e.message, 'error'); }
  }

  function donorFab() {
    return '<button class="btn btn-primary mobile-fab" data-action="goto" data-id="create" aria-label="Create new donation">' + UI.icon('plus') + ' New Donation</button>';
  }

  function requestCollectionTime(r) {
    var d = r && r.donations ? r.donations : {};
    var raw = r.preferred_collection_time || r.pickup_time || d.pickup_time || d.safe_collection_deadline || r.safe_collection_deadline || r.updated_at;
    return raw ? UI.fmtDate(raw) : 'the scheduled pickup time';
  }
  function receiverAcceptedStatus(r) {
    return ['approved', 'ready_for_collection', 'ready'].indexOf(String(r && r.status || '').toLowerCase()) >= 0;
  }
  function receiverApprovedStatus(r) {
    return '<div class="request-accepted-inline">' + UI.statusPill(r.status) +
      '<span class="request-accepted-time">' + esc(requestCollectionTime(r)) + '</span></div>';
  }
  function receiverAcceptanceNotice(reqs) {
    var accepted = all(reqs).filter(receiverAcceptedStatus)
      .sort(function (a, b) { return new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0); });
    if (!accepted.length) return '';
    var r = accepted[0];
    var food = esc((r.donations && r.donations.food_name) || r.food_name || 'your requested food');
    var when = esc(requestCollectionTime(r));
    var where = esc((r.donations && (r.donations.pickup_address || r.donations.city)) || r.pickup_address || r.city || '');
    var qty = (r.approved_quantity != null && r.approved_quantity !== '') ? ' &middot; <strong>' + esc(r.approved_quantity) + ' approved</strong>' : '';
    var more = accepted.length > 1 ? '<span class="acceptance-more">+' + (accepted.length - 1) + ' more accepted request(s)</span>' : '';
    return '<div class="acceptance-notice" role="status">' +
      '<span class="acceptance-icon" aria-hidden="true">' + UI.icon('check') + '</span>' +
      '<div class="acceptance-body">' +
        '<div class="acceptance-heading"><h3>Food Request Accepted!</h3><span class="badge badge-success acceptance-badge">Approved</span></div>' +
        '<p class="acceptance-message">Good news! The donor has accepted your food request. Please collect your food at the scheduled time.</p>' +
        '<div class="acceptance-details">' +
          '<span class="acceptance-detail">' + food + qty + '</span>' +
          '<span class="acceptance-detail">Collection: <strong>' + when + '</strong></span>' +
          (where ? '<span class="acceptance-detail">Location: <strong>' + where + '</strong></span>' : '') +
          more +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function donationTimeline(status) {
    var s = String(status || '').toLowerCase();
    if (['rejected', 'cancelled', 'expired', 'withdrawn'].indexOf(s) >= 0) {
      return '<div class="trust-row"><span class="trust-badge warn">' + UI.icon('clock') + ' Status: ' + esc(UI.statusLabel(s)) + '</span></div>';
    }
    var steps = [
      { key: 'listed', label: 'Listed', sub: 'Donation published' },
      { key: 'requested', label: 'Requested', sub: 'Receiver interest' },
      { key: 'approved', label: 'Approved', sub: 'Pickup arranged' },
      { key: 'completed', label: 'Collected', sub: 'Handover done' }
    ];
    var idx = 0;
    if (s === 'pending' || s === 'partially_reserved') idx = 1;
    if (s === 'approved' || s === 'ready_for_collection') idx = 2;
    if (s === 'collected' || s === 'completed') idx = 3;
    return '<div class="timeline" aria-label="Donation progress">' + steps.map(function (st, i) {
      var cls = i < idx ? 'is-done' : (i === idx ? 'is-current' : '');
      var dot = i < idx ? UI.icon('check') : String(i + 1);
      return '<div class="timeline-step ' + cls + '"><div class="timeline-dot">' + dot + '</div><span class="timeline-label">' + esc(st.label) + '</span><span class="timeline-sub">' + esc(st.sub) + '</span></div>';
    }).join('') + '</div>';
  }

  async function donorDonations() {
    view().innerHTML = UI.skeleton('table');
    try {
      var d = all(await ZH.get('/api/donations/my'));
      lastDonations = d;
      var cols = donationColumns().concat([{ label: 'Action', render: function (row) {
        var out = [];
        if (['available', 'partially_reserved'].indexOf(row.status) >= 0) out.push(action('Edit', 'edit-donation', row.id, 'btn-outline'));
        if (row.status !== 'completed') out.push(action('Delete', 'delete-donation', row.id, 'btn-outline'));
        return out.length ? actionsHtml(out) : '<span class="muted small">-</span>';
      } }]);
      view().innerHTML = panel('All donations', table(cols, d, 'You have not posted any donations yet.', action('Create your first donation', 'goto', 'create', 'btn-primary btn-sm')), {
        flush: true,
        sub: 'Newly published donations appear here immediately.',
        actions: action('New donation', 'goto', 'create', 'btn-primary')
      }) + donorFab();
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  async function donorStatus() {
    view().innerHTML = UI.skeleton('stats') + UI.skeleton('table');
    try {
      var d = all(await ZH.get('/api/donations/my'));
      var counts = {};
      d.forEach(function (x) { counts[x.status || 'unknown'] = (counts[x.status || 'unknown'] || 0) + 1; });
      var latest = d[0];
      var timelinePanel = latest ? panel('Latest donation progress', '<div style="margin-bottom:10px"><strong>' + esc(latest.food_name || 'Donation') + '</strong> <span class="muted small"> &middot;  ' + esc(UI.statusLabel(latest.status)) + '</span></div>' + donationTimeline(latest.status), { sub: 'A quick view of where your most recent donation stands.' }) : '';
      view().innerHTML = statGrid(Object.keys(counts).map(function (k) {
        return statCard(k.replace(/_/g, ' '), counts[k], UI.statusIconName(k));
      })) + timelinePanel + panel('Live status', table(donationColumns(), d, 'No donations to track.', action('Create a donation', 'goto', 'create', 'btn-primary btn-sm')), { flush: true }) + donorFab();
      animateStatValues(view());
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  async function donorRequests() {
    view().innerHTML = '<div class="loading-block"><div class="spinner"></div><span>Loading incoming requests...</span></div>';
    try {
      var d = await ZH.get('/api/donor/dashboard');
      lastRequests = all(d.requests);
      var cols = requestColumns(true).concat([{ label: 'Action', render: function (r) {
        if (r.status !== 'pending') return '<span class="muted small">Reviewed</span>';
        return actionsHtml([action('Approve', 'approve-request', r.id, 'btn-primary'), action('Reject', 'reject-request', r.id, 'btn-outline')]);
      } }]);
      view().innerHTML = panel('Requests from receivers', table(cols, lastRequests, 'No incoming requests yet.'), {
        flush: true, sub: 'Approve only when the food is still safe and available'
      });
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  async function donorHistory() {
    view().innerHTML = UI.skeleton('table');
    try {
      var d = all(await ZH.get('/api/donations/my'));
      lastDonations = d;
      var cols = donationColumns().concat([{ label: 'Action', render: function (row) {
        var out = [];
        if (['available', 'partially_reserved'].indexOf(row.status) >= 0) out.push(action('Edit', 'edit-donation', row.id, 'btn-outline'));
        if (row.status !== 'completed') out.push(action('Delete', 'delete-donation', row.id, 'btn-outline'));
        return out.length ? actionsHtml(out) : '<span class="muted small">-</span>';
      } }]);
      view().innerHTML = panel('Donation history', table(cols, d, 'No donation history yet. Publish a donation to see it here.', action('Publish a donation', 'goto', 'create', 'btn-primary btn-sm')), {
        flush: true,
        sub: 'Every donation you publish is listed here.',
        actions: action('New donation', 'goto', 'create', 'btn-primary')
      }) + donorFab();
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  function editDonationModal(id) {
    var d = lastDonations.filter(function (x) { return x.id === id; })[0];
    if (!d) return showGlobal('Donation not found in the current list.', 'error');
    var body = '<div class="form-grid">' +
      field('Food name', input('e-name', 'text', d.food_name)) +
      field('Quantity', input('e-qty', 'number', qty(d), '', 'min="0.1" step="0.1"')) +
      field('Unit', select('e-unit', ['kg', 'litres', 'pieces', 'boxes', 'servings'], d.quantity_unit || d.unit)) +
      field('City', input('e-city', 'text', d.city)) +
      field('Deadline', input('e-deadline', 'datetime-local', d.safe_collection_deadline ? toIso(d.safe_collection_deadline).slice(0, 16) : '')) +
      field('Status', select('e-status', ['available', 'partially_reserved', 'withdrawn', 'completed'], d.status)) +
      field('Pickup address', input('e-address', 'text', d.pickup_address || d.address), true) +
      '</div>';
    var foot = openModal('Edit donation', body, [
      { id: 'app-modal-close-btn', label: 'Cancel', cls: 'btn-outline' },
      { id: 'app-modal-save', label: 'Save changes', cls: 'btn-primary' }
    ]);
    qs('app-modal-close-btn').onclick = closeModal;
    foot.querySelector('#app-modal-save').onclick = async function () {
      var q = parseFloat(UI.val('e-qty'));
      if (!(q > 0)) return showGlobal('Quantity must be positive.', 'error');
      try {
        await ZH.put('/api/donations/' + encodeURIComponent(id), {
          food_name: UI.val('e-name'), quantity: q, quantity_unit: UI.val('e-unit'), city: UI.val('e-city'),
          safe_collection_deadline: toIso(UI.val('e-deadline')), status: UI.val('e-status'), pickup_address: UI.val('e-address')
        });
        closeModal(); UI.toast('Donation updated.', 'success', 'Saved'); loadCurrent();
      } catch (e) { showGlobal(e.message, 'error'); }
    };
  }

  function approveRequestModal(id) {
    var r = lastRequests.filter(function (x) { return x.id === id; })[0] || {};
    var max = r.requested_quantity || 1;
    var body = '<p class="muted">Approve up to the requested quantity. The C++ API and database reserve stock atomically.</p>' +
      field('Approved quantity', input('approve-qty', 'number', max, '', 'min="0.1" max="' + max + '" step="0.1"'));
    var foot = openModal('Approve request', body, [
      { id: 'app-modal-close-btn', label: 'Cancel', cls: 'btn-outline' },
      { id: 'app-modal-save', label: 'Approve request', cls: 'btn-primary' }
    ]);
    qs('app-modal-close-btn').onclick = closeModal;
    foot.querySelector('#app-modal-save').onclick = async function () {
      var q = parseFloat(UI.val('approve-qty'));
      if (!(q > 0) || q > max) return showGlobal('Approved quantity must be positive and no more than requested.', 'error');
      try {
        await ZH.put('/api/requests/' + encodeURIComponent(id) + '/approve', { approved_quantity: q });
        closeModal(); UI.toast('Request approved.', 'success', 'Done'); loadCurrent();
      } catch (e) { showGlobal(e.message, 'error'); }
    };
  }

  /* ---------------- RECEIVER ---------------- */

  function receiverDetailsPanel(profile) {
    var r = profile || {};
    return panel('Receiver details', '<div class="form-grid">' +
      field('Organisation', '<input class="form-control" value="' + esc(r.organization_name || r.full_name || '') + '" readonly>') +
      field('Contact person', '<input class="form-control" value="' + esc(r.contact_person || r.full_name || '') + '" readonly>') +
      field('Receiver type', '<input class="form-control" value="' + esc(r.receiver_type || '') + '" readonly>') +
      field('People served', '<input class="form-control" value="' + esc(r.people_served || 0) + '" readonly>') +
      field('Email', '<input class="form-control" value="' + esc(r.email || '') + '" readonly>') +
      field('Phone', '<input class="form-control" value="' + esc(r.phone || '') + '" readonly>') +
      field('City', '<input class="form-control" value="' + esc(r.city || '') + '" readonly>') +
      field('Verification', '<input class="form-control" value="' + esc(r.verification_status || 'pending') + '" readonly>') +
      field('Address', '<input class="form-control" value="' + esc(r.address || '') + '" readonly>', true) +
      field('About the organisation', '<textarea class="form-control" rows="2" readonly>' + esc(r.description || '') + '</textarea>', true) +
      '</div>', { sub: 'Your registered receiver profile' });
  }

  async function receiverOverview() {
    view().innerHTML = (UI.skeleton ? (UI.skeleton('stats') + UI.skeleton('cards')) : (statGrid([statCard('Loading', '...'), statCard('Loading', '...'), statCard('Loading', '...'), statCard('Loading', '...')]) +
      '<div class="loading-block"><div class="spinner"></div><span>Loading receiver dashboard...</span></div>'));
    try {
      // Always pull live donations + requests so counts refresh every time the overview loads.
      var results = await Promise.allSettled([
        ZH.get('/api/receiver/dashboard'),
        ZH.get('/api/donations'),
        ZH.get('/api/requests/my')
      ]);
      var d = results[0].status === 'fulfilled' ? (results[0].value || {}) : {};
      if (results[0].status !== 'fulfilled' && results[1].status !== 'fulfilled' && results[2].status !== 'fulfilled') {
        throw (results[0].reason || results[1].reason || results[2].reason || new Error('Unable to load dashboard'));
      }

      var availableList = results[1].status === 'fulfilled'
        ? all(results[1].value)
        : all(d.available_donations_list || d.available || []);
      lastDonations = availableList;

      var reqs = results[2].status === 'fulfilled'
        ? all(results[2].value)
        : all(d.requests || []);
      lastRequests = reqs;

      var availableCount = availableList.length;
      var submittedCount = reqs.length;
      var approvedCount = reqs.filter(function (r) { return ['approved', 'ready_for_collection', 'ready'].indexOf(String(r.status || '').toLowerCase()) >= 0; }).length;
      var collectedCount = reqs.filter(function (r) { return ['collected', 'completed'].indexOf(String(r.status || '').toLowerCase()) >= 0; }).length;

      // Fall back to dashboard counts only when the live source for that metric was unavailable.
      if (results[1].status !== 'fulfilled' && d.available_donations != null && !Array.isArray(d.available_donations)) {
        availableCount = Number(d.available_donations) || 0;
      }
      if (results[2].status !== 'fulfilled') {
        submittedCount = d.submitted_requests != null ? d.submitted_requests : (d.total_requests != null ? d.total_requests : submittedCount);
        approvedCount = d.approved_requests != null ? d.approved_requests : approvedCount;
        collectedCount = d.completed_collections != null ? d.completed_collections : (d.collected_requests != null ? d.collected_requests : collectedCount);
      }

      var receiverProfile = d.receiver_details || currentUser || {};
      var acceptanceNotice = receiverAcceptanceNotice(reqs);
      view().innerHTML = acceptanceNotice + statGrid([
        statCard('Available food', availableCount, 'leaf', 'color:var(--green-dark);background:rgba(40,199,141,.13)'),
        statCard('Submitted requests', submittedCount, 'bell'),
        statCard('Approved', approvedCount, 'check', 'color:var(--orange-dark);background:rgba(243,106,69,.12)'),
        statCard('Collections', collectedCount, 'box')
      ]) + receiverDetailsPanel(receiverProfile) +
        panel('Available food from donors', (availableList.length
          ? '<div class="item-grid">' + availableList.slice(0, 6).map(function (food) {
              var img = food.image_url ? '<img src="' + esc(food.image_url) + '" alt="Photo of ' + esc(food.food_name || 'donated food') + '" width="600" height="300" loading="lazy">' : '<div style="height:150px;display:grid;place-items:center;color:var(--teal);background:linear-gradient(135deg,rgba(70,181,180,.08),rgba(40,199,141,.08))">' + UI.icon('leaf') + '</div>';
              return '<article class="item-card">' + img + '<div class="item-body">' +
                '<div style="display:flex;gap:8px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><h4 style="margin:0">' + esc(food.food_name) + '</h4>' + (food.is_vegetarian ? '<span class="badge badge-success">Veg</span>' : '') + '</div>' +
                '<p class="muted small">' + esc(catLabel(food.category)) + ' &middot; ' + esc(food.city || '-') + '</p>' +
                '<p><strong>' + esc(qty(food)) + ' ' + esc(food.quantity_unit || food.unit || '') + '</strong> available</p>' +
                '<div style="margin:8px 0">' + UI.deadlineBadge(food.safe_collection_deadline, food.status) + '</div>' +
                '<p class="small muted">' + UI.icon('clock') + ' Safe until ' + esc(UI.fmtDate(food.safe_collection_deadline)) + '</p>' +
                '<div class="item-actions">' + action('Request food', 'request-donation', food.id, 'btn-primary btn-sm') + '</div>' +
                '</div></article>';
            }).join('') + '</div>'
          : '<div class="empty-state empty-state-rich"><div class="empty-illus" aria-hidden="true">' + UI.icon('leaf') + '</div><strong>No food available right now</strong><span>When donors publish food, it will appear here. Refresh this page any time to see new listings.</span></div>'),
        { sub: 'Live listings published by donors', actions: action('Browse all food', 'goto', 'browse', 'btn-primary') }) +
        panel('Recent requests', table(requestColumns(false), lastRequests.slice(0, 6), 'No requests yet. Browse food to get started.'), { flush: true, actions: action('View all requests', 'goto', 'requests', 'btn-outline') }) +
        '<div id="insights"></div>';
      bindActions(view());
      animateStatValues(view());
      loadInsights('insights');
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  function browseForm() {
    return '<div class="panel"><div class="panel-body"><div class="filter-bar">' +
      '<div class="field wide"><label>Search food</label>' + input('bf-search', 'search', '', 'Name, category or city') + '</div>' +
      '<div class="field"><label>Category</label>' + select('bf-category', [['', 'All categories']].concat(CATEGORIES)) + '</div>' +
      '<div class="field"><label>City</label>' + input('bf-city', 'text', currentUser.city || '', 'Any city') + '</div>' +
      '<div class="field"><label>Minimum quantity</label>' + input('bf-min', 'number', '', '0', 'min="0" step="0.5"') + '</div>' +
      '<div class="field"><label>Before expiry</label>' + input('bf-expiry', 'date', '', 'Any date') + '</div>' +
      '<button class="btn btn-primary" data-action="apply-filters">Apply</button>' +
      '</div>' +
      '<div class="filter-chips" aria-label="Quick filters">' +
        '<button type="button" class="chip" data-chip="all">All</button>' +
        '<button type="button" class="chip" data-chip="veg">Vegetarian</button>' +
        '<button type="button" class="chip" data-chip="soon">Expiring soon</button>' +
        '<button type="button" class="chip" data-chip="cooked">Cooked meals</button>' +
        '<button type="button" class="chip" data-chip="bakery">Bakery</button>' +
      '</div>' +
      '<div class="form-actions" style="margin-top:14px">' +
      action('Clear filters', 'reset-filters', '', 'btn-ghost') +
      action('Show smart recommendations', 'recommend', '', 'btn-outline') + '</div></div></div>';
  }

  async function receiverBrowse() {
    view().innerHTML = browseForm() + '<div id="browse-results">' + UI.skeleton('cards') + '</div>';
    bindActions(view());
    try {
      lastDonations = all(await ZH.get('/api/donations'));
      renderBrowse(lastDonations);
      bindFilterChips();
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(qs('browse-results'), e.message); }
  }

  function bindFilterChips() {
    var chips = view().querySelectorAll('[data-chip]');
    if (!chips.length) return;
    function setActive(name) { chips.forEach(function(c){ c.classList.toggle('is-active', c.getAttribute('data-chip')===name); }); }
    setActive('all');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var kind = chip.getAttribute('data-chip');
        setActive(kind);
        var search = qs('bf-search'), cat = qs('bf-category'), expiry = qs('bf-expiry'), minq = qs('bf-min');
        if (kind === 'all') { if(search) search.value=''; if(cat) cat.value=''; if(expiry) expiry.value=''; if(minq) minq.value=''; renderBrowse(lastDonations); return; }
        if (kind === 'veg') { if(search) search.value=''; if(cat) cat.value=''; if(expiry) expiry.value=''; if(minq) minq.value=''; renderBrowse(lastDonations.filter(function(d){ return !!d.is_vegetarian; })); return; }
        if (kind === 'soon') { if(search) search.value=''; if(cat) cat.value=''; if(expiry) expiry.value=''; if(minq) minq.value=''; renderBrowse(lastDonations.filter(function(d){ var t=new Date(d.safe_collection_deadline).getTime(); return !isNaN(t) && t>Date.now() && (t-Date.now()) <= 6*3600000; })); return; }
        if (kind === 'cooked') { if(search) search.value=''; if(cat) cat.value='Cooked meals'; if(expiry) expiry.value=''; if(minq) minq.value=''; applyFilters(); return; }
        if (kind === 'bakery') { if(search) search.value=''; if(cat) cat.value='Bakery items'; if(expiry) expiry.value=''; if(minq) minq.value=''; applyFilters(); return; }
      });
    });
  }

  function renderBrowse(items) {
    var host = qs('browse-results');
    if (!host) return;
    host.innerHTML = items.length
      ? '<div class="item-grid">' + items.map(function (d) {
        var img = d.image_url ? '<img src="' + esc(d.image_url) + '" alt="Photo of ' + esc(d.food_name || 'donated food') + '" width="600" height="300" loading="lazy">' : '<div style="height:150px;display:grid;place-items:center;color:var(--teal)">' + UI.icon('leaf') + '</div>';
        return '<article class="item-card">' + img + '<div class="item-body">' +
          '<h4>' + esc(d.food_name) + (d.match_score ? ' <span class="badge badge-success">Match ' + Number(d.match_score).toFixed(2) + '</span>' : '') + '</h4>' +
          '<p>' + esc(catLabel(d.category)) + ' - ' + esc(d.city || '-') + '</p>' +
          '<p><strong>' + esc(qty(d)) + ' ' + esc(d.quantity_unit || d.unit || '') + '</strong> available</p>' +
          '<p class="small">' + UI.icon('clock') + ' ' + esc(UI.fmtDate(d.safe_collection_deadline)) + '</p>' +
          (d.pickup_address ? '<p class="small muted">Pickup: ' + esc(d.pickup_address) + '</p>' : '') +
          '<div class="item-actions">' + action('Request food', 'request-donation', d.id, 'btn-primary btn-sm') + '</div>' +
          '</div></article>';
      }).join('') + '</div>'
      : '<div class="panel"><div class="empty-state">' + UI.icon('box') + '<strong>No matching food right now</strong><span>Try clearing filters or check back later.</span></div></div>';
    bindActions(host);
  }

  function applyFilters() {
    var term = UI.val('bf-search').toLowerCase();
    var cat = UI.val('bf-category'), city = UI.val('bf-city').toLowerCase();
    var min = parseFloat(UI.val('bf-min') || '0');
    var expiry = UI.val('bf-expiry');
    var out = lastDonations.filter(function (d) {
      if (term && [d.food_name, d.category, d.city, d.description].join(' ').toLowerCase().indexOf(term) < 0) return false;
      if (cat && d.category !== cat) return false;
      if (city && String(d.city || '').toLowerCase().indexOf(city) < 0) return false;
      if (min && Number(qty(d)) < min) return false;
      if (expiry && d.safe_collection_deadline && new Date(d.safe_collection_deadline) > new Date(expiry + 'T23:59:59')) return false;
      return true;
    });
    renderBrowse(out);
  }

  async function recommendations() {
    var host = qs('browse-results');
    UI.loading(host, 'Ranking donations with the C++ matching engine...');
    try {
      var r = await ZH.get('/api/recommendations?category=' + encodeURIComponent(UI.val('bf-category')) +
        '&city=' + encodeURIComponent(UI.val('bf-city')) + '&quantity=' + encodeURIComponent(UI.val('bf-min') || '0'));
      lastDonations = all(r.recommendations);
      renderBrowse(lastDonations);
      UI.toast(r.algorithm || 'Ranked by C++ score.', 'success', 'Recommendations ready');
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(host, e.message); }
  }

  function requestModal(id) {
    var d = lastDonations.filter(function (x) { return x.id === id; })[0] || {};
    var max = Number(qty(d)) || 1;
    var body = '<p class="muted">' + esc(d.food_name || 'Food') + ' - up to <strong>' + esc(max) + ' ' + esc(d.quantity_unit || '') + '</strong> available.</p>' +
      '<div class="form-grid">' +
      field('Quantity needed *', input('r-qty', 'number', max, '', 'min="0.1" max="' + max + '" step="0.1"')) +
      field('Preferred collection time', input('r-time', 'datetime-local', isoLocal(6))) +
      field('Message to donor', textarea('r-message', '', 'Introduce your organisation and collection plan'), true) +
      '</div>';
    var foot = openModal('Request this food', body, [
      { id: 'app-modal-close-btn', label: 'Cancel', cls: 'btn-outline' },
      { id: 'app-modal-save', label: 'Submit request', cls: 'btn-primary' }
    ]);
    qs('app-modal-close-btn').onclick = closeModal;
    foot.querySelector('#app-modal-save').onclick = async function () {
      var q = parseFloat(UI.val('r-qty'));
      if (!(q > 0) || q > max) return showGlobal('Enter a quantity greater than 0 and no more than available.', 'error');
      try {
        await ZH.post('/api/requests', {
          donation_id: id, requested_quantity: q, message: UI.val('r-message'),
          preferred_collection_time: toIso(UI.val('r-time'))
        });
        closeModal(); UI.toast('Request sent to the donor.', 'success', 'Request submitted'); loadCurrent();
      } catch (e) { showGlobal(e.message, 'error'); }
    };
  }

  async function receiverRequests(approvedOnly) {
    view().innerHTML = '<div class="loading-block"><div class="spinner"></div><span>Loading your requests...</span></div>';
    try {
      var d = all(await ZH.get('/api/requests/my'));
      lastRequests = d;
      var items = approvedOnly ? d.filter(function (r) { return ['approved', 'ready_for_collection', 'collected'].indexOf(r.status) >= 0; }) : d;
      var cols = requestColumns(false).concat([{ label: 'Action', render: function (r) {
        var out = [];
        if (r.status === 'approved' || r.status === 'ready_for_collection') out.push(action('Confirm collection', 'collect-request', r.id, 'btn-primary'));
        return out.length ? actionsHtml(out) : '<span class="muted small">-</span>';
      } }]);
      view().innerHTML = panel(approvedOnly ? 'Approved requests' : 'All requests', table(cols, items, approvedOnly ? 'No approved requests yet.' : 'You have not submitted any requests.'), { flush: true });
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  async function receiverHistory() {
    view().innerHTML = '<div class="loading-block"><div class="spinner"></div><span>Loading collection history...</span></div>';
    try {
      var d = all(await ZH.get('/api/requests/my'));
      var done = d.filter(function (r) { return ['collected', 'cancelled', 'rejected'].indexOf(r.status) >= 0; });
      view().innerHTML = panel('Collection history', table(requestColumns(false), done, 'No collection history yet.'), { flush: true });
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  /* ---------------- ADMIN ---------------- */

  async function adminOverview() {
    view().innerHTML = statGrid([statCard('Loading', '...'), statCard('Loading', '...'), statCard('Loading', '...'), statCard('Loading', '...')]) +
      '<div class="loading-block"><div class="spinner"></div><span>Loading platform overview...</span></div>';
    try {
      var d = await ZH.get('/api/admin/dashboard');
      view().innerHTML = statGrid([
        statCard('Donors', d.total_donors, 'building', 'color:var(--teal-dark)'),
        statCard('Receivers', d.total_receivers, 'heart', 'color:var(--green-dark);background:rgba(40,199,141,.13)'),
        statCard('Donations', d.total_donations, 'box'),
        statCard('Pending requests', d.pending_requests, 'bell', 'color:var(--orange-dark);background:rgba(243,106,69,.12)'),
        statCard('Available food', d.available_donations, 'leaf'),
        statCard('Completed collections', d.completed_collections, 'check'),
        statCard('Expired listings', d.expired_donations, 'clock'),
        statCard('Approved requests', d.approved_requests, 'users')
      ]) + '<div id="insights"></div>' +
        panel('Platform note', '<p class="muted">All figures are computed from application records in the C++ API. Demo figures are explicitly marked and reset on restart. No real NGO partnership is claimed.</p>');
      loadInsights('insights');
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  var ADMIN_LISTS = {
    users: { endpoint: '/api/admin/users', cols: [
      { label: 'Name', key: 'full_name', strong: true }, { label: 'Email', key: 'email' },
      { label: 'Role', key: 'role' }, { label: 'City', key: 'city' },
      { label: 'Verification', render: function (r) { return UI.statusPill(r.verification_status || (r.is_verified ? 'approved' : 'pending')); } },
      { label: 'Action', render: function (r) { return actionsHtml([
        action(r.verification_status === 'approved' ? 'Unverify' : 'Verify', 'verify-user', r.id, 'btn-primary'),
        action('Suspend', 'suspend-user', r.id, 'btn-outline')
      ]); } }
    ] },
    donors: { endpoint: '/api/admin/donors', cols: [
      { label: 'Business', render: function (r) { return esc(r.business_name || (r.profiles && r.profiles.full_name) || r.id); }, strong: true },
      { label: 'Owner', key: 'owner_name' }, { label: 'Category', key: 'business_category' },
      { label: 'Email', render: function (r) { return esc(r.profiles ? r.profiles.email : '-'); } },
      { label: 'Status', render: function (r) { return UI.statusPill(r.profiles ? r.profiles.verification_status : r.verification_status); } },
      { label: 'Action', render: function (r) { return action('Review', 'verify-user', r.id, 'btn-outline'); } }
    ] },
    receivers: { endpoint: '/api/admin/receivers', cols: [
      { label: 'Organisation', render: function (r) { return esc(r.organization_name || (r.profiles && r.profiles.full_name) || r.id); }, strong: true },
      { label: 'Type', key: 'receiver_type' }, { label: 'Email', render: function (r) { return esc(r.profiles ? r.profiles.email : '-'); } },
      { label: 'City', render: function (r) { return esc(r.profiles ? r.profiles.city : '-'); } },
      { label: 'Status', render: function (r) { return UI.statusPill(r.profiles ? r.profiles.verification_status : r.verification_status); } },
      { label: 'Action', render: function (r) { return action('Review', 'verify-user', r.id, 'btn-outline'); } }
    ] },
    donations: { endpoint: '/api/admin/donations', cols: donationColumns(true).concat([{ label: 'Action', render: function (r) { return action('Remove', 'delete-donation', r.id, 'btn-outline'); } }]) },
    requests: { endpoint: '/api/admin/requests', cols: requestColumns(true).concat([{ label: 'Quantity', key: 'requested_quantity' }]) },
    logs: { endpoint: '/api/admin/activity', cols: [
      { label: 'Action', key: 'action', strong: true }, { label: 'Entity', key: 'entity_type' },
      { label: 'Actor', key: 'actor_id' }, { label: 'Time', render: function (r) { return esc(UI.fmtDate(r.created_at)); } }
    ] },
    disputes: { endpoint: '/api/admin/disputes', cols: [{ label: 'Status', key: 'status' }] }
  };

  async function adminList(type) {
    var def = ADMIN_LISTS[type];
    view().innerHTML = '<div class="panel"><div class="loading-block"><div class="spinner"></div><span>Loading ' + esc(type) + '...</span></div></div>';
    try {
      var d = await ZH.get(def.endpoint);
      var rows = all(Array.isArray(d) ? d : (d.items || d.requests || d.donations || d.activity_logs || []));
      view().innerHTML = panel(TITLES.admin[type][0], table(def.cols, rows, 'No ' + type + ' found.'), {
        flush: true, sub: rows.length + ' record' + (rows.length === 1 ? '' : 's') + ' loaded from the API'
      });
      bindActions(view());
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  async function adminReports() {
    view().innerHTML = '<div class="loading-block"><div class="spinner"></div><span>Building reports from live data...</span></div>';
    try {
      var d = await ZH.get('/api/admin/dashboard');
      var keys = ['total_donors', 'total_receivers', 'total_donations', 'available_donations', 'pending_requests', 'approved_requests', 'completed_collections', 'expired_donations'];
      var max = Math.max.apply(null, keys.map(function (k) { return Number(d[k] || 0); }).concat([1]));
      view().innerHTML = panel('Platform report', keys.map(function (k) {
        var val = Number(d[k] || 0);
        return '<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;font-size:.85rem"><strong>' + esc(k.replace(/_/g, ' ')) + '</strong><span>' + val + '</span></div>' +
          '<div style="height:10px;border-radius:999px;background:var(--wash);overflow:hidden;margin-top:6px"><div style="height:100%;width:' + Math.round(val / max * 100) + '%;background:linear-gradient(90deg,var(--teal),var(--green));border-radius:999px"></div></div></div>';
      }).join(''), { sub: 'Counts are read directly from the platform database' });
    } catch (e) { showGlobal(e.message, 'error'); UI.empty(view(), e.message); }
  }

  function profileSection() {
    var u = currentUser || {};
    view().innerHTML = panel('Your details', '<div class="form-grid">' +
      field('Full name', input('p-name', 'text', u.full_name || '')) +
      field('Email', '<input class="form-control" value="' + esc(u.email || '') + '" disabled>') +
      field('Role', '<input class="form-control" value="' + esc(currentRole) + '" disabled>') +
      field('Verification', '<input class="form-control" value="' + esc(u.verification_status || (u.is_verified ? 'approved' : 'pending')) + '" disabled>') +
      field('Phone', input('p-phone', 'text', u.phone || '')) +
      field('City', input('p-city', 'text', u.city || '')) +
      field('Address', input('p-address', 'text', u.address || ''), true) +
      (currentRole === 'receiver'
        ? field('Organisation', '<input class="form-control" value="' + esc(u.organization_name || u.full_name || '') + '" readonly>') +
          field('Receiver type', '<input class="form-control" value="' + esc(u.receiver_type || '') + '" readonly>') +
          field('Contact person', '<input class="form-control" value="' + esc(u.contact_person || u.full_name || '') + '" readonly>') +
          field('People served', '<input class="form-control" value="' + esc(u.people_served || 0) + '" readonly>') +
          field('About', '<textarea class="form-control" rows="2" readonly>' + esc(u.description || '') + '</textarea>', true)
        : '') +
      '</div><div class="form-actions"><button class="btn btn-primary" data-action="save-profile">Save changes</button></div>',
      { sub: 'Role and verification are managed by the server, never by this form' });
    bindActions(view());
  }

  /* ---------------- ROUTING ---------------- */

  function loadCurrent() {
    if (currentRole === 'donor') {
      if (currentSection === 'create') createDonationForm();
      else if (currentSection === 'donations') donorDonations();
      else if (currentSection === 'status') donorStatus();
      else if (currentSection === 'requests') donorRequests();
      else if (currentSection === 'history') donorHistory();
      else if (currentSection === 'profile') profileSection();
      else donorOverview();
    } else if (currentRole === 'receiver') {
      if (currentSection === 'browse') receiverBrowse();
      else if (currentSection === 'requests') receiverRequests(false);
      else if (currentSection === 'approved') receiverRequests(true);
      else if (currentSection === 'history') receiverHistory();
      else if (currentSection === 'profile') profileSection();
      else receiverOverview();
    } else if (currentRole === 'admin') {
      if (currentSection === 'reports') adminReports();
      else if (currentSection === 'profile') profileSection();
      else if (ADMIN_LISTS[currentSection]) adminList(currentSection);
      else adminOverview();
    }
  }

  function renderRoute() {
    var parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    var role = parts[0] || (currentUser && currentUser.role) || currentRole;
    // Tolerate legacy/malformed hashes like #/donations by prefixing the real role.
    if (!TITLES[role] && currentUser && TITLES[currentUser.role] && TITLES[currentUser.role][role]) {
      location.replace('#/' + currentUser.role + '/' + role);
      return;
    }
    if (!TITLES[role]) {
      if (currentUser && TITLES[currentUser.role]) { location.replace(ZH.homeFor(currentUser.role)); return; }
      location.replace('/index.html');
      return;
    }
    if (currentUser && role !== currentUser.role) { location.replace(ZH.homeFor(currentUser.role)); return; }
    currentRole = role;
    currentSection = parts[1] || 'overview';
    if (!TITLES[role][currentSection]) {
      // Tolerate #/donor/<unknown> or section placed in role slot already handled above.
      currentSection = 'overview';
    }
    var t = TITLES[role][currentSection];
    qs('page-title').textContent = t[0];
    qs('page-subtitle').textContent = t[1];
    UI.renderAppSidebar(role, currentSection);
    qs('global-msg').classList.add('hidden');
    loadCurrent();
  }

  async function handleAction(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var name = btn.dataset.action, id = btn.dataset.id;
    if (name === 'goto') { location.hash = '#/' + currentRole + '/' + id; return; }
    if (name === 'upload-photo') { uploadPhoto(); return; }
    if (name === 'edit-donation') { editDonationModal(id); return; }
    if (name === 'approve-request') { approveRequestModal(id); return; }
    if (name === 'request-donation') { requestModal(id); return; }
    if (name === 'apply-filters') { applyFilters(); return; }
    if (name === 'reset-filters') {
      ['bf-search', 'bf-category', 'bf-city', 'bf-min', 'bf-expiry'].forEach(function (x) { if (qs(x)) qs(x).value = ''; });
      var chips = view().querySelectorAll('[data-chip]');
      chips.forEach(function(c){ c.classList.toggle('is-active', c.getAttribute('data-chip') === 'all'); });
      renderBrowse(lastDonations); return;
    }
    if (name === 'recommend') { recommendations(); return; }
    if (name === 'delete-donation') {
      confirmAction('Delete donation?', 'This removes the listing from the platform.', async function () {
        try { await ZH.del('/api/donations/' + encodeURIComponent(id)); UI.toast('Donation removed.', 'success', 'Deleted'); loadCurrent(); }
        catch (err) { showGlobal(err.message, 'error'); }
      });
      return;
    }
    if (name === 'collect-request') {
      confirmAction('Confirm collection?', 'Only confirm after you have physically collected the food.', async function () {
        try { await ZH.post('/api/requests/' + encodeURIComponent(id) + '/confirm-collection', {}); UI.toast('Collection confirmed.', 'success', 'Thank you'); loadCurrent(); }
        catch (err) { showGlobal(err.message, 'error'); }
      });
      return;
    }
    if (name === 'reject-request') {
      confirmAction('Reject request?', 'The receiver will be notified that this request was not approved.', async function () {
        try { await ZH.put('/api/requests/' + encodeURIComponent(id) + '/reject', { reason: 'Not available' }); UI.toast('Request rejected.', 'success', 'Done'); loadCurrent(); }
        catch (err) { showGlobal(err.message, 'error'); }
      });
      return;
    }
    if (name === 'verify-user' || name === 'suspend-user') {
      confirmAction(name === 'verify-user' ? 'Verify account?' : 'Suspend account?', 'This changes the account verification status immediately.', async function () {
        try {
          var status = name === 'verify-user' ? 'approved' : 'suspended';
          await ZH.put('/api/admin/users/' + encodeURIComponent(id) + '/verify', { status: status });
          UI.toast('Account status updated.', 'success', 'Done'); loadCurrent();
        } catch (err) { showGlobal(err.message, 'error'); }
      });
      return;
    }
    if (name === 'save-profile') {
      try {
        var r = await ZH.put('/api/profile', {
          full_name: UI.val('p-name'), phone: UI.val('p-phone'), city: UI.val('p-city'), address: UI.val('p-address')
        });
        currentUser = Object.assign({}, currentUser, r.profile || r);
        ZH.setUser(currentUser);
        UI.toast('Profile updated.', 'success', 'Saved');
      } catch (err) { showGlobal(err.message, 'error'); }
    }
  }

  window.doLogout = async function () {
    await ZH.logout();
    location.href = '/index.html';
  };

  document.addEventListener('DOMContentLoaded', async function () {
    document.querySelectorAll('[data-icon]').forEach(function (el) { el.innerHTML = UI.icon(el.dataset.icon); });
    qs('app-modal-close').onclick = closeModal;
    qs('app-modal').addEventListener('click', function (e) { if (e.target === qs('app-modal')) closeModal(); });
    view().addEventListener('click', handleAction);
    qs('app-modal-body').addEventListener('click', handleAction);

    var u = await ZH.me();
    if (!u) { location.replace('/index.html?auth=required'); return; }
    currentUser = u;
    window.addEventListener('hashchange', renderRoute);
    await setModeBadge();
    renderRoute();
  });
})();

