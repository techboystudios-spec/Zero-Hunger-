/* ==========================================================================
   Zero Hunger — API client
   Same-origin by default. The role shown in the browser is never trusted;
   ZH.me() always refreshes it from the C++ backend.
   ========================================================================== */
(function (global) {
  'use strict';

  var API_BASE = global.ZH_API_BASE || '';
  var TOKEN_KEY = 'zh_token';
  var USER_KEY = 'zh_user';

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); }
  function setUser(u) { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); }
  function user() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; } }
  function clearSession() { setToken(''); setUser(''); }

  async function request(method, path, body, opts) {
    opts = opts || {};
    var headers = {};
    if (body !== undefined && body !== null && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    var t = token();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    if (opts.headers) Object.assign(headers, opts.headers);

    var cfg = { method: method, headers: headers };
    if (body !== undefined && body !== null) cfg.body = body instanceof FormData ? body : JSON.stringify(body);

    var res;
    try {
      res = await fetch(API_BASE + path, cfg);
    } catch (e) {
      throw new Error('Cannot reach the API. Check that the C++ backend is running and configured.');
    }

    var text = await res.text();
    var data;
    try { data = text ? JSON.parse(text) : {}; }
    catch (e) { data = { error: text || ('HTTP ' + res.status) }; }

    if (!res.ok) {
      var err = new Error(data.error || data.message || data.msg || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function me() {
    if (!token()) return null;
    try {
      var u = await request('GET', '/api/auth/me');
      var current = user() || {};
      var merged = Object.assign({}, current, u);
      setUser(merged);
      return merged;
    } catch (e) {
      clearSession();
      return null;
    }
  }

  async function login(email, password, expectedRole) {
    var r = await request('POST', '/api/auth/login', { email: email, password: password, expected_role: expectedRole || '' });
    setToken(r.access_token);
    setUser({ id: r.id, email: r.email, role: r.role, full_name: r.full_name, city: r.city, demo: r.demo });
    var fresh = await me();
    if (!fresh) throw new Error('Sign-in could not be verified.');
    if (expectedRole && fresh.role !== expectedRole) {
      clearSession();
      throw new Error('This account does not belong to the selected portal.');
    }
    return fresh;
  }

  function homeFor(role) {
    if (role === 'admin') return '/app.html#/admin/overview';
    if (role === 'donor') return '/app.html#/donor/overview';
    if (role === 'receiver') return '/app.html#/receiver/overview';
    return '/index.html';
  }

  async function requireRole(role) {
    var u = await me();
    if (!u) { location.replace('/index.html?auth=required'); return false; }
    if (role && u.role !== role) { location.replace(homeFor(u.role)); return false; }
    if (global.UI && UI.renderAppSidebar) {
      var parts = location.hash.replace(/^#\/?/, '').split('/');
      UI.renderAppSidebar(role, parts[1] || 'overview');
    }
    return true;
  }

  global.ZH = {
    API_BASE: API_BASE,
    token: token, setToken: setToken, user: user, setUser: setUser, clearSession: clearSession,
    get: function (p, o) { return request('GET', p, null, o); },
    post: function (p, b, o) { return request('POST', p, b, o); },
    put: function (p, b, o) { return request('PUT', p, b, o); },
    del: function (p, o) { return request('DELETE', p, null, o); },
    me: me, login: login, homeFor: homeFor, requireRole: requireRole,
    logout: async function () { try { await request('POST', '/api/auth/logout', {}); } catch (e) {} clearSession(); }
  };
})(window);
