# Vendored: TradingView Lightweight Charts™ 5.0.8

* File: `lightweight-charts.standalone.production.js` — the unmodified npm build `lightweight-charts@5.0.8/dist/lightweight-charts.standalone.production.js`
  (180,427 bytes, about 55 KB gzipped), SHA-256 `bcdca2a528db7c9b386918c99c544bde3eda3f0204ec2d23a64411d4cb4686c9`.
* Licence: Apache License 2.0 (`LICENSE`, copied from the same npm package). The licence/copyright header inside the bundle is kept:
  "TradingView Lightweight Charts™ v5.0.8 — Copyright (c) 2025 TradingView, Inc. — Licensed under Apache License 2.0".
  The npm package ships no separate NOTICE file.
* Attribution: the chart footer shows "Powered by TradingView Lightweight Charts™" linking to https://www.tradingview.com/ and the
  "Notices" dialog lists the licence terms (see ClassiQa-Chart-Phase1.html).
* Why it is vendored: the page used to load it from unpkg.com with a blocking `<script>` in `<head>`, so a slow unpkg froze the whole page
  (blank, no chart, no Pine) until it answered. Now it loads from the same origin as the page.
* To update: replace the file with the new exact build, update the version/size/hash here and in the Notices dialog, run the browser suites.
