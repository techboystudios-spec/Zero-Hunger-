/* ==========================================================================
   Zero Hunger — shared UI helpers
   ========================================================================== */
(function (global) {
  'use strict';

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(s) {
    if (!s) return '—';
    try { return new Date(s).toLocaleString(); } catch (e) { return s; }
  }

  function badge(status) {
    var s = (status || '').toLowerCase();
    var cls = 'badge-info';
    if (s === 'available' || s === 'approved' || s === 'collected' || s === 'completed') cls = 'badge-success';
    else if (s === 'pending' || s === 'partially_reserved') cls = 'badge-warning';
    else if (s === 'rejected' || s === 'expired' || s === 'cancelled') cls = 'badge-danger';
    return '<span class="badge ' + cls + '">' + esc(status || 'unknown') + '</span>';
  }

  function alert(msg, type) {
    return '<div class="alert alert-' + (type || 'info') + '">' + esc(msg) + '</div>';
  }

  function showMessage(el, msg, type) {
    if (!el) return;
    el.innerHTML = alert(msg, type);
    el.classList.remove('hidden');
  }

  function hideMessage(el) {
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
  }

  function loading(el) {
    if (el) el.innerHTML = '<div class="spinner"></div>';
  }

  function empty(el, msg) {
    if (el) el.innerHTML = '<div class="empty-state">' + esc(msg || 'No records found.') + '</div>';
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function checked(id) {
    var el = document.getElementById(id);
    return !!(el && el.checked);
  }

  function qs(id) { return document.getElementById(id); }

  function roleHome(role) {
    if (role === 'admin') return '../admin/';
    if (role === 'donor') return '../donor/';
    if (role === 'receiver') return '../receiver/';
    return '../index.html';
  }

  global.UI = {
    esc: esc, fmtDate: fmtDate, badge: badge, alert: alert,
    showMessage: showMessage, hideMessage: hideMessage,
    loading: loading, empty: empty, val: val, checked: checked, qs: qs,
    roleHome: roleHome
  };
})(window);
