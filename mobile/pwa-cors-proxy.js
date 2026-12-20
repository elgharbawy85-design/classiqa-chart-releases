// Routes CORS-blocked market data requests through the Cloudflare Worker on GitHub Pages PWA.
// Inactive in Capacitor (Android/iOS native) and local dev server.
(function () {
  if (typeof window === 'undefined' || window.Capacitor) return;
  if (window.location.hostname !== 'elgharbawy85-design.github.io') return;

  var PROXY_BASE = 'https://classiqa-proxy.elgharbawy85.workers.dev/?url=';
  var PROXIED_HOSTS = {
    'query1.finance.yahoo.com': true,
    'query2.finance.yahoo.com': true,
    'fc.yahoo.com': true
  };

  var origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      if (urlStr.indexOf('https://') === 0) {
        var parsed = new URL(urlStr);
        if (PROXIED_HOSTS[parsed.hostname]) {
          var proxiedUrl = PROXY_BASE + encodeURIComponent(urlStr);
          if (typeof input === 'string') {
            return origFetch(proxiedUrl, init);
          }
          return origFetch(new Request(proxiedUrl, input), init);
        }
      }
    } catch (_) {}
    return origFetch(input, init);
  };
})();
