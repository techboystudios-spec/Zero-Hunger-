/* ==========================================================================
   Deployment configuration (Vercel + Supabase only).

   SETUP (one-time):
   1) Create a Supabase project.
   2) In Supabase SQL Editor run: database/schema.sql then database/rls_policies.sql
   3) Supabase Auth > URL Configuration:
      - Site URL: https://YOUR-VERCEL-APP.vercel.app
      - Redirect URLs: https://YOUR-VERCEL-APP.vercel.app/auth-callback.html
                       https://YOUR-VERCEL-APP.vercel.app/reset-password.html
   4) Supabase Auth > Providers > Google: enable it (for Google sign-in).
   5) Paste your values below.

   Optional: if you deploy the C++ backend later, set ZH_API_BASE to that backend URL.
   ========================================================================== */
(function (global) {
  'use strict';
  var fromQuery = new URLSearchParams(location.search).get('api');
  var meta = document.querySelector('meta[name="zh-api-base"]');
  var sbUrlMeta = document.querySelector('meta[name="zh-supabase-url"]');
  var sbKeyMeta = document.querySelector('meta[name="zh-supabase-anon-key"]');
  var value = fromQuery || global.ZH_API_BASE || (meta ? meta.content : '') || '';

  // ====== PASTE YOUR SUPABASE PROJECT VALUES HERE ======
  var SUPABASE_URL = 'https://moptplfuhjjtqxwstedr.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_srEtk1bQ4LBb6qQmbUmn3Q_9FdH0Zeu'; // public/publishable key (safe in frontend)
  // ======================================================

  global.ZH_SUPABASE_URL = (global.ZH_SUPABASE_URL || (sbUrlMeta ? sbUrlMeta.content : '') || SUPABASE_URL || '').replace(/\/$/, '');
  global.ZH_SUPABASE_ANON_KEY = global.ZH_SUPABASE_ANON_KEY || (sbKeyMeta ? sbKeyMeta.content : '') || SUPABASE_ANON_KEY || '';

  // Local dev convenience: only default to local C++ backend when Supabase is NOT configured.
  if (!value && !(global.ZH_SUPABASE_URL && global.ZH_SUPABASE_ANON_KEY)) {
    var host = location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') value = 'http://localhost:8080';
  }

  global.ZH_API_BASE = (value || '').replace(/\/$/, '');
})(window);
