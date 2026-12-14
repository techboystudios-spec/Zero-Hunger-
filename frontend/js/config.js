/* ==========================================================================
   Deployment configuration.

   Leave ZH_API_BASE empty when the frontend and API are served from one
   domain (recommended on Vercel — see vercel.json). For local development
   with the C++ server on another port, set it to http://localhost:8080,
   or append ?api=http://localhost:8080 to any page URL.
   ========================================================================== */
(function (global) {
  'use strict';
  var fromQuery = new URLSearchParams(location.search).get('api');
  var meta = document.querySelector('meta[name="zh-api-base"]');
  var value = fromQuery || global.ZH_API_BASE || (meta ? meta.content : '') || '';
  // Local development convenience: when opened from localhost/127.0.0.1 with no
  // explicit API base, default to the local C++ backend.
  if (!value) {
    var host = location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') value = 'http://localhost:8080';
  }
  global.ZH_API_BASE = value.replace(/\/$/, '');
})(window);
