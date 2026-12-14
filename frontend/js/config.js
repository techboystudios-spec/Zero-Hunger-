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
  global.ZH_API_BASE = value.replace(/\/$/, '');
})(window);
