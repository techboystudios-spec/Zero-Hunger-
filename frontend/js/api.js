/* ==========================================================================
   Zero Hunger — API client (Vercel + Supabase mode, optional C++ backend)
   - If ZH_API_BASE is set, requests go to the C++ backend.
   - If ZH_API_BASE is empty but Supabase is configured, auth/public/profile
     are handled directly via Supabase (no backend required).
   ========================================================================== */
(function (global) {
  'use strict';

  var API_BASE = (global.ZH_API_BASE || '').replace(/\/$/, '');
  var SB_URL = (global.ZH_SUPABASE_URL || '').replace(/\/$/, '');
  var SB_KEY = global.ZH_SUPABASE_ANON_KEY || '';
  var TOKEN_KEY = 'zh_token';
  var REFRESH_KEY = 'zh_refresh_token';
  var USER_KEY = 'zh_user';

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function refreshToken() { return localStorage.getItem(REFRESH_KEY) || ''; }
  function setToken(t) { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); }
  function setRefreshToken(t) { t ? localStorage.setItem(REFRESH_KEY, t) : localStorage.removeItem(REFRESH_KEY); }
  function setUser(u) { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); }
  function user() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; } }
  function clearSession() { setToken(''); setRefreshToken(''); setUser(''); }
  var refreshInFlight = null;

  function jwtExpiry(jwt) {
    try {
      var part = jwt.split('.')[1];
      if (!part) return 0;
      part = part.replace(/-/g, '+').replace(/_/g, '/');
      var pad = part.length % 4;
      if (pad) part += Array(5 - pad).join('=');
      var payload = JSON.parse(atob(part));
      return Number(payload.exp || 0) * 1000;
    } catch (e) { return 0; }
  }

  function tokenNeedsRefresh(jwt) {
    var exp = jwtExpiry(jwt);
    return !!exp && exp <= Date.now() + 30000;
  }

  async function sbRefreshSession() {
    if (!refreshInFlight) {
      var currentRefresh = refreshToken();
      if (!currentRefresh) { clearSession(); return ''; }
      refreshInFlight = (async function () {
        var session = await sbFetch('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          skipStoredAuth: true,
          body: { refresh_token: currentRefresh }
        });
        if (!session || !session.access_token) throw err('Session refresh failed.', 401);
        setToken(session.access_token);
        if (session.refresh_token) setRefreshToken(session.refresh_token);
        if (session.user) {
          var cached = user() || {};
          var meta = session.user.user_metadata || {};
          setUser(Object.assign({}, cached, {
            id: session.user.id || cached.id,
            email: session.user.email || cached.email,
            full_name: meta.full_name || meta.name || cached.full_name
          }));
        }
        return session.access_token;
      })().catch(function (e) { clearSession(); throw e; }).finally(function () { refreshInFlight = null; });
    }
    return refreshInFlight;
  }

  async function backendRefreshSession() {
    if (!refreshInFlight) {
      var currentRefresh = refreshToken();
      if (!currentRefresh) { clearSession(); return ''; }
      refreshInFlight = request('POST', '/api/auth/refresh', { refresh_token: currentRefresh })
        .then(function (r) {
          setToken(r.access_token);
          if (r.refresh_token) setRefreshToken(r.refresh_token);
          return r.access_token;
        })
        .catch(function (e) { clearSession(); throw e; })
        .finally(function () { refreshInFlight = null; });
    }
    return refreshInFlight;
  }

  async function ensureFreshToken() {
    var t = token();
    if (t && !tokenNeedsRefresh(t)) return t;
    if (refreshToken()) return useBackend() ? backendRefreshSession() : sbRefreshSession();
    return t || '';
  }

  function hasSupabase() { return !!(SB_URL && SB_KEY); }
  function useBackend() { return !!API_BASE; }

  function err(message, status, data) { var e = new Error(message); e.status = status || 400; e.data = data || {}; return e; }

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
    try { res = await fetch(API_BASE + path, cfg); }
    catch (e) { throw err('Cannot reach the API. Check the backend URL/configuration.'); }
    var text = await res.text();
    var data; try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: text || ('HTTP ' + res.status) }; }
    if (!res.ok) throw err(data.error || data.message || data.msg || ('HTTP ' + res.status), res.status, data);
    return data;
  }

  async function sbFetch(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ 'apikey': SB_KEY }, opts.headers || {});
    var useStored = !opts.accessToken && !opts.skipStoredAuth;
    var tokenBefore = token();
    var t = opts.accessToken || (useStored ? await ensureFreshToken() : '');
    var alreadyRefreshed = !!refreshToken() && (t !== tokenBefore || !tokenBefore);
    if (t) headers['Authorization'] = 'Bearer ' + t;
    if (opts.body !== undefined && !(opts.body instanceof FormData) && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    if (opts.prefer) headers['Prefer'] = opts.prefer;
    var res;
    try { res = await fetch(SB_URL + path, { method: opts.method || 'GET', headers: headers, body: opts.body !== undefined ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : undefined }); }
    catch (e) { throw err('Cannot reach Supabase. Check your Supabase URL/key.'); }
    var text = await res.text();
    var data; try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }
    if (!res.ok) {
      if (res.status === 401 && useStored && !opts.authRetried && !alreadyRefreshed && !opts.skipStoredAuth && path.indexOf('/rest/v1/') === 0 && refreshToken()) {
        var fresh = await sbRefreshSession();
        if (fresh) return sbFetch(path, Object.assign({}, opts, { accessToken: fresh, authRetried: true }));
      }
      var msg = (data && (data.error_description || data.msg || data.message || data.error)) || ('HTTP ' + res.status);
      throw err(typeof msg === 'string' ? msg : JSON.stringify(msg), res.status, data);
    }
    return data;
  }

  function sbUserFromSession(session, profile) {
    var u = (session && session.user) || {};
    var meta = u.user_metadata || {};
    return {
      id: u.id,
      email: u.email || (profile && profile.email) || '',
      role: (profile && profile.role) || '',
      full_name: (profile && profile.full_name) || meta.full_name || meta.name || '',
      city: (profile && profile.city) || '',
      access_token: session ? session.access_token : token(),
      refresh_token: session ? session.refresh_token : refreshToken(),
      demo: false
    };
  }

  async function sbGetProfile(accessToken, userId) {
    var rows = await sbFetch('/rest/v1/profiles?select=id,role,full_name,email,phone,city,address,is_verified,verification_status&id=eq.' + encodeURIComponent(userId) + '&limit=1', { accessToken: accessToken });
    return Array.isArray(rows) ? rows[0] : (rows && rows.id ? rows : null);
  }

  async function sbGetRoleDetails(accessToken, userId, role) {
    try {
      if (role === 'receiver') {
        var receivers = await sbFetch('/rest/v1/receivers?select=organization_name,contact_person,receiver_type,description,people_served&id=eq.' + encodeURIComponent(userId) + '&limit=1', { accessToken: accessToken });
        return Array.isArray(receivers) ? receivers[0] : null;
      }
      if (role === 'donor') {
        var donors = await sbFetch('/rest/v1/donors?select=business_name,owner_name,business_category,business_description&id=eq.' + encodeURIComponent(userId) + '&limit=1', { accessToken: accessToken });
        return Array.isArray(donors) ? donors[0] : null;
      }
    } catch (e) {}
    return null;
  }

  async function sbEnsureRoleRow(u, accessToken, opts) {
    opts = opts || {};
    if (!u || !u.id || !u.role) return;
    var t = accessToken || token();
    var strict = !!opts.strict;
    try {
      if (u.role === 'donor') {
        var r = await sbFetch('/rest/v1/donors?select=id&id=eq.' + encodeURIComponent(u.id) + '&limit=1', { accessToken: t });
        if (!(Array.isArray(r) && r[0])) {
          await sbFetch('/rest/v1/donors?on_conflict=id', { method: 'POST', accessToken: t, prefer: 'resolution=merge-duplicates,return=minimal', body: { id: u.id, business_name: u.full_name || u.email || 'Donor', owner_name: u.full_name || '', business_category: 'Other', business_description: '' } });
        }
      } else if (u.role === 'receiver') {
        var r2 = await sbFetch('/rest/v1/receivers?select=id&id=eq.' + encodeURIComponent(u.id) + '&limit=1', { accessToken: t });
        if (!(Array.isArray(r2) && r2[0])) {
          await sbFetch('/rest/v1/receivers?on_conflict=id', { method: 'POST', accessToken: t, prefer: 'resolution=merge-duplicates,return=minimal', body: { id: u.id, organization_name: u.full_name || u.email || 'Receiver', contact_person: u.full_name || '', receiver_type: 'Other', description: '' } });
        }
      }
    } catch (e) {
      if (strict) throw err('Your account profile is not fully set up (' + (e && e.message ? e.message : 'role record missing') + '). Please sign out and sign in again.', 400, e && e.data);
      /* best effort; actual operation will surface a clear error if still missing */
    }
  }

  async function sbEnsureProfile(accessToken, userId, email, requestedRole, fullName) {
    var profile = await sbGetProfile(accessToken, userId);
    if (profile && profile.role) {
      // Self-heal missing role-row (common cause of donation FK errors).
      await sbEnsureRoleRow({ id: userId, role: profile.role, full_name: profile.full_name, email: profile.email || email }, accessToken, { strict: false });
      return profile;
    }
    var role = (requestedRole || (profile && profile.role) || '').toLowerCase();
    if (role !== 'donor' && role !== 'receiver') {
      var e = err('Choose donor or receiver to finish Google sign-up.', 409, { needs_role: true, email: email }); throw e;
    }
    var name = fullName || (profile && profile.full_name) || (email ? email.split('@')[0] : 'User');
    var row = { id: userId, role: role, full_name: name, email: email || '', phone: (profile && profile.phone) || '', city: (profile && profile.city) || '', address: (profile && profile.address) || '', is_verified: !!(profile && profile.is_verified), verification_status: (profile && profile.verification_status) || 'pending' };
    await sbFetch('/rest/v1/profiles?on_conflict=id', { method: 'POST', accessToken: accessToken, prefer: 'resolution=merge-duplicates,return=minimal', body: row });
    await sbEnsureRoleRow({ id: userId, role: role, full_name: name, email: email || '' }, accessToken, { strict: true });
    return await sbGetProfile(accessToken, userId);
  }

  function storeSession(session, profile) {
    var u = sbUserFromSession(session, profile);
    if (session && session.access_token) setToken(session.access_token);
    if (session && session.refresh_token) setRefreshToken(session.refresh_token);
    setUser({ id: u.id, email: u.email, role: u.role, full_name: u.full_name, city: u.city, demo: false });
    return u;
  }

  async function sbLogin(email, password, expectedRole) {
    var session = await sbFetch('/auth/v1/token?grant_type=password', { method: 'POST', skipStoredAuth: true, body: { email: email, password: password } });
    var userId = session && session.user && session.user.id;
    if (!userId) throw err('Login failed.', 401);
    var profile = await sbGetProfile(session.access_token, userId);
    if (!profile || !profile.role) throw err('No application profile found. Please register first.', 403);
    if (expectedRole && profile.role !== expectedRole) throw err('This account does not belong to the selected portal.', 403);
    return storeSession(session, profile);
  }

  function savePendingSignup(payload) {
    try { localStorage.setItem('zh_pending_signup', JSON.stringify({ email: (payload.email||'').toLowerCase(), role: payload.role, full_name: payload.full_name||'', city: payload.city||'', phone: payload.phone||'' })); } catch (e) {}
  }
  function readPendingSignup(email) {
    try { var p = JSON.parse(localStorage.getItem('zh_pending_signup') || 'null'); if (p && (!email || p.email === (email||'').toLowerCase())) return p; } catch (e) {} return null;
  }
  function clearPendingSignup() { try { localStorage.removeItem('zh_pending_signup'); } catch (e) {} }

  async function sbRegister(payload) {
    var role = (payload.role || '').toLowerCase();
    if (role !== 'donor' && role !== 'receiver') throw err('Choose donor or receiver.', 400);
    savePendingSignup({ email: payload.email, role: role, full_name: payload.full_name, city: payload.city, phone: payload.phone });
    var redirectTo = location.origin + '/auth-callback.html?role=' + encodeURIComponent(role);
    var data = await sbFetch('/auth/v1/signup', { method: 'POST', skipStoredAuth: true, body: { email: payload.email, password: payload.password, data: { full_name: payload.full_name, role: role, city: payload.city || '', phone: payload.phone || '' }, options: { email_redirect_to: redirectTo } } });
    // If email confirmation is disabled, Supabase returns a session.
    var session = data && data.access_token ? data : (data && data.session ? data.session : null);
    var userId = (session && session.user && session.user.id) || (data && data.user && data.user.id) || (data && data.id);
    var accessToken = session && session.access_token;
    if (accessToken && userId) {
      var profile = await sbEnsureProfile(accessToken, userId, payload.email, role, payload.full_name);
      try { await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(userId), { method: 'PATCH', accessToken: accessToken, prefer: 'return=minimal', body: { full_name: payload.full_name || '', city: payload.city || '', phone: payload.phone || '', address: '' } }); } catch (e) {}
      clearPendingSignup();
      return storeSession(session, profile);
    }
    return { needs_confirmation: true, message: 'Account created. Check your email to confirm your account, then sign in.' };
  }

  async function sbGoogleUrl(requestedRole) {
    if (!hasSupabase()) throw err('Supabase is not configured. Add your Supabase URL and anon key.', 500);
    var redirectTo = location.origin + '/auth-callback.html';
    if (requestedRole === 'donor' || requestedRole === 'receiver') redirectTo += '?role=' + encodeURIComponent(requestedRole);
    var url = SB_URL + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(redirectTo);
    return { url: url, demo: false };
  }

  async function sbCallback(payload) {
    var accessToken = payload.access_token;
    var refresh = payload.refresh_token || '';
    if (!accessToken) throw err('access_token is required.', 400);
    var u = await sbFetch('/auth/v1/user', { accessToken: accessToken });
    var userId = u && u.id;
    if (!userId) throw err('Invalid or expired OAuth token.', 401);
    var selectedRole = (payload.requested_role || '').toLowerCase();
    if (selectedRole !== 'donor' && selectedRole !== 'receiver') selectedRole = '';
    var profile = await sbGetProfile(accessToken, userId);
    if (!profile || !profile.role) {
      var pending = readPendingSignup(u.email || '');
      var reqRole = (selectedRole || (pending && pending.role) || (u.user_metadata && u.user_metadata.role) || '').toLowerCase();
      var fullName = (pending && pending.full_name) || (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || u.email || 'User';
      profile = await sbEnsureProfile(accessToken, userId, u.email || '', reqRole, fullName);
      if (pending && profile) {
        try { await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(userId), { method: 'PATCH', accessToken: accessToken, prefer: 'return=minimal', body: { full_name: pending.full_name || fullName, city: pending.city || '', phone: pending.phone || '' } }); profile = await sbGetProfile(accessToken, userId); } catch (e) {}
      }
      clearPendingSignup();
    } else if (selectedRole && profile.role !== selectedRole) {
      // "Find food" / "Donate food" is an explicit role choice. Honour it for
      // Google sign-in even if this account previously had the other role.
      await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(userId), { method: 'PATCH', accessToken: accessToken, prefer: 'return=minimal', body: { role: selectedRole } });
      await sbEnsureRoleRow({ id: userId, role: selectedRole, full_name: profile.full_name, email: profile.email || u.email || '' }, accessToken, { strict: false });
      profile = await sbGetProfile(accessToken, userId);
    }
    return storeSession({ access_token: accessToken, refresh_token: refresh, user: u }, profile);
  }

  async function sbLoadMe(accessToken) {
    var u = await sbFetch('/auth/v1/user', { accessToken: accessToken });
    if (!u || !u.id) throw err('Invalid session.', 401);
    var profile = await sbGetProfile(accessToken, u.id);
    if (!profile) throw err('Application profile not found.', 403);
    await sbEnsureRoleRow({ id: u.id, role: profile.role, full_name: profile.full_name, email: profile.email || u.email || '' }, accessToken);
    var details = await sbGetRoleDetails(accessToken, u.id, profile.role);
    var merged = Object.assign({}, user() || {}, {
      id: u.id,
      email: u.email || profile.email || '',
      role: profile.role,
      full_name: profile.full_name,
      phone: profile.phone || '',
      city: profile.city || '',
      address: profile.address || '',
      is_verified: !!profile.is_verified,
      verification_status: profile.verification_status || 'pending',
      details: details || {},
      demo: false
    }, details || {});
    setUser(merged);
    return merged;
  }

  async function sbMe() {
    var t = await ensureFreshToken();
    if (!t) return null;
    try { return await sbLoadMe(t); }
    catch (e) {
      if (e && e.status === 401 && refreshToken()) {
        try { return await sbLoadMe(await sbRefreshSession()); }
        catch (e2) { clearSession(); return null; }
      }
      if (e && (e.status === 401 || e.status === 403)) { clearSession(); return null; }
      var cached = user();
      return cached && cached.id ? cached : null;
    }
  }

  async function sbForgotPassword(email) {
    var redirectTo = location.origin + '/reset-password.html';
    await sbFetch('/auth/v1/recover', { method: 'POST', skipStoredAuth: true, body: { email: email, redirect_to: redirectTo } });
    return { message: 'If that email is registered, a password reset link has been sent.' };
  }

  async function sbResetPassword(accessToken, password) {
    await sbFetch('/auth/v1/user', { method: 'PUT', accessToken: accessToken, body: { password: password } });
    return { message: 'Password updated. You can sign in now.' };
  }

  async function sbPublicStats() {
    var stats = {
      total_donations: 0,
      active_donations: 0,
      completed_donations: 0,
      verified_donors: 0,
      verified_receivers: 0,
      total_quantity_distributed: 0,
      donations_completed: 0,
      meals_served_estimate: 0,
      food_saved_kg: 0,
      active_donors: 0,
      cities_served: 0,
      demo: false,
      source: 'supabase'
    };
    if (!hasSupabase()) { stats.note = 'Add Supabase URL and anon key in frontend/js/config.js to load live stats.'; return stats; }
    try {
      var r = await sbFetch('/rest/v1/rpc/public_stats', { method: 'POST', body: {} });
      if (r && typeof r === 'object') {
        var completed = Number(r.completed_donations || r.donations_completed || 0);
        stats.total_donations = Number(r.total_donations || 0);
        stats.active_donations = Number(r.active_donations || 0);
        stats.completed_donations = completed;
        stats.verified_donors = Number(r.verified_donors || 0);
        stats.verified_receivers = Number(r.verified_receivers || 0);
        stats.total_quantity_distributed = Number(r.total_quantity_distributed || 0);
        stats.donations_completed = completed;
        stats.meals_served_estimate = Number(r.meals_served_estimate || r.meals_served || 0);
        stats.food_saved_kg = Number(r.food_saved_kg || 0);
        stats.active_donors = Number(r.active_donors || r.verified_donors || 0);
        stats.cities_served = Number(r.cities_served || 0);
      }
    } catch (e) { stats.note = 'Run database/schema.sql in Supabase to enable live stats.'; }
    return stats;
  }

  async function sbPublicDonations() {
    if (!hasSupabase()) return [];
    try {
      var rows = await sbFetch('/rest/v1/rpc/public_available_donations', { method: 'POST', body: {} });
      return Array.isArray(rows) ? rows : [];
    } catch (e) {
      try {
        var rows2 = await sbFetch('/rest/v1/donations?select=id,food_name,category,quantity,remaining_quantity,quantity_unit,city,status,safe_collection_deadline,image_url,created_at&status=in.(available,partially_reserved)&order=safe_collection_deadline.asc&limit=6');
        return Array.isArray(rows2) ? rows2 : [];
      } catch (e2) { return []; }
    }
  }

  async function sbConfig() {
    return { mode: hasSupabase() ? 'supabase' : 'offline', supabase_configured: hasSupabase(), google_available: hasSupabase(), backend: false };
  }

  function needAuth() { var t = token(); if (!t) throw err('Authentication required.', 401); return t; }
  function q(path) { try { return new URL('http://x' + path).searchParams; } catch (e) { return new URLSearchParams(); } }
  function pick(obj, keys) { var out={}; keys.forEach(function(k){ if(obj[k]!==undefined) out[k]=obj[k]; }); return out; }

  async function sbUpload(body) {
    var t = needAuth();
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var fileName = (body.file_name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g,'_');
    var contentType = body.content_type || 'image/jpeg';
    var b64 = body.base64 || '';
    if (!b64) throw err('base64 content is required.', 400);
    var bin = atob(b64);
    if (bin.length > 5*1024*1024) throw err('File too large (max 5 MB).', 413);
    var bytes = new Uint8Array(bin.length); for (var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    var objectPath = u.id + '/' + Date.now() + '-' + fileName;
    var res;
    try {
      res = await fetch(SB_URL + '/storage/v1/object/donation-photos/' + objectPath, { method: 'POST', headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + t, 'Content-Type': contentType, 'x-upsert': 'false' }, body: bytes });
    } catch (e) { throw err('Upload failed. Check Supabase Storage bucket/policies.'); }
    if (!res.ok) {
      var txt = await res.text(); var msg = txt; try { msg = (JSON.parse(txt).message || JSON.parse(txt).error || txt); } catch(e) {}
      throw err('Upload failed: ' + msg, res.status);
    }
    var publicUrl = SB_URL + '/storage/v1/object/public/donation-photos/' + objectPath;
    return { url: publicUrl, path: objectPath };
  }

  async function sbListDonations(path) {
    var params = q(path);
    var qs = '/rest/v1/donations?select=*&order=created_at.desc';
    var status = params.get('status'); var cat = params.get('category'); var city = params.get('city'); var search = params.get('search');
    if (status) qs += '&status=eq.' + encodeURIComponent(status);
    else qs += '&status=in.(available,partially_reserved)';
    if (cat) qs += '&category=eq.' + encodeURIComponent(cat);
    if (city) qs += '&city=ilike.*' + encodeURIComponent(city) + '*';
    if (search) qs += '&food_name=ilike.*' + encodeURIComponent(search) + '*';
    var rows = await sbFetch(qs);
    return Array.isArray(rows) ? rows : [];
  }

  async function sbMyDonations() {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var rows = await sbFetch('/rest/v1/donations?select=*&donor_id=eq.' + encodeURIComponent(u.id) + '&order=created_at.desc');
    return Array.isArray(rows) ? rows : [];
  }

  async function sbCreateDonation(body) {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    if (u.role !== 'donor') throw err('Only donor accounts can create donations.', 403);
    await sbEnsureRoleRow(u, token(), { strict: true });
    var row = {
      donor_id: u.id,
      food_name: body.food_name || '',
      category: body.category || '',
      description: body.description || null,
      quantity: Number(body.quantity || 0),
      remaining_quantity: Number(body.quantity || 0),
      quantity_unit: body.quantity_unit || 'servings',
      preparation_time: body.preparation_time || null,
      safe_collection_deadline: body.safe_collection_deadline,
      pickup_address: body.pickup_address || '',
      city: body.city || '',
      image_url: body.image_url || null,
      allergen_information: body.allergen_information || null,
      storage_requirements: body.storage_requirements || null,
      food_condition: body.food_condition || null,
      pickup_time: body.pickup_time || null,
      instructions: body.instructions || null,
      is_vegetarian: !!body.is_vegetarian,
      food_safety_confirmed: !!body.food_safety_confirmed,
      status: 'available'
    };
    var rows = await sbFetch('/rest/v1/donations', { method: 'POST', prefer: 'return=representation', body: row });
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async function sbUpdateDonation(id, body) {
    needAuth();
    var allowed = pick(body, ['food_name','category','description','quantity','remaining_quantity','quantity_unit','preparation_time','safe_collection_deadline','pickup_time','pickup_address','city','image_url','allergen_information','storage_requirements','food_condition','instructions','is_vegetarian','food_safety_confirmed','status']);
    var rows = await sbFetch('/rest/v1/donations?id=eq.' + encodeURIComponent(id), { method: 'PATCH', prefer: 'return=representation', body: allowed });
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async function sbDeleteDonation(id) {
    needAuth();
    await sbFetch('/rest/v1/donations?id=eq.' + encodeURIComponent(id), { method: 'DELETE', prefer: 'return=minimal' });
    return { ok: true };
  }

  async function sbMyRequests() {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var rows = await sbFetch('/rest/v1/donation_requests?select=*,donations(food_name,category,city,status,safe_collection_deadline,quantity_unit),receivers(organization_name)&receiver_id=eq.' + encodeURIComponent(u.id) + '&order=created_at.desc');
    return Array.isArray(rows) ? rows : [];
  }

  async function sbCreateRequest(body) {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    if (u.role !== 'receiver') throw err('Only receiver accounts can request food.', 403);
    await sbEnsureRoleRow(u, token(), { strict: true });
    var row = { donation_id: body.donation_id, receiver_id: u.id, requested_quantity: Number(body.requested_quantity || 0), preferred_collection_time: body.preferred_collection_time || null, message: body.message || null, status: 'pending' };
    var rows = await sbFetch('/rest/v1/donation_requests', { method: 'POST', prefer: 'return=representation', body: row });
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async function sbDonorDashboard() {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var donations = await sbMyDonations();
    var reqs = [];
    try { reqs = await sbFetch('/rest/v1/donation_requests?select=*,donations(food_name,category),receivers(organization_name)&donation_id=in.(' + (donations.map(function(d){return d.id;}).join(',') || '00000000-0000-0000-0000-000000000000') + ')&order=created_at.desc'); reqs = Array.isArray(reqs)?reqs:[]; } catch(e) { reqs = []; }
    var active = donations.filter(function(d){ return ['available','partially_reserved'].indexOf(d.status)>=0; }).length;
    var completed = donations.filter(function(d){ return d.status==='completed'; }).length;
    var pending = reqs.filter(function(r){ return r.status==='pending'; }).length;
    var approved = reqs.filter(function(r){ return r.status==='approved'; }).length;
    var totalQty = donations.reduce(function(s,d){ return s + Number(d.quantity||0); }, 0);
    return { total_donations: donations.length, active_donations: active, pending_requests: pending, approved_requests: approved, completed_donations: completed, total_food_distributed: totalQty, requests: reqs, recent_donations: donations.slice(0,10), demo:false };
  }

  async function sbReceiverDashboard() {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var reqs = await sbMyRequests();
    var available = [];
    try { available = await sbListDonations('/api/donations'); } catch(e) { try { available = await sbPublicDonations(); } catch(e2) {} }
    available = Array.isArray(available) ? available : [];
    reqs = Array.isArray(reqs) ? reqs : [];
    var pending = reqs.filter(function(r){ return r.status === 'pending'; }).length;
    var approved = reqs.filter(function(r){ return ['approved','ready_for_collection'].indexOf(r.status) >= 0; }).length;
    var collected = reqs.filter(function(r){ return r.status === 'collected'; }).length;
    return {
      available_donations: available.length,
      available_donations_list: available,
      submitted_requests: reqs.length,
      total_requests: reqs.length,
      pending_requests: pending,
      approved_requests: approved,
      completed_collections: collected,
      collected_requests: collected,
      requests: reqs,
      receiver_details: {
        organization_name: u.organization_name || u.full_name || '',
        contact_person: u.contact_person || u.full_name || '',
        receiver_type: u.receiver_type || '',
        description: u.description || '',
        people_served: u.people_served || 0,
        email: u.email || '',
        phone: u.phone || '',
        city: u.city || '',
        address: u.address || '',
        verification_status: u.verification_status || 'pending'
      },
      demo: false
    };
  }

  async function sbAdminDashboard() {
    var stats = await sbPublicStats();
    return { stats: stats, demo:false, note:'Admin dashboard is limited in Supabase-only mode.' };
  }

  async function sbApproveRequest(id, body) {
    // Prefer RPC if exists
    var qty = Number(body.approved_quantity || 0);
    try { return await sbFetch('/rest/v1/rpc/approve_donation_request', { method:'POST', body: { p_request_id: id, p_actor_id: (user()||{}).id, p_approved_quantity: qty > 0 ? qty : null } }); }
    catch (e) {
      var patch = { status: 'approved' };
      if (qty > 0) patch.approved_quantity = qty;
      var rows = await sbFetch('/rest/v1/donation_requests?id=eq.' + encodeURIComponent(id), { method:'PATCH', prefer:'return=representation', body: patch });
      return Array.isArray(rows)?rows[0]:rows;
    }
  }
  async function sbRejectRequest(id, body) {
    var rows = await sbFetch('/rest/v1/donation_requests?id=eq.' + encodeURIComponent(id), { method:'PATCH', prefer:'return=representation', body:{ status:'rejected', rejection_reason: body.reason || '' } });
    return Array.isArray(rows)?rows[0]:rows;
  }
  async function sbConfirmCollection(id) {
    try { return await sbFetch('/rest/v1/rpc/confirm_collection', { method:'POST', body: { p_request_id: id, p_actor_id: (user()||{}).id } }); }
    catch (e) {
      var rows = await sbFetch('/rest/v1/donation_requests?id=eq.' + encodeURIComponent(id), { method:'PATCH', prefer:'return=representation', body:{ status:'collected' } });
      return Array.isArray(rows)?rows[0]:rows;
    }
  }

  async function sbProfileUpdate(body) {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    var allowed = pick(body, ['full_name','phone','city','address']);
    var rows = await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(u.id), { method:'PATCH', prefer:'return=representation', body: allowed });
    var profile = Array.isArray(rows)?rows[0]:rows;
    setUser(Object.assign({}, user()||{}, profile||{}, allowed));
    return { profile: Object.assign({}, user()||{}, allowed) };
  }

  async function sbNotifications() {
    var u = await sbMe(); if (!u) throw err('Authentication required.', 401);
    try { var rows = await sbFetch('/rest/v1/notifications?select=*&user_id=eq.' + encodeURIComponent(u.id) + '&order=created_at.desc&limit=50'); return Array.isArray(rows)?rows:[]; }
    catch(e){ return []; }
  }

  async function sbRecommendations(path) {
    var params = q(path);
    var list = await sbListDonations('/api/donations');
    var cat = (params.get('category')||'').toLowerCase();
    var city = (params.get('city')||'').toLowerCase();
    var need = Number(params.get('quantity')||0);
    function score(d){
      var s=0; var dc=(d.category||'').toLowerCase();
      if(cat && dc===cat) s+=30; else if(cat && dc.indexOf(cat)>=0) s+=15;
      if(city && (d.city||'').toLowerCase()===city) s+=25;
      var rem = Number(d.remaining_quantity||d.quantity||0);
      if(need>0 && rem>=need) s+=20; else if(need>0) s+=Math.max(0, 10 - Math.abs(rem-need));
      var dl = Date.parse(d.safe_collection_deadline||''); if(!isNaN(dl)){ var hrs=(dl-Date.now())/36e5; if(hrs>0) s+= Math.max(0, 25 - Math.min(25, hrs/6)); }
      return s;
    }
    var ranked = list.map(function(d){ var o=Object.assign({},d); o.match_score=score(d); return o; }).sort(function(a,b){ return b.match_score-a.match_score; });
    return { recommendations: ranked, algorithm: 'Weighted score: category 30%, location 25%, expiry urgency 25%, quantity 20% (client-side Supabase mode)', demo:false };
  }

  async function handleSupabase(method, path, body) {
    if (path === '/api/config') return sbConfig();
    if (path === '/api/public/stats') return sbPublicStats();
    if (path === '/api/public/donations') return sbPublicDonations();
    if (path === '/api/auth/logout') { clearSession(); return { ok: true }; }
    if (path === '/api/app-insights') return { structures_used: [], recent_activity: [], review_queue: [], expiry_watch: [], note: 'App insights are available in the optional backend mode. Core app works with Supabase.' };

    if (!hasSupabase()) throw err('Supabase is not configured. Open frontend/js/config.js and paste your SUPABASE_URL and SUPABASE_ANON_KEY (Supabase Dashboard > Project Settings > API).', 500);

    if (path.indexOf('/api/auth/google') === 0) { var role = new URL('http://x' + path).searchParams.get('role') || (body && body.role) || ''; return sbGoogleUrl(role); }
    if (path === '/api/auth/login') return sbLogin(body.email, body.password, body.expected_role || '');
    if (path === '/api/auth/register') return sbRegister(body || {});
    if (path === '/api/auth/callback') return sbCallback(body || {});
    if (path === '/api/auth/me') { var m = await sbMe(); if (!m) throw err('Not authenticated.', 401); return m; }
    if (path === '/api/auth/forgot-password') return sbForgotPassword((body || {}).email || '');
    if (path === '/api/auth/reset-password') return sbResetPassword((body || {}).access_token || '', (body || {}).password || '');

    if (path === '/api/profile' && method === 'PUT') return sbProfileUpdate(body || {});
    if (path === '/api/upload' && method === 'POST') return sbUpload(body || {});
    if (path.indexOf('/api/donations/my') === 0 && method === 'GET') return sbMyDonations();
    if (path === '/api/donations' && method === 'GET') return sbListDonations(path);
    if (path === '/api/donations' && method === 'POST') return sbCreateDonation(body || {});
    var dm = path.match(/^\/api\/donations\/([^\/]+)$/); if (dm && method === 'GET') { var rows = await sbFetch('/rest/v1/donations?select=*&id=eq.'+encodeURIComponent(dm[1])+'&limit=1'); return Array.isArray(rows)?rows[0]:rows; }
    if (dm && method === 'PUT') return sbUpdateDonation(dm[1], body || {});
    if (dm && method === 'DELETE') return sbDeleteDonation(dm[1]);
    if (path.indexOf('/api/requests/my') === 0 && method === 'GET') return sbMyRequests();
    if (path === '/api/requests' && method === 'POST') return sbCreateRequest(body || {});
    var am = path.match(/^\/api\/requests\/([^\/]+)\/approve$/); if (am && method==='PUT') return sbApproveRequest(am[1], body||{});
    var rm = path.match(/^\/api\/requests\/([^\/]+)\/reject$/); if (rm && method==='PUT') return sbRejectRequest(rm[1], body||{});
    var cm = path.match(/^\/api\/requests\/([^\/]+)\/confirm-collection$/); if (cm && method==='POST') return sbConfirmCollection(cm[1]);
    if (path === '/api/donor/dashboard') return sbDonorDashboard();
    if (path === '/api/receiver/dashboard') return sbReceiverDashboard();
    if (path === '/api/admin/dashboard') return sbAdminDashboard();
    if (path.indexOf('/api/admin/') === 0) return [];
    if (path === '/api/notifications') return sbNotifications();
    if (path.indexOf('/api/recommendations') === 0) return sbRecommendations(path);

    throw err('This feature is not available in Supabase-only mode yet. Core auth, donations, and requests work.', 501, { path: path, method: method });
  }

  async function route(method, path, body, opts) {
    if (useBackend()) return request(method, path, body, opts);
    return handleSupabase(method, path, body || {});
  }

  async function me() {
    if (useBackend()) {
      if (!token() && !refreshToken()) return null;
      try {
        var u = await request('GET', '/api/auth/me');
        var merged = Object.assign({}, user() || {}, u);
        setUser(merged);
        return merged;
      } catch (e) {
        if (e && e.status === 401 && refreshToken()) {
          try {
            await backendRefreshSession();
            var retry = await request('GET', '/api/auth/me');
            var mergedRetry = Object.assign({}, user() || {}, retry);
            setUser(mergedRetry);
            return mergedRetry;
          } catch (e2) {}
        }
        clearSession();
        return null;
      }
    }
    return sbMe();
  }

  async function switchRole(role) {
    role = (role || '').toLowerCase();
    if (role !== 'donor' && role !== 'receiver') throw err('Choose donor or receiver.', 400);
    if (useBackend()) {
      await request('POST', '/api/auth/switch-role', { role: role });
      var fresh = await me();
      if (!fresh) throw err('Could not verify the portal change.', 401);
      return fresh;
    }
    var t = await ensureFreshToken();
    if (!t) throw err('Authentication required.', 401);
    var authUser = await sbFetch('/auth/v1/user', { accessToken: t });
    if (!authUser || !authUser.id) throw err('Invalid session.', 401);
    var profile = await sbGetProfile(t, authUser.id);
    if (!profile) throw err('Application profile not found.', 403);
    if (profile.role !== role) {
      await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(authUser.id), {
        method: 'PATCH', accessToken: t, prefer: 'return=minimal', body: { role: role }
      });
      await sbEnsureRoleRow({ id: authUser.id, role: role, full_name: profile.full_name, email: profile.email || authUser.email || '' }, t, { strict: false });
      profile = await sbGetProfile(t, authUser.id);
    }
    var merged = Object.assign({}, user() || {}, {
      id: authUser.id,
      email: authUser.email || profile.email || '',
      role: profile.role,
      full_name: profile.full_name || '',
      city: profile.city || '',
      demo: false
    });
    setUser(merged);
    return merged;
  }

  async function login(email, password, expectedRole) {
    if (useBackend()) {
      var r = await request('POST', '/api/auth/login', { email: email, password: password, expected_role: expectedRole || '' });
      setToken(r.access_token); if (r.refresh_token) setRefreshToken(r.refresh_token);
      setUser({ id: r.id, email: r.email, role: r.role, full_name: r.full_name, city: r.city, demo: r.demo });
      var fresh = await me();
      if (!fresh) throw err('Sign-in could not be verified.', 401);
      if (expectedRole && fresh.role !== expectedRole) { clearSession(); throw err('This account does not belong to the selected portal.', 403); }
      return fresh;
    }
    return sbLogin(email, password, expectedRole);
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
    API_BASE: API_BASE, SUPABASE_URL: SB_URL, hasSupabase: hasSupabase,
    token: token, setToken: setToken, refreshToken: refreshToken, setRefreshToken: setRefreshToken,
    user: user, setUser: setUser, clearSession: clearSession,
    get: function (p, o) { return route('GET', p, null, o); },
    post: function (p, b, o) { return route('POST', p, b, o); },
    put: function (p, b, o) { return route('PUT', p, b, o); },
    del: function (p, o) { return route('DELETE', p, null, o); },
    me: me, login: login, switchRole: switchRole, homeFor: homeFor, requireRole: requireRole,
    logout: async function () {
      try { await route('POST', '/api/auth/logout', {}); } catch (e) {}
      clearSession();
      try { localStorage.removeItem('zh_oauth_role'); localStorage.removeItem('zh_pending_signup'); } catch (e) {}
    }
  };
})(window);

