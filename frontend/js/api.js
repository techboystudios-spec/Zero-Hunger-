/* ==========================================================================
   Zero Hunger — API client
   All requests go to the C++ Crow backend. In demo mode the token is a
   "demo-token-..." string; with Supabase configured it is a real JWT.
   ========================================================================== */
(function (global) {
  'use strict';

  var API_BASE = global.ZH_API_BASE || 'http://localhost:8080';

  function token() {
    return localStorage.getItem('zh_token') || '';
  }

  function setToken(t) {
    if (t) localStorage.setItem('zh_token', t);
    else localStorage.removeItem('zh_token');
  }

  function setUser(u) {
    if (u) localStorage.setItem('zh_user', JSON.stringify(u));
    else localStorage.removeItem('zh_user');
  }

  function user() {
    try { return JSON.parse(localStorage.getItem('zh_user') || 'null'); }
    catch (e) { return null; }
  }

  async function request(method, path, body, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var t = token();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    if (opts.headers) Object.assign(headers, opts.headers);

    var cfg = { method: method, headers: headers };
    if (body !== undefined && body !== null) {
      cfg.body = typeof body === 'string' ? body : JSON.stringify(body);
    }

    var res;
    try {
      res = await fetch(API_BASE + path, cfg);
    } catch (e) {
      throw new Error('Cannot reach the server at ' + API_BASE + '. Is the C++ backend running?');
    }

    var text = await res.text();
    var data;
    try { data = text ? JSON.parse(text) : {}; }
    catch (e) { data = { error: text || ('HTTP ' + res.status) }; }

    if (!res.ok) {
      var err = new Error(data.error || data.message || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  global.ZH = {
    API_BASE: API_BASE,
    token: token,
    setToken: setToken,
    user: user,
    setUser: setUser,
    get: function (p, o) { return request('GET', p, null, o); },
    post: function (p, b, o) { return request('POST', p, b, o); },
    put: function (p, b, o) { return request('PUT', p, b, o); },
    del: function (p, o) { return request('DELETE', p, null, o); },
    clearSession: function () { setToken(''); setUser(''); },

    login: async function (email, password) {
      var r = await request('POST', '/api/auth/login', { email: email, password: password });
      setToken(r.access_token);
      setUser({ id: r.id, email: r.email, role: r.role, full_name: r.full_name, city: r.city, demo: r.demo });
      return r;
    },

    logout: async function () {
      try { await request('POST', '/api/auth/logout', {}); } catch (e) { /* ignore */ }
      this.clearSession();
    },

    requireRole: function (role) {
      var u = user();
      if (!u || !token()) { location.href = '../index.html'; return false; }
      if (role && u.role !== role) {
        location.href = u.role === 'admin' ? '../admin/' : (u.role === 'donor' ? '../donor/' : '../receiver/');
        return false;
      }
      return true;
    }
  };
})(window);
