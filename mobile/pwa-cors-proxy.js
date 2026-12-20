// Routes CORS-blocked market data requests through the Cloudflare Worker on GitHub Pages PWA.
// Inactive in Capacitor (Android/iOS native) and local dev server.
(function () {
  if (typeof window === 'undefined' || window.Capacitor) return;
  if (window.location.hostname !== 'elgharbawy85-design.github.io') return;

  var PROXIES = [
    'https://classiqa-proxy.elgharbawy85.workers.dev/?url=',
    'https://corsproxy.io/?url=',
    'https://api.allorigins.win/raw?url='
  ];
  var PROXIED_HOSTS = {
    'query1.finance.yahoo.com': true,
    'query2.finance.yahoo.com': true,
    'fc.yahoo.com': true
  };

  var origFetch = window.fetch.bind(window);
  function fetchWithFallback(targetUrl, init, input) {
    var i = 0;
    function tryNext(lastErr) {
      if (i >= PROXIES.length) {
        return Promise.reject(lastErr || new Error('All CORS proxies failed'));
      }
      var proxiedUrl = PROXIES[i++] + encodeURIComponent(targetUrl);
      var req = (typeof input === 'string') ? proxiedUrl : new Request(proxiedUrl, input);
      return origFetch(req, init).then(function (res) {
        if (res && res.ok) return res;
        if (i < PROXIES.length) return tryNext(new Error('HTTP ' + (res ? res.status : 0)));
        return res;
      }, function (err) {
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
