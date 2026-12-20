/* ==========================================================================
   Zero Hunger — unified authentication UI.
   Works with Supabase directly (Vercel-only) or optional C++ backend.
   ========================================================================== */
(function (global) {
  'use strict';

  var I = global.UI ? UI.icon : function () { return ''; };
  var root, msgEl, mode = 'login', sessionCheck = null;

  function signedInUser() {
    if (!global.ZH || !global.ZH.me) return Promise.resolve(null);
    if (!sessionCheck) {
      sessionCheck = global.ZH.me().catch(function () { return null; }).finally(function () { sessionCheck = null; });
    }
    return sessionCheck;
  }

  function template() {
    return '<div class="auth-overlay" id="auth-overlay" aria-hidden="true">' +
      '<div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">' +
        '<aside class="auth-aside">' +
          '<img class="auth-aside-photo" src="/assets/carousel/image-3.jpeg" alt="Community members sharing food with care" loading="lazy">' +
          '<div class="auth-aside-overlay" aria-hidden="true"></div>' +
          '<div class="aside-content"><div><span class="eyebrow" style="color:#fff">Zero Hunger</span>' +
          '<h3>Good food should feed people, not landfills.</h3>' +
          '<p>Join a simple, secure network of donors and receivers working together in your city.</p>' +
          '<div class="auth-aside-points">' +
            '<span class="auth-aside-pill">' + I('leaf') + ' Share surplus food</span>' +
            '<span class="auth-aside-pill">' + I('shield') + ' Safe & trusted handovers</span>' +
            '<span class="auth-aside-pill">' + I('users') + ' Real local impact</span>' +
          '</div></div>' +
          '<div class="auth-quote-card">' +
            '<p class="quote">“If you can\'t feed a hundred people, then feed just one.”</p>' +
            '<span class="quote-by">— Mother Teresa</span>' +
          '</div></div></aside>' +
        '<div class="auth-form-side"><button class="icon-btn close-auth" id="auth-close" aria-label="Close">' + I('close') + '</button>' +
          '<h2 id="auth-title">Welcome back</h2><p class="auth-sub" id="auth-sub">Sign in to continue to your workspace.</p>' +
          '<div class="auth-tabs"><button data-mode="login" class="active">Sign In</button><button data-mode="register">Create Account</button></div>' +
          '<div id="auth-message" class="hidden"></div>' +
          '<form id="auth-form" novalidate></form>' +
          '<p class="auth-note">By continuing you agree to use this platform responsibly. Admin accounts are never publicly registered.</p>' +
        '</div></div></div>';
  }

  function loginForm() {
    return '<div class="field"><label for="auth-email">Email address</label><div class="input-wrap">' +
      I('mail').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-email" class="input input-with-icon" type="email" autocomplete="email" placeholder="you@example.com" required></div></div>' +
      '<div class="field"><label for="auth-password">Password</label><div class="input-wrap">' +
      I('lock').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-password" class="input input-with-icon" type="password" autocomplete="current-password" placeholder="Enter your password" required>' +
      '<button type="button" class="password-toggle" id="auth-toggle" aria-label="Show password">' + I('eye') + '</button></div></div>' +
      '<div class="auth-links"><label class="small muted"><input type="checkbox" id="auth-remember" checked> Remember me</label>' +
      '<button type="button" id="auth-forgot">Forgot password?</button></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Sign In</button>' +
      '<div class="divider">or continue with</div>' +
      '<button type="button" class="google-btn" id="auth-google">' + I('google') + '<span>Continue with Google</span></button>';
  }

  function registerForm() {
    return '<div class="field"><label for="auth-name">Full name</label><div class="input-wrap">' +
      I('user').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-name" class="input input-with-icon" placeholder="Your name" autocomplete="name" required></div></div>' +
      '<div class="field"><label>I want to</label><div class="field-row">' +
      '<label class="role-option"><input type="radio" name="auth-role" value="donor" checked><span>' + I('box') + '<strong>Donate food</strong><small>I have surplus food to share</small></span></label>' +
      '<label class="role-option"><input type="radio" name="auth-role" value="receiver"><span>' + I('heart') + '<strong>Find food</strong><small>I am collecting for people in need</small></span></label>' +
      '</div></div>' +
      '<div class="field"><label for="auth-email">Email address</label><div class="input-wrap">' +
      I('mail').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-email" class="input input-with-icon" type="email" autocomplete="email" placeholder="you@example.com" required></div></div>' +
      '<div class="field-row"><div class="field"><label for="auth-password">Password</label><div class="input-wrap">' +
      I('lock').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-password" class="input input-with-icon" type="password" autocomplete="new-password" placeholder="Min. 6 characters" required>' +
      '<button type="button" class="password-toggle" id="auth-toggle" aria-label="Show password">' + I('eye') + '</button></div></div>' +
      '<div class="field"><label for="auth-confirm">Confirm password</label><input id="auth-confirm" class="input" type="password" autocomplete="new-password" required></div></div>' +
      '<div class="field-row"><div class="field"><label for="auth-city">City</label><input id="auth-city" class="input" placeholder="e.g. Islamabad"></div>' +
      '<div class="field"><label for="auth-phone">Phone (optional)</label><input id="auth-phone" class="input" placeholder="0300 0000000"></div></div>' +
      '<div class="field" id="auth-org-field"><label for="auth-org">Business / organisation name</label><input id="auth-org" class="input" placeholder="Optional"></div>' +
      '<div class="field checkbox-field"><input id="auth-terms" type="checkbox"><label for="auth-terms">I confirm the information is accurate and I will follow food-safety guidance.</label></div>' +
      '<button type="submit" class="btn btn-green btn-block">Create My Account</button>' +
      '<div class="divider">or continue with</div>' +
      '<button type="button" class="google-btn" id="auth-google">' + I('google') + '<span>Continue with Google</span></button>';
  }

  function forgotForm() {
    return '<div class="field"><label for="auth-email">Email address</label><div class="input-wrap">' +
      I('mail').replace('<svg', '<svg class="input-icon"') +
      '<input id="auth-email" class="input input-with-icon" type="email" autocomplete="email" placeholder="you@example.com" required></div></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Send Reset Link</button>' +
      '<button type="button" class="btn btn-ghost btn-block" id="auth-back">Back to sign in</button>';
  }

  function setMode(next) {
    mode = next;
    var tabs = document.querySelectorAll('.auth-tabs button');
    tabs.forEach(function (b) { b.classList.toggle('active', b.dataset.mode === next); });
    var form = document.getElementById('auth-form');
    var title = document.getElementById('auth-title');
    var sub = document.getElementById('auth-sub');
    if (next === 'register') {
      form.innerHTML = registerForm();
      title.textContent = 'Create your account';
      sub.textContent = 'Choose donor or receiver — no admin sign-up.';
    } else if (next === 'forgot') {
      form.innerHTML = forgotForm();
      title.textContent = 'Reset your password';
      sub.textContent = 'We will email you a secure reset link.';
      tabs.forEach(function (b) { b.classList.remove('active'); });
    } else {
      form.innerHTML = loginForm();
      title.textContent = 'Welcome back';
      sub.textContent = 'Sign in to continue to your workspace.';
    }
    UI.hideMessage(msgEl);
    bindForm();
  }

  function bindForm() {
    var form = document.getElementById('auth-form');
    var toggle = document.getElementById('auth-toggle');
    if (toggle) toggle.onclick = function () {
      var input = document.getElementById('auth-password');
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.innerHTML = I(show ? 'eyeOff' : 'eye');
      toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    };
    var forgot = document.getElementById('auth-forgot');
    if (forgot) forgot.onclick = function () { setMode('forgot'); };
    var back = document.getElementById('auth-back');
    if (back) back.onclick = function () { setMode('login'); };
    var google = document.getElementById('auth-google');
    if (google) google.onclick = startGoogle;
    var roleInputs = form.querySelectorAll('input[name="auth-role"]');
    roleInputs.forEach(function (r) { r.onchange = function () {
      var f = document.getElementById('auth-org-field');
      if (f) f.querySelector('label').textContent = r.value === 'donor' ? 'Business name' : 'Organisation name';
    }; });
    form.onsubmit = submit;
  }

  function fail(message) { UI.showMessage(msgEl, message, 'error'); }
  function ok(message) { UI.showMessage(msgEl, message, 'success'); }

  async function submit(e) {
    e.preventDefault();
    UI.hideMessage(msgEl);
    var email = UI.val('auth-email');
    var password = UI.val('auth-password');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email address.');
    if (mode === 'forgot') {
      var btn = e.target.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        var r = await ZH.post('/api/auth/forgot-password', { email: email });
        ok(r.message || 'If that email is registered, a reset link has been sent.');
      } catch (err) { fail(err.message); }
      btn.disabled = false; btn.textContent = 'Send Reset Link';
      return;
    }
    if (password.length < 6) return fail('Password must be at least 6 characters.');

    if (mode === 'register') {
      var name = UI.val('auth-name');
      var confirm = UI.val('auth-confirm');
      var roleEl = document.querySelector('input[name="auth-role"]:checked');
      if (!name) return fail('Enter your full name.');
      if (password !== confirm) return fail('Passwords do not match.');
      if (!roleEl || ['donor', 'receiver'].indexOf(roleEl.value) < 0) return fail('Choose donor or receiver.');
      if (!UI.checked('auth-terms')) return fail('Please confirm the accuracy checkbox.');
      var payload = {
        full_name: name, email: email, password: password, role: roleEl.value,
        city: UI.val('auth-city'), phone: UI.val('auth-phone')
      };
      var btnR = e.target.querySelector('[type="submit"]');
      btnR.disabled = true; btnR.textContent = 'Creating account…';
      try {
        var reg = await ZH.post('/api/auth/register', payload);
        if (reg.needs_confirmation) { ok(reg.message || 'Account created. Check your email to confirm, then sign in.'); btnR.disabled = false; btnR.textContent = 'Create My Account'; return; }
        ok('Account created. Signing you in…');
        var user = await ZH.login(email, password, roleEl.value);
        location.href = ZH.homeFor(user.role);
      } catch (err) { fail(err.message); btnR.disabled = false; btnR.textContent = 'Create My Account'; }
      return;
    }

    var btnL = e.target.querySelector('[type="submit"]');
    btnL.disabled = true; btnL.textContent = 'Signing in…';
    try {
      var u = await ZH.login(email, password);
      location.href = ZH.homeFor(u.role);
    } catch (err) { fail(err.message); btnL.disabled = false; btnL.textContent = 'Sign In'; }
  }

  async function startGoogle() {
    UI.hideMessage(msgEl);
    try {
      var roleEl = document.querySelector('input[name="auth-role"]:checked');
      var role = (mode === 'register' && roleEl && ['donor','receiver'].indexOf(roleEl.value) >= 0) ? roleEl.value : '';
      try { if (role) localStorage.setItem('zh_oauth_role', role); else localStorage.removeItem('zh_oauth_role'); } catch (e) {}
      var path = '/api/auth/google' + (role ? ('?role=' + encodeURIComponent(role)) : '');
      var r = await ZH.get(path);
      if (!r.url) return fail(r.message || 'Google sign-in is not configured yet.');
      location.href = r.url;
    } catch (err) { fail(err.message); }
  }

  async function open(next, role) {
    if (!root) return;
    var existing = await signedInUser();
    if (existing && existing.id && ['donor', 'receiver', 'admin'].indexOf(existing.role) >= 0) {
      // A landing-page CTA is an explicit portal choice. If this account is
      // already signed in with the other role, switch it before redirecting.
      var homeRole = existing.role;
      if (role && role !== existing.role && existing.role !== 'admin' &&
          ['donor', 'receiver'].indexOf(role) >= 0 && global.ZH.switchRole) {
        try { await global.ZH.switchRole(role); homeRole = role; } catch (e) {}
      }
      location.href = global.ZH.homeFor(homeRole);
      return;
    }
    setMode(next || 'login');
    if (role && ['donor', 'receiver'].indexOf(role) >= 0) {
      var radio = document.querySelector('input[name="auth-role"][value="' + role + '"]');
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change')); }
    }
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var first = document.getElementById('auth-email') || document.getElementById('auth-name');
    if (first) first.focus();
  }

  function close() {
    if (!root) return;
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function init() {
    var mount = document.createElement('div');
    mount.innerHTML = template();
    root = mount.firstChild;
    document.body.appendChild(root);
    msgEl = document.getElementById('auth-message');
    document.getElementById('auth-close').onclick = close;
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    root.querySelectorAll('.auth-tabs button').forEach(function (btn) {
      btn.onclick = function () { setMode(btn.dataset.mode); };
    });
    setMode('login');

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-auth]');
      if (!t) return;
      e.preventDefault();
      open(t.dataset.auth, t.dataset.role || null);
    });

    var params = new URLSearchParams(location.search);
    if (params.get('auth')) {
      open(params.get('auth'), params.get('role'));
      history.replaceState({}, '', location.pathname + location.hash);
    }
  }

  global.AuthUI = { init: init, open: open, close: close };
  global.openAuth = open;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
