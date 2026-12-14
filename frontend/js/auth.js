/* ==========================================================================
   Zero Hunger — unified authentication UI.
   Email/password, Google OAuth, forgot password and password visibility.
   Role is resolved by the C++ backend after every successful sign-in.
   ========================================================================== */
(function (global) {
  'use strict';

  var I = global.UI ? UI.icon : function () { return ''; };
  var root, msgEl, mode = 'login';

  function template() {
    return '<div class="auth-overlay" id="auth-overlay" aria-hidden="true">' +
      '<div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">' +
        '<aside class="auth-aside"><img src="/assets/hero-food.jpg" alt="Volunteers sharing surplus food">' +
          '<div class="aside-content"><div><span class="eyebrow" style="color:#fff">Zero Hunger</span>' +
          '<h3>Good food should feed people, not landfills.</h3>' +
          '<p>Join a simple, secure network of donors and receivers working together in your city.</p></div>' +
          '<p class="quote">“Every meal shared is one less meal wasted.”</p></div></aside>' +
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
      if (roleEl.value === 'donor') payload.business_name = UI.val('auth-org') || name;
      else payload.organization_name = UI.val('auth-org') || name;
      var regBtn = e.target.querySelector('[type="submit"]');
      regBtn.disabled = true; regBtn.textContent = 'Creating account…';
      try {
        var reg = await ZH.post('/api/auth/register', payload);
        if (reg.demo) {
          ok('Demo account created. You can sign in now.');
          setTimeout(function () { setMode('login'); }, 900);
        } else {
          ok(reg.message || 'Account created. Check your email to verify, then sign in.');
          setTimeout(function () { setMode('login'); }, 1400);
        }
      } catch (err) { fail(err.message); }
      regBtn.disabled = false; regBtn.textContent = 'Create My Account';
      return;
    }

    var loginBtn = e.target.querySelector('[type="submit"]');
    loginBtn.disabled = true; loginBtn.textContent = 'Signing in…';
    try {
      var user = await ZH.login(email, password);
      UI.toast('Welcome, ' + (user.full_name || user.email) + '!', 'success', 'Signed in');
      close();
      location.href = ZH.homeFor(user.role);
    } catch (err) {
      fail(err.message);
      loginBtn.disabled = false; loginBtn.textContent = 'Sign In';
    }
  }

  async function startGoogle() {
    UI.hideMessage(msgEl);
    try {
      var r = await ZH.get('/api/auth/google');
      if (!r.url) return fail(r.message || 'Google sign-in is not configured yet.');
      location.href = r.url;
    } catch (err) { fail(err.message); }
  }

  function open(next, role) {
    if (!root) return;
    setMode(next || 'login');
    if (role && ['donor', 'receiver'].indexOf(role) >= 0) {
      var radio = document.querySelector('input[name="auth-role"][value="' + role + '"]');
      if (radio) {
        radio.checked = true;
        var label = document.getElementById('auth-org-field');
        if (label) label.querySelector('label').textContent = role === 'donor' ? 'Business name' : 'Organisation name';
      }
    }
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { var el = document.getElementById('auth-email'); if (el) el.focus(); }, 60);
  }

  function close() {
    if (!root) return;
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-overlay.open')) document.body.style.overflow = '';
  }

  function init() {
    root = document.createElement('div');
    root.innerHTML = template();
    document.body.appendChild(root.firstElementChild);
    root = document.getElementById('auth-overlay');
    msgEl = document.getElementById('auth-message');
    document.getElementById('auth-close').onclick = close;
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    document.querySelectorAll('.auth-tabs button').forEach(function (b) {
      b.onclick = function () { setMode(b.dataset.mode); };
    });
    setMode('login');
    global.openAuth = open;
    global.closeAuth = close;

    var hash = location.hash.replace(/^#/, '');
    var q = new URLSearchParams(location.search).get('auth');
    if (hash === 'auth' || q === 'login' || q === 'required') open('login');
    else if (q === 'register') open('register');
    else if (q === 'donor' || q === 'receiver') open('register', q);
    if (q === 'success') UI.toast('You are signed in.', 'success', 'Welcome');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
