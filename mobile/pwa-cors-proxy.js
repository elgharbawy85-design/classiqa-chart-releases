// Routes CORS-blocked market data requests through the Cloudflare Worker on GitHub Pages PWA.
// Inactive in Capacitor (Android/iOS native) and local dev server.
(function () {
  if (typeof window === 'undefined' || window.Capacitor) return;
  if (window.location.hostname !== 'elgharbawy85-design.github.io') return;

  var PROXIES = [
    'https://api.allorigins.win/raw?url=',
    'https://api.codetabs.com/v1/proxy?quest='
  ];
  var PROXIED_HOSTS = {
    'query1.finance.yahoo.com': true,
    'query2.finance.yahoo.com': true,
    'fc.yahoo.com': true
  };
  var TIMEOUT_MS = 8000;
  var COOLDOWN_MS = 60000;
  var failedUntil = {};

  var origFetch = window.fetch.bind(window);
  function fetchWithTimeout(req, init) {
    if (typeof AbortController === 'undefined') return origFetch(req, init);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    var opts = Object.assign({}, init || {}, { signal: ctrl.signal });
    return origFetch(req, opts).finally(function () { clearTimeout(timer); });
  }

  function fetchWithFallback(targetUrl, init, input) {
    var now = Date.now();
    var list = PROXIES.filter(function (p) { return !failedUntil[p] || failedUntil[p] < now; });
    if (!list.length) list = PROXIES.slice();
    var i = 0;
    function tryNext(lastErr) {
      if (i >= list.length) {
        return Promise.reject(lastErr || new Error('All CORS proxies failed'));
      }
      var proxy = list[i++];
      var proxiedUrl = proxy + encodeURIComponent(targetUrl);
      var req = (typeof input === 'string') ? proxiedUrl : new Request(proxiedUrl, input);
      return fetchWithTimeout(req, init).then(function (res) {
        if (res && res.ok) return res;
        failedUntil[proxy] = Date.now() + COOLDOWN_MS;
        if (i < list.length) return tryNext(new Error('HTTP ' + (res ? res.status : 0)));
        return res;
      }, function (err) {
        failedUntil[proxy] = Date.now() + COOLDOWN_MS;
        return tryNext(err);
      });
    }
    return tryNext();
  }

  window.fetch = function (input, init) {
    try {
      var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      if (urlStr.indexOf('https://') === 0) {
        var parsed = new URL(urlStr);
        if (PROXIED_HOSTS[parsed.hostname]) {
          return fetchWithFallback(urlStr, init, input);
        }
      }
    } catch (_) {}
    return origFetch(input, init);
  };
})();
