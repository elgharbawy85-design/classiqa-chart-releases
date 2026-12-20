(function (root) {
  'use strict';

  const STORAGE_KEY = 'cq_lang';
  const DEFAULT_LANG = 'en';
  const SUPPORTED_LANGS = ['en', 'ar'];

  const DICTIONARIES = {
    en: {
      // Bottom navigation tabs
      'nav.watchlist': 'Watchlist',
      'nav.chart': 'Chart',
      'nav.news': 'News',
      'nav.explore': 'Explore',
      'nav.community': 'Community',
      'nav.menu': 'Menu',

      // Header / Market Bias / Watchlist
      'header.market_bias': 'Market Bias',
      'bias.neutral': 'Neutral',
      'bias.bullish': 'Bullish',
      'bias.bearish': 'Bearish',
      'bias.strong_bullish': 'Strong Bullish',
      'bias.strong_bearish': 'Strong Bearish',
      'watchlist.title': 'Watchlist',
      'watchlist.search_placeholder': 'Search symbol...',
      'watchlist.filter_all': 'All',
      'watchlist.filter_crypto': 'Crypto',
      'watchlist.filter_egx': 'EGX',
      'watchlist.filter_forex': 'Forex',
      'watchlist.filter_metals': 'Metals',
      'watchlist.col_symbol': 'Symbol',
      'watchlist.col_last': 'Last',
      'watchlist.col_chg': 'Chg%',

      // Menu & Settings sections
      'menu.title': 'Menu',
      'menu.back_to_chart': 'Back to Chart',
      'menu.preferences_language': 'PREFERENCES & LANGUAGE',
      'menu.language_label': 'Language',
      'menu.lang_en': 'English',
      'menu.lang_ar': 'العربية',
      'menu.analysis_workspace': 'ANALYSIS & WORKSPACE',
      'menu.chart_display': 'CHART & DISPLAY',
      'menu.more': 'More',
      'menu.mti': 'Multi-Timeframe Bias (MTI)',
      'menu.pine_editor': 'ClassiQa Script Editor',
      'menu.indicator_settings': 'Indicator Settings & Presets',
      'menu.fng_index': 'Fear & Greed Index (Alternative.me)',
      'menu.search_symbol': 'Search Symbol',
      'menu.switch_day': 'Switch to Day Mode',
      'menu.switch_night': 'Switch to Night Mode',
      'menu.hide_legend': 'Hide Chart Legend',
      'menu.show_legend': 'Show Chart Legend',
      'menu.reset_scale': 'Reset Price & Time Scale',
      'menu.refresh_history': 'Refresh Candle History',
      'menu.alerts': 'Alerts',
      'menu.news': 'News',
      'menu.coming_soon': 'Coming soon',
      'menu.notices': 'Attribution & Open-Source Notices',
      'menu.about': 'About',

      // About screen
      'about.title': 'About ClassiQa Chart',
      'about.tagline': 'Analyze · Plan · Trade · Beyond',
      'about.version': 'Version',
      'about.features': 'Features',
      'about.mtf': 'Multi-Timeframe Analysis',

      // Explore & Community
      'explore.search_binance': 'Search Binance Spot Pairs',
      'explore.crypto_fng': 'Crypto Fear & Greed Index',
      'explore.title': 'Explore & Screener',
      'explore.desc': 'Market discovery, top movers, and screener filters are coming soon. Use Search above or Watchlist to switch any live Binance Spot or EGX symbol.',
      'community.title': 'Community',
      'community.desc': 'Community chart ideas, scripts, and shared setups are coming soon.',
      'search.select_symbol': 'Select Symbol',
      'search.close': 'Close search',

      // Indicators picker & Settings modal
      'indicators.title': 'ClassiQa Indicators',
      'indicators.search_placeholder': 'Search indicators...',
      'indicators.cat_technicals': 'Technicals',
      'indicators.cat_classiqa': 'ClassiQa Indicators',
      'indicators.cat_scripts': 'My Scripts',
      'indicators.wavy_tunnel': 'Wavy Tunnel',
      'indicators.wavy_tunnel_elite': 'Wavy Tunnel Elite',
      'indicators.smc_ema_pp': 'SMC+EMA+PP',
      'indicators.ema_stack': 'Ramy85 EMA 10 / 20 / 50 / 100 / 200',
      'indicators.ewo': 'Elliott Wave Oscillator (EWO)',
      'settings.title': 'Settings',
      'settings.tab_inputs': 'Inputs',
      'settings.tab_style': 'Style',
      'settings.tab_visibility': 'Visibility',
      'settings.ok': 'Ok',
      'settings.cancel': 'Cancel',
      'settings.save_default': 'Save as default',
      'settings.reset': 'Reset',

      // Drawing toolbar & templates
      'drawing.crosshair': 'Crosshair',
      'drawing.trendline': 'Trend Line',
      'drawing.fib': 'Fib Retracement',
      'drawing.brush': 'Brush',
      'drawing.text': 'Text',
      'drawing.measure': 'Measure',
      'drawing.zoom': 'Zoom',
      'drawing.magnet': 'Magnet Mode',
      'drawing.lock': 'Lock All Drawings',
      'drawing.unlock': 'Unlock All Drawings',
      'drawing.hide': 'Hide All Drawings',
      'drawing.delete': 'Remove Drawings',
      'drawing.save_template': 'Save drawing template...',
      'drawing.apply_default': 'Apply default',

      // Fear & Greed widget
      'fng.title': 'Fear & Greed',
      'fng.market': 'Market',
      'fng.symbol': 'Symbol',
      'fng.extreme_fear': 'Extreme Fear',
      'fng.fear': 'Fear',
      'fng.neutral': 'Neutral',
      'fng.greed': 'Greed',
      'fng.extreme_greed': 'Extreme Greed',
      'fng.egx_breadth': 'EGX Breadth',
      'fng.advancers': 'Advancers',
      'fng.decliners': 'Decliners',
      'fng.unchanged': 'Unchanged',
      'fng.last_update': 'Last update',
      'fng.source': 'Source: Alternative.me',
      'fng.disclaimer': 'Market-wide crypto sentiment, informational only. Not trading advice.',

      // Market News UI
      'news.header_title': 'Market News',
      'news.refresh': 'Refresh news',
      'news.search_placeholder': 'Search news...',
      'news.cat_all': 'All',
      'news.cat_egx': 'EGX',
      'news.cat_btc': 'Bitcoin BTC',
      'news.cat_gold': 'Gold',
      'news.cat_dxy': 'USD DXY',
      'news.error_title': 'Failed to load news',
      'news.retry': 'Retry',
      'news.empty_title': 'No matching news',
      'news.empty_desc': 'Try changing the category or search query, or tap refresh.',
      'news.network_error': 'Network error',

      // Watchlist filter
      'watchlist.filter_placeholder': 'Filter watchlist',

      // Sentiment (Local & Market F&G)
      'sentiment.local_title': 'Local Sentiment',
      'sentiment.market_title': 'Market Sentiment F&G',
      'sentiment.tab_symbol': 'Symbol',
      'sentiment.tab_market': 'Market',
      'sentiment.extreme_greed': 'Extreme Greed',
      'sentiment.greed': 'Greed',
      'sentiment.neutral': 'Neutral',
      'sentiment.fear': 'Fear',
      'sentiment.extreme_fear': 'Extreme Fear',
      'sentiment.momentum_rsi': 'Momentum (RSI 14)',
      'sentiment.trend_ema': 'Trend (EMA 20/200)',
      'sentiment.range_50': 'Range (50)',
      'sentiment.volatility_atr': 'Volatility (ATR 14)',
      'sentiment.dir_volume': 'Directional Volume (20)',
      'sentiment.local': 'Local',
      'sentiment.local_desc': 'For the selected symbol and timeframe.',
      'sentiment.btc_global': 'BTC Global',
      'sentiment.score': 'Score',
      'sentiment.zone': 'Zone',
      'sentiment.source': 'Source',
      'sentiment.bitcoin_index': 'Bitcoin Index',
      'sentiment.egx_breadth': 'EGX Breadth',
      'sentiment.above_ema50': 'Above EMA50',
      'sentiment.advancing': 'Advancing',
      'sentiment.highs_30d': '30D Highs',
      'sentiment.egx_stocks_30': 'EGX Stocks 30',
      'sentiment.egx30_index': 'EGX30 Index',
      'sentiment.momentum': 'Momentum',
      'sentiment.trend': 'Trend',
      'sentiment.range': 'Range',
      'sentiment.volatility': 'Volatility',
      'sentiment.egx30_only': 'EGX30 Index Only',
      'sentiment.dxy_usd': 'DXY (USD)',
      'sentiment.us_dollar_index': 'US Dollar Index',
      'sentiment.gold_xau': 'Gold (XAU)',
      'sentiment.xauusd_daily': 'XAUUSD Daily',
      'sentiment.footer_feeds': 'EGX: Delayed (Cairo) • BTC: Live • Gold/DXY: Daily',
      'sentiment.disclaimer': 'Market-wide sentiment indices, informational only. Not trading advice.',

      // Drawings Sheet
      'drawing.sheet_title': 'Drawings',
      'drawing.search_placeholder': 'Search',
      'drawing.tab_gann_fib': 'Gann and Fibonacci',
      'drawing.tab_trend': 'Trend tools',
      'drawing.tab_tools': 'Tools',
      'drawing.tab_favorites': 'Favorites',
      'drawing.fib_channel': 'Fib channel',
      'drawing.fib_trend_ext': 'Trend-based fib extension',
      'drawing.fib_retracement': 'Fib retracement',
      'drawing.fib_trend_time': 'Trend-based fib time',
      'drawing.fib_speed_fan': 'Fib speed resistance fan',
      'drawing.fib_time_zone': 'Fib time zone',
      'drawing.fib_speed_arcs': 'Fib speed resistance arcs',
      'drawing.fib_spiral': 'Fib spiral',
      'drawing.fib_circles': 'Fib circles',
      'drawing.info_line': 'Info line',
      'drawing.ray': 'Ray',
      'drawing.trendline_label': 'Trendline',
      'drawing.horizontal_line': 'Horizontal line',
      'drawing.trend_angle': 'Trend angle',
      'drawing.extended_line': 'Extended line',
      'drawing.crossline': 'Crossline',
      'drawing.vertical_line': 'Vertical line',
      'drawing.horizontal_ray': 'Horizontal ray',
      'drawing.keep_drawing': 'Keep drawing',
      'drawing.eraser': 'Eraser',
      'drawing.measure': 'Measure',
      'drawing.weak_magnet': 'Weak magnet',
      'drawing.lock_all': 'Lock all drawings',
      'drawing.hide_drawings': 'Hide drawings',
      'drawing.zoom_out': 'Zoom Out',
      'drawing.zoom_in': 'Zoom In',
      'drawing.remove_all': 'Remove all objects',
      'drawing.parallel_channel': 'Parallel channel',
      'drawing.date_range': 'Date range',
      'drawing.long_position': 'Long position',
      'drawing.short_position': 'Short position',
      'drawing.rectangle': 'Rectangle',

      // Analysis Hub
      'hub.title': 'Analysis hub',
      'hub.refresh': 'Refresh',
      'hub.reset_view': 'Reset view',
      'hub.chart_settings': 'Chart settings',
      'hub.tools': 'TOOLS',
      'hub.indicators': 'Indicators',
      'hub.hide_legend': 'Hide legend',
      'hub.show_legend': 'Show legend',
      'hub.day_mode': 'Day mode',
      'hub.night_mode': 'Night mode',

      // About screen (full)
      'about.header': 'About',
      'about.subtitle': 'Professional Multi-Asset Charting Platform',
      'about.version_prefix': 'Version',
      'about.intro': 'ClassiQa Chart is a powerful and easy-to-use multi-market charting platform covering financial markets, forex, metals, and crypto — designed for traders who want more insights, better tools.',
      'about.key_features': 'Key Features',
      'about.feat_charting': 'Advanced Charting Tools',
      'about.feat_bias': 'Market Bias Intelligence',
      'about.feat_indicators': 'Powerful Indicators',
      'about.feat_fng': 'Fear & Greed Index',
      'about.feat_pine': 'Pine Script v5/v6 Support',
      'about.feat_themes': 'Light & Dark Themes',
      'about.feat_mtf': 'Multi-Timeframe Analysis',
      'about.feat_perf': 'High Performance',
      'about.dev_title': 'About the Developer',
      'about.dev_body': 'Developed with passion for the trading community and the love of technology.',
      'about.website': 'Website',
      'about.support': 'Support',
      'about.community_title': 'Join Our Community',
      'about.community_sub': 'Be part of our growing community',
      'about.footer_tagline': 'Trade Smarter... with ClassiQa',
      'about.copyright': 'All rights reserved.',

      // Opportunity Scanner
      'scanner.title': 'Scanner',
      'scanner.market_egx': 'EGX',
      'scanner.market_crypto': 'Crypto',
      'scanner.market_forex': 'Forex',
      'scanner.market_metals': 'Metals',
      'scanner.tf_15m': '15m',
      'scanner.tf_1h': '1h',
      'scanner.tf_4h': '4h',
      'scanner.tf_1d': '1D',
      'scanner.full_title': 'Opportunity Scanner',
      'scanner.subtitle': 'Scan EGX & Watchlist setups locally',
      'scanner.open_btn': 'Open Scanner',
      'scanner.strategies_label': 'Strategies',
      'scanner.market_bias': 'Market Bias',
      'scanner.match_mode_label': 'Match',
      'scanner.match_or': 'Any (OR)',
      'scanner.match_and': 'All (AND)',
      'scanner.dir_all': 'All',
      'scanner.dir_bullish': 'Bullish',
      'scanner.dir_bearish': 'Bearish',
      'scanner.scan_now': 'Scan Now',
      'scanner.scanning': 'Scanning {done}/{total}...',
      'scanner.scan_done': 'Scanned {total} symbols · {found} opportunities',
      'scanner.empty_idle': 'Tap Scan Now to scan EGX & Watchlist symbols for active setups.',
      'scanner.empty_none': 'No matching opportunities found with the current filters.',
      'scanner.no_strategy': 'Enable at least one strategy to scan.',
      'scanner.view_chart': 'View Chart',
      'scanner.back_to_opportunities': 'Opportunities',
      'scanner.entry': 'Entry',
      'scanner.line_entry': 'Entry',
      'scanner.line_target': 'Target',
      'scanner.line_sl': 'Stop Loss',
      'scanner.target': 'Target',
      'scanner.stop_loss': 'Stop Loss',
      'scanner.buy_label': 'Buy',
      'scanner.sell_label': 'Sell',
      'scanner.wte_filter_all': 'All',
      'scanner.wte_filter_bo': 'BO',
      'scanner.wte_filter_pw': 'PW',
      'scanner.wte_filter_fg': 'FG',
      'scanner.wte_badge_bo1': 'BO-1 • Tunnel Breakout',
      'scanner.wte_badge_bo2': 'BO-2 • Tunnel Bounce',
      'scanner.wte_badge_bo3': 'BO-3 • Wave Pullback',
      'scanner.wte_badge_bo4': 'BO-4 • Wave 4 Bounce',
      'scanner.wte_badge_pw': 'PW • Price to Wave',
      'scanner.wte_badge_fg': 'FG • Fill the Gap',
      'scanner.wte_cat_trend': 'Trend Following',
      'scanner.wte_cat_eot': 'End of Trend',
      'scanner.wte_confidence': 'Confidence',
      'scanner.wte_rr': 'R:R',
      'scanner.wte_tp1': 'TP1 (BE)',
      'scanner.wte_tp2': 'TP2',
      'scanner.wte_tp2_trail': 'TP2 (Trail)',
      'scanner.wte_tp3': 'TP3 (PPA)',
      'scanner.wte_sl': 'SL',
      'scanner.bias_aligned': 'Aligned with Market Bias',
      'scanner.bias_unavailable': 'Bias: N/A',
      'scanner.reason.insufficient_data': 'Insufficient history (need {min}+ bars)',
      'scanner.reason.missing_indicator_lib': 'Indicator module unavailable',
      'scanner.reason.eval_error': 'Evaluation error',
      'scanner.reason.no_setup': 'No active setup',
      'scanner.reason.wt_bull_break': 'Wave 34 breakout above tunnel with positive EWO & EMA 10',
      'scanner.reason.wt_bull_bounce': 'Bullish bounce off Wave 34 above Golden Tunnel + EWO > 0',
      'scanner.reason.wt_bull_trend': 'Bullish Golden Tunnel alignment + EMA 10 & EWO',
      'scanner.reason.wt_bear_break': 'Wave 34 breakdown below tunnel with negative EWO & EMA 10',
      'scanner.reason.wt_bear_bounce': 'Bearish rejection off Wave 34 below Golden Tunnel + EWO < 0',
      'scanner.reason.wt_bear_trend': 'Bearish Golden Tunnel alignment + EMA 10 & EWO',
      'scanner.reason.smc_bull_choch': 'Bullish CHoCH structure shift',
      'scanner.reason.smc_bull_bos': 'Bullish BOS structure break',
      'scanner.reason.smc_bull_ob': 'Price testing bullish Order Block zone',
      'scanner.reason.smc_bull_pivot': 'Bullish reaction at {level} Pivot',
      'scanner.reason.smc_bear_choch': 'Bearish CHoCH structure shift',
      'scanner.reason.smc_bear_bos': 'Bearish BOS structure break',
      'scanner.reason.smc_bear_ob': 'Price testing bearish Order Block zone',
      'scanner.reason.smc_bear_pivot': 'Bearish rejection at {level} Pivot',
      'scanner.ema_signal.bullish_stack': 'Bullish Stack',
      'scanner.ema_signal.bearish_stack': 'Bearish Stack',
      'scanner.ema_signal.bullish_pullback': 'Bullish Pullback',
      'scanner.ema_signal.bearish_pullback': 'Bearish Pullback',
      'scanner.ema_signal.bullish_cross': 'Early Cross',
      'scanner.ema_signal.bearish_cross': 'Early Cross',
      'scanner.ema_signal.neutral': 'Compression',
      'scanner.reason.ema_bull_stack': 'Full bullish EMA 10/20/50/100/200 stack',
      'scanner.reason.ema_bear_stack': 'Full bearish EMA 10/20/50/100/200 stack',
      'scanner.reason.ema_bull_pullback': 'Bullish pullback bounce in EMA 20–50 zone',
      'scanner.reason.ema_bear_pullback': 'Bearish pullback rejection in EMA 20–50 zone',
      'scanner.reason.ema_bull_cross': 'Early bullish EMA 10/20 cross above EMA 50',
      'scanner.reason.ema_bear_cross': 'Early bearish EMA 10/20 cross below EMA 50',
      'scanner.reason.ema_compression': 'Compression / sideways EMAs ({spread}% spread)'
    },

    ar: {
      // Bottom navigation tabs
      'nav.watchlist': 'قائمة المتابعة',
      'nav.chart': 'الشارت',
      'nav.news': 'الأخبار',
      'nav.explore': 'استكشاف',
      'nav.community': 'المجتمع',
      'nav.menu': 'القائمة',

      // Header / Market Bias / Watchlist
      'header.market_bias': 'اتجاه السوق',
      'bias.neutral': 'محايد',
      'bias.bullish': 'صاعد',
      'bias.bearish': 'هابط',
      'bias.strong_bullish': 'صاعد بقوة',
      'bias.strong_bearish': 'هابط بقوة',
      'watchlist.title': 'قائمة المتابعة',
      'watchlist.search_placeholder': 'ابحث عن رمز...',
      'watchlist.filter_all': 'الكل',
      'watchlist.filter_crypto': 'كريبتو',
      'watchlist.filter_egx': 'البورصة المصرية',
      'watchlist.filter_forex': 'فوركس',
      'watchlist.filter_metals': 'معادن',
      'watchlist.col_symbol': 'الرمز',
      'watchlist.col_last': 'السعر',
      'watchlist.col_chg': 'التغير%',

      // Menu & Settings sections
      'menu.title': 'القائمة',
      'menu.back_to_chart': 'العودة للشارت',
      'menu.preferences_language': 'التفضيلات واللغة',
      'menu.language_label': 'اللغة',
      'menu.lang_en': 'English',
      'menu.lang_ar': 'العربية',
      'menu.analysis_workspace': 'التحليل ومساحة العمل',
      'menu.chart_display': 'الشارت والعرض',
      'menu.more': 'المزيد',
      'menu.mti': 'اتجاه الأطر الزمنية المتعددة (MTI)',
      'menu.pine_editor': 'محرر ClassiQa Script',
      'menu.indicator_settings': 'إعدادات المؤشرات والقوالب',
      'menu.fng_index': 'مؤشر الخوف والطمع (Alternative.me)',
      'menu.search_symbol': 'بحث عن رمز',
      'menu.switch_day': 'التبديل للوضع النهاري',
      'menu.switch_night': 'التبديل للوضع الليلي',
      'menu.hide_legend': 'إخفاء وسيلة إيضاح الشارت',
      'menu.show_legend': 'إظهار وسيلة إيضاح الشارت',
      'menu.reset_scale': 'إعادة ضبط مقياس السعر والوقت',
      'menu.refresh_history': 'تحديث بيانات الشموع',
      'menu.alerts': 'التنبيهات',
      'menu.news': 'الأخبار',
      'menu.coming_soon': 'قريباً',
      'menu.notices': 'الإسناد وإشعارات المصدر المفتوح',
      'menu.about': 'حول التطبيق',

      // About screen
      'about.title': 'حول ClassiQa Chart',
      'about.tagline': 'حلّل · خطّط · تداول · انطلق',
      'about.version': 'الإصدار',
      'about.features': 'المميزات',
      'about.mtf': 'تحليل الأطر الزمنية المتعددة',

      // Explore & Community
      'explore.search_binance': 'البحث في أزواج Binance الفورية',
      'explore.crypto_fng': 'مؤشر الخوف والطمع للكريبتو',
      'explore.title': 'الاستكشاف والفلترة',
      'explore.desc': 'اكتشاف الأسواق والأكثر تحركاً وفلاتر الفرز قادمة قريباً. استخدم البحث أعلاه أو قائمة المتابعة للتبديل بين رموز Binance أو البورصة المصرية.',
      'community.title': 'المجتمع',
      'community.desc': 'أفكار الشارت والسكربتات والإعدادات المشتركة قادمة قريباً.',
      'search.select_symbol': 'اختر الرمز',
      'search.close': 'إغلاق البحث',

      // Indicators picker & Settings modal
      'indicators.title': 'مؤشرات ClassiQa',
      'indicators.search_placeholder': 'ابحث في المؤشرات...',
      'indicators.cat_technicals': 'المؤشرات الفنية',
      'indicators.cat_classiqa': 'مؤشرات ClassiQa',
      'indicators.cat_scripts': 'سكربتاتي',
      'indicators.wavy_tunnel': 'Wavy Tunnel',
      'indicators.wavy_tunnel_elite': 'Wavy Tunnel Elite',
      'indicators.smc_ema_pp': 'SMC+EMA+PP',
      'indicators.ema_stack': 'Ramy85 EMA 10 / 20 / 50 / 100 / 200',
      'indicators.ewo': 'مؤشر موجة إليوت (EWO)',
      'settings.title': 'الإعدادات',
      'settings.tab_inputs': 'المدخلات',
      'settings.tab_style': 'النمط',
      'settings.tab_visibility': 'الظهور',
      'settings.ok': 'موافق',
      'settings.cancel': 'إلغاء',
      'settings.save_default': 'حفظ كافتراضي',
      'settings.reset': 'إعادة ضبط',

      // Drawing toolbar & templates
      'drawing.crosshair': 'مؤشر التقاطع',
      'drawing.trendline': 'خط اتجاه',
      'drawing.fib': 'تصحيح فيبوناتشي',
      'drawing.brush': 'فرشاة',
      'drawing.text': 'نص',
      'drawing.measure': 'قياس',
      'drawing.zoom': 'تكبير',
      'drawing.magnet': 'وضع المغناطيس',
      'drawing.lock': 'قفل جميع الرسومات',
      'drawing.unlock': 'إلغاء قفل الرسومات',
      'drawing.hide': 'إخفاء جميع الرسومات',
      'drawing.delete': 'حذف الرسومات',
      'drawing.save_template': 'حفظ قالب الرسم...',
      'drawing.apply_default': 'تطبيق الافتراضي',

      // Fear & Greed widget
      'fng.title': 'الخوف والطمع',
      'fng.market': 'السوق',
      'fng.symbol': 'الرمز',
      'fng.extreme_fear': 'خوف شديد',
      'fng.fear': 'خوف',
      'fng.neutral': 'محايد',
      'fng.greed': 'طمع',
      'fng.extreme_greed': 'طمع شديد',
      'fng.egx_breadth': 'اتساع البورصة المصرية',
      'fng.advancers': 'الأسهم الصاعدة',
      'fng.decliners': 'الأسهم الهابطة',
      'fng.unchanged': 'دون تغيير',
      'fng.last_update': 'آخر تحديث',
      'fng.source': 'المصدر: Alternative.me',
      'fng.disclaimer': 'مؤشر معنويات سوق الكريبتو، للمعلومات فقط وليس نصيحة تداول.',

      // Market News UI
      'news.header_title': 'أخبار الأسواق',
      'news.refresh': 'تحديث الأخبار',
      'news.search_placeholder': 'بحث في الأخبار...',
      'news.cat_all': 'الكل',
      'news.cat_egx': 'البورصة المصرية EGX',
      'news.cat_btc': 'البيتكوين BTC',
      'news.cat_gold': 'الذهب Gold',
      'news.cat_dxy': 'الدولار DXY',
      'news.error_title': 'تعذر تحميل الأخبار',
      'news.retry': 'إعادة المحاولة',
      'news.empty_title': 'لا توجد أخبار مطابقة',
      'news.empty_desc': 'جرّب تغيير التصنيف أو كلمة البحث، أو اضغط تحديث.',
      'news.network_error': 'خطأ في الشبكة',

      // Watchlist filter
      'watchlist.filter_placeholder': 'ابحث في قائمة المتابعة...',

      // Sentiment (Local & Market F&G)
      'sentiment.local_title': 'معنويات السوق المحلية',
      'sentiment.market_title': 'مشاعر السوق - الخوف والطمع',
      'sentiment.tab_symbol': 'الرمز',
      'sentiment.tab_market': 'السوق',
      'sentiment.extreme_greed': 'طمع شديد',
      'sentiment.greed': 'طمع',
      'sentiment.neutral': 'محايد',
      'sentiment.fear': 'خوف',
      'sentiment.extreme_fear': 'خوف شديد',
      'sentiment.momentum_rsi': 'الزخم (RSI 14)',
      'sentiment.trend_ema': 'الاتجاه (EMA 20/200)',
      'sentiment.range_50': 'النطاق (50)',
      'sentiment.volatility_atr': 'التقلب (ATR 14)',
      'sentiment.dir_volume': 'حجم التداول الاتجاهي (20)',
      'sentiment.local': 'محلي',
      'sentiment.local_desc': 'للرمز والإطار الزمني المحدد.',
      'sentiment.btc_global': 'البيتكوين العالمي',
      'sentiment.score': 'الدرجة',
      'sentiment.zone': 'المنطقة',
      'sentiment.source': 'المصدر',
      'sentiment.bitcoin_index': 'مؤشر البيتكوين',
      'sentiment.egx_breadth': 'اتساع السوق EGX',
      'sentiment.above_ema50': 'فوق EMA50',
      'sentiment.advancing': 'صاعد',
      'sentiment.highs_30d': 'قمم 30 يوم',
      'sentiment.egx_stocks_30': '30 سهماً في EGX',
      'sentiment.egx30_index': 'مؤشر EGX30',
      'sentiment.momentum': 'الزخم',
      'sentiment.trend': 'الاتجاه',
      'sentiment.range': 'النطاق',
      'sentiment.volatility': 'التقلب',
      'sentiment.egx30_only': 'مؤشر EGX30 فقط',
      'sentiment.dxy_usd': 'مؤشر الدولار (DXY)',
      'sentiment.us_dollar_index': 'مؤشر الدولار الأمريكي',
      'sentiment.gold_xau': 'الذهب (XAU)',
      'sentiment.xauusd_daily': 'الذهب مقابل الدولار يومي',
      'sentiment.footer_feeds': 'EGX: متأخر (القاهرة) • BTC: مباشر • الذهب/الدولار: يومي',
      'sentiment.disclaimer': 'مؤشرات معنويات السوق للإرشاد فقط وليست نصيحة استثمارية.',

      // Drawings Sheet
      'drawing.sheet_title': 'أدوات الرسم',
      'drawing.search_placeholder': 'بحث...',
      'drawing.tab_gann_fib': 'جان وفيبوناتشي',
      'drawing.tab_trend': 'أدوات الاتجاه',
      'drawing.tab_tools': 'أدوات مساعدة',
      'drawing.tab_favorites': 'المفضلة',
      'drawing.fib_channel': 'قناة فيبوناتشي',
      'drawing.fib_trend_ext': 'امتداد فيبوناتشي الاتجاهي',
      'drawing.fib_retracement': 'تصحيح فيبوناتشي',
      'drawing.fib_trend_time': 'زمن فيبوناتشي الاتجاهي',
      'drawing.fib_speed_fan': 'مروحة مقاومة فيبوناتشي',
      'drawing.fib_time_zone': 'النطاق الزمني لفيبوناتشي',
      'drawing.fib_speed_arcs': 'أقواس مقاومة فيبوناتشي',
      'drawing.fib_spiral': 'حلزون فيبوناتشي',
      'drawing.fib_circles': 'دوائر فيبوناتشي',
      'drawing.info_line': 'خط معلومات',
      'drawing.ray': 'شعاع',
      'drawing.trendline_label': 'خط اتجاه',
      'drawing.horizontal_line': 'خط أفقي',
      'drawing.trend_angle': 'زاوية اتجاه',
      'drawing.extended_line': 'خط ممتد',
      'drawing.crossline': 'خط متقاطع',
      'drawing.vertical_line': 'خط عمودي',
      'drawing.horizontal_ray': 'شعاع أفقي',
      'drawing.keep_drawing': 'استمرار الرسم',
      'drawing.eraser': 'ممحاة',
      'drawing.measure': 'قياس',
      'drawing.weak_magnet': 'مغناطيس ضعيف',
      'drawing.lock_all': 'قفل كل الرسومات',
      'drawing.hide_drawings': 'إخفاء الرسومات',
      'drawing.zoom_out': 'تصغير',
      'drawing.zoom_in': 'تكبير',
      'drawing.remove_all': 'حذف كل الرسومات',
      'drawing.parallel_channel': 'قناة متوازية',
      'drawing.date_range': 'نطاق زمني',
      'drawing.long_position': 'صفقة شراء',
      'drawing.short_position': 'صفقة بيع',
      'drawing.rectangle': 'مستطيل',

      // Analysis Hub
      'hub.title': 'مركز التحليل',
      'hub.refresh': 'تحديث',
      'hub.reset_view': 'إعادة ضبط العرض',
      'hub.chart_settings': 'إعدادات الشارت',
      'hub.tools': 'الأدوات',
      'hub.indicators': 'المؤشرات',
      'hub.hide_legend': 'إخفاء الوصف',
      'hub.show_legend': 'إظهار الوصف',
      'hub.day_mode': 'الوضع النهاري',
      'hub.night_mode': 'الوضع الليلي',

      // About screen (full)
      'about.header': 'حول التطبيق',
      'about.subtitle': 'منصة احترافية للرسم البياني وتحليل الأسواق',
      'about.version_prefix': 'الإصدار',
      'about.intro': 'منصة ClassiQa Chart القوية وسهلة الاستخدام لتحليل الأسواق المالية والفوركس والمعادن والعملات الرقمية — مصممة للمتداولين الباحثين عن رؤية أعمق وأدوات أفضل.',
      'about.key_features': 'أبرز المميزات',
      'about.feat_charting': 'أدوات رسم بياني متقدمة',
      'about.feat_bias': 'ذكاء انحياز السوق',
      'about.feat_indicators': 'مؤشرات تحليل قوية',
      'about.feat_fng': 'مؤشر الخوف والطمع',
      'about.feat_pine': 'دعم Pine Script v5/v6',
      'about.feat_themes': 'الوضع النهاري والليلي',
      'about.feat_mtf': 'تحليل متعدد الأطر الزمنية',
      'about.feat_perf': 'أداء فائق السرعة',
      'about.dev_title': 'عن المطوّر',
      'about.dev_body': 'تم تطويره بشغف لمجتمع المتداولين وحب التكنولوجيا.',
      'about.website': 'الموقع الإلكتروني',
      'about.support': 'الدعم الفني',
      'about.community_title': 'انضم إلى مجتمعنا',
      'about.community_sub': 'كن جزءاً من مجتمعنا المتنامي',
      'about.footer_tagline': 'تداول بذكاء... مع ClassiQa',
      'about.copyright': 'جميع الحقوق محفوظة.',

      // Opportunity Scanner (ماسح الفرص)
      'scanner.title': 'ماسح الفرص',
      'scanner.market_egx': 'البورصة المصرية',
      'scanner.market_crypto': 'كريبتو',
      'scanner.market_forex': 'فوركس',
      'scanner.market_metals': 'معادن',
      'scanner.tf_15m': '15د',
      'scanner.tf_1h': '1س',
      'scanner.tf_4h': '4س',
      'scanner.tf_1d': 'يومي',
      'scanner.full_title': 'ماسح الفرص',
      'scanner.subtitle': 'فحص فوري لفرص البورصة المصرية وقائمة المتابعة',
      'scanner.open_btn': 'فتح ماسح الفرص',
      'scanner.strategies_label': 'الاستراتيجيات',
      'scanner.market_bias': 'اتجاه السوق',
      'scanner.match_mode_label': 'التطابق',
      'scanner.match_or': 'أي استراتيجية (OR)',
      'scanner.match_and': 'كل الاستراتيجيات (AND)',
      'scanner.dir_all': 'الكل',
      'scanner.dir_bullish': 'صاعد',
      'scanner.dir_bearish': 'هابط',
      'scanner.scan_now': 'ابدأ الفحص',
      'scanner.scanning': 'جاري الفحص {done}/{total}...',
      'scanner.scan_done': 'تم فحص {total} سهم · {found} فرصة',
      'scanner.empty_idle': 'اضغط "ابدأ الفحص" للبحث عن الفرص النشطة في البورصة المصرية وقائمة المتابعة.',
      'scanner.empty_none': 'لا توجد فرص مطابقة للفلاتر الحالية.',
      'scanner.no_strategy': 'فعّل استراتيجية واحدة على الأقل للبدء.',
      'scanner.view_chart': 'عرض الشارت',
      'scanner.back_to_opportunities': 'الفرص',
      'scanner.entry': 'الدخول',
      'scanner.line_entry': 'دخول',
      'scanner.line_target': 'هدف',
      'scanner.line_sl': 'وقف خسارة',
      'scanner.target': 'الهدف',
      'scanner.stop_loss': 'وقف الخسارة',
      'scanner.buy_label': 'شراء',
      'scanner.sell_label': 'بيع',
      'scanner.wte_filter_all': 'الكل',
      'scanner.wte_filter_bo': 'اختراق BO',
      'scanner.wte_filter_pw': 'السعر للموجة PW',
      'scanner.wte_filter_fg': 'ملء الفجوة FG',
      'scanner.wte_badge_bo1': 'BO-1 • اختراق النفق',
      'scanner.wte_badge_bo2': 'BO-2 • ارتداد النفق',
      'scanner.wte_badge_bo3': 'BO-3 • ارتداد الموجة',
      'scanner.wte_badge_bo4': 'BO-4 • ارتداد موجة 4',
      'scanner.wte_badge_pw': 'PW • السعر للموجة',
      'scanner.wte_badge_fg': 'FG • ملء الفجوة',
      'scanner.wte_cat_trend': 'مع الاتجاه',
      'scanner.wte_cat_eot': 'نهاية اتجاه',
      'scanner.wte_confidence': 'الثقة',
      'scanner.wte_rr': 'العائد/المخاطرة',
      'scanner.wte_tp1': 'TP1 (BE)',
      'scanner.wte_tp2': 'TP2',
      'scanner.wte_tp2_trail': 'TP2 (Trail)',
      'scanner.wte_tp3': 'TP3 (PPA)',
      'scanner.wte_sl': 'SL',
      'scanner.bias_aligned': 'متوافق مع اتجاه السوق',
      'scanner.bias_unavailable': 'اتجاه السوق: غير متاح',
      'scanner.reason.insufficient_data': 'بيانات تاريخية غير كافية (يتطلب {min}+ شمعة)',
      'scanner.reason.missing_indicator_lib': 'مكتبة المؤشرات غير متوفرة',
      'scanner.reason.eval_error': 'خطأ أثناء التقييم',
      'scanner.reason.no_setup': 'لا يوجد إعداد نشط',
      'scanner.reason.wt_bull_break': 'اختراق موجة 34 أعلى النفق الذهبي مع إيجابية EWO و EMA 10',
      'scanner.reason.wt_bull_bounce': 'ارتداد صاعد من موجة 34 أعلى النفق الذهبي مع EWO إيجابي',
      'scanner.reason.wt_bull_trend': 'توافق صاعد للنفق الذهبي مع EMA 10 و EWO',
      'scanner.reason.wt_bear_break': 'كسر موجة 34 أسفل النفق الذهبي مع سلبية EWO و EMA 10',
      'scanner.reason.wt_bear_bounce': 'رفض هابط من موجة 34 أسفل النفق الذهبي مع EWO سلبي',
      'scanner.reason.wt_bear_trend': 'توافق هابط للنفق الذهبي مع EMA 10 و EWO',
      'scanner.reason.smc_bull_choch': 'تغيّر هيكل صاعد (CHoCH)',
      'scanner.reason.smc_bull_bos': 'كسر هيكل صاعد (BOS)',
      'scanner.reason.smc_bull_ob': 'اختبار منطقة طلب (Order Block) صاعدة',
      'scanner.reason.smc_bull_pivot': 'ارتداد صاعد عند مستوى بيفوت {level}',
      'scanner.reason.smc_bear_choch': 'تغيّر هيكل هابط (CHoCH)',
      'scanner.reason.smc_bear_bos': 'كسر هيكل هابط (BOS)',
      'scanner.reason.smc_bear_ob': 'اختبار منطقة عرض (Order Block) هابطة',
      'scanner.reason.smc_bear_pivot': 'رفض هابط عند مستوى بيفوت {level}',
      'scanner.ema_signal.bullish_stack': 'ترتيب صاعد',
      'scanner.ema_signal.bearish_stack': 'ترتيب هابط',
      'scanner.ema_signal.bullish_pullback': 'ارتداد شرائي',
      'scanner.ema_signal.bearish_pullback': 'ارتداد بيعي',
      'scanner.ema_signal.bullish_cross': 'تقاطع مبكر',
      'scanner.ema_signal.bearish_cross': 'تقاطع مبكر',
      'scanner.ema_signal.neutral': 'تذبذب عرضي',
      'scanner.reason.ema_bull_stack': 'ترتيب صاعد كامل للمتوسطات 10/20/50/100/200',
      'scanner.reason.ema_bear_stack': 'ترتيب هابط كامل للمتوسطات 10/20/50/100/200',
      'scanner.reason.ema_bull_pullback': 'ارتداد شرائي من منطقة EMA 20–50',
      'scanner.reason.ema_bear_pullback': 'ارتداد بيعي من منطقة EMA 20–50',
      'scanner.reason.ema_bull_cross': 'تقاطع صاعد مبكر EMA 10/20 أعلى EMA 50',
      'scanner.reason.ema_bear_cross': 'تقاطع هابط مبكر EMA 10/20 أدنى EMA 50',
      'scanner.reason.ema_compression': 'تذبذب عرضي وتداخل المتوسطات (نطاق {spread}%)'
    }
  };

  function normalizeLang(lang) {
    const val = String(lang || '').trim().toLowerCase();
    return SUPPORTED_LANGS.includes(val) ? val : DEFAULT_LANG;
  }

  function readStoredLang() {
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) return normalizeLang(stored);
      }
    } catch (_) {}
    return DEFAULT_LANG;
  }

  let currentLang = readStoredLang();

  function getLang() {
    return currentLang;
  }

  function t(key, fallback) {
    const dict = DICTIONARIES[currentLang] || DICTIONARIES[DEFAULT_LANG];
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    const enDict = DICTIONARIES[DEFAULT_LANG];
    if (enDict && Object.prototype.hasOwnProperty.call(enDict, key)) {
      return enDict[key];
    }
    return fallback !== undefined ? fallback : key;
  }

  function enforceLtrIslands(scope) {
    if (typeof document === 'undefined') return;
    const container = scope || document;
    const ltrSelectors = [
      '.chart-wrapper',
      'canvas',
      '.CodeMirror',
      '.cq-script-editor',
      '#pineEditorModal textarea'
    ];
    for (const sel of ltrSelectors) {
      try {
        container.querySelectorAll(sel).forEach(el => {
          el.setAttribute('dir', 'ltr');
        });
      } catch (_) {}
    }
  }

  function applyDirection() {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const isRtl = currentLang === 'ar';
    html.lang = currentLang;
    html.setAttribute('data-lang', currentLang);
    html.dir = isRtl ? 'rtl' : 'ltr';
    if (document.body) {
      document.body.setAttribute('data-lang', currentLang);
      document.body.classList.toggle('cq-rtl', isRtl);
    }
    enforceLtrIslands(document);
  }

  function applyTranslations(scope) {
    if (typeof document === 'undefined') return;
    const container = scope || document;

    container.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key, el.textContent);
    });

    container.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key, el.getAttribute('placeholder') || ''));
    });

    container.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        const val = t(key, el.getAttribute('title') || '');
        el.setAttribute('title', val);
        if (el.hasAttribute('aria-label')) {
          el.setAttribute('aria-label', val);
        }
      }
    });

    // Update language switcher buttons if present
    container.querySelectorAll('[data-cq-lang]').forEach(btn => {
      const active = btn.getAttribute('data-cq-lang') === currentLang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    enforceLtrIslands(container);
  }

  function setLang(lang) {
    const next = normalizeLang(lang);
    currentLang = next;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch (_) {}

    applyDirection();
    if (typeof document !== 'undefined') {
      injectRtlStyles();
      applyTranslations(document);
      applyTextMap(document.body || document.documentElement, next);
    }

    if (typeof root !== 'undefined' && root.cqNewsPanel && typeof root.cqNewsPanel.refreshUI === 'function') {
      root.cqNewsPanel.refreshUI();
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('cq:lang-changed', { detail: { lang: next } }));
    }
    return next;
  }

  const TEXT_MAP_EN_TO_AR = {
    'Charts': 'الرسوم البيانية',
    'Indicators': 'المؤشرات',
    'Strategies': 'الاستراتيجيات',
    'Backtest': 'اختبار الاستراتيجية',
    'Paper': 'تداول ورقي',
    'Day Mode': 'الوضع النهاري',
    'Night Mode': 'الوضع الليلي',
    'Watchlist': 'قائمة المتابعة',
    'Crypto': 'العملات الرقمية',
    'EGX': 'البورصة المصرية',
    'Forex': 'الفوركس',
    'Metals': 'المعادن',
    'Symbol': 'الرمز',
    'Last': 'آخر سعر',
    'Chg': 'التغير',
    'Chg%': 'التغير %',
    '24h High': 'أعلى 24س',
    '24h Low': 'أدنى 24س',
    '24H PRICE RANGE': 'نطاق السعر 24س',
    'Notices': 'الإشعارات',
    'Market News': 'أخبار السوق',
    'Opportunity Scanner': 'ماسح الفرص',
    'Market Sentiment': 'معنويات السوق',
    'Paper Trading': 'التداول الورقي',
    'Strategy Tester': 'مختبر الاستراتيجيات',
    'Open Positions': 'الصفقات المفتوحة',
    'Trade History': 'سجل الصفقات',
    'Equity Curve': 'منحنى الرصيد',
    'LONG': 'شراء',
    'SHORT': 'بيع',
    'Open Paper Trade': 'فتح صفقة ورقية',
    'Reset Account': 'إعادة ضبط الحساب',
    'Balance (Cash)': 'الرصيد (نقدي)',
    'Equity': 'إجمالي المحفظة',
    'Open P&L': 'الربح/الخسارة المفتوحة',
    'Realized P&L': 'الربح/الخسارة المحققة',
    'Win Rate': 'نسبة الفوز',
    'Open / Closed': 'مفتوحة / مغلقة',
    'Live feed connected': 'البث المباشر متصل',
    'Connecting...': 'جاري الاتصال...',
    'Disconnected': 'غير متصل',
    'Search symbol (EGX, Crypto, Forex, Metals)...': 'ابحث عن رمز (البورصة، كريبتو، فوركس، معادن)...',
    'Search Binance symbol...': 'ابحث عن رمز بينانس...',
    'Search Binance symbol': 'ابحث عن رمز بينانس',
    'Filter watchlist...': 'ابحث في قائمة المتابعة...'
  };

  const TEXT_MAP_AR_TO_EN = Object.keys(TEXT_MAP_EN_TO_AR).reduce((acc, en) => {
    acc[TEXT_MAP_EN_TO_AR[en]] = en;
    return acc;
  }, {});

  function injectRtlStyles() {
    if (typeof document === 'undefined' || document.getElementById('cqI18nRtlStyle')) return;
    const style = document.createElement('style');
    style.id = 'cqI18nRtlStyle';
    style.textContent = [
      'html[dir="rtl"] .ohlc-readout, html[dir="rtl"] .price-readout, html[dir="rtl"] .chg-readout,',
      'html[dir="rtl"] #fngChip, html[dir="rtl"] #fngChipValue, html[dir="rtl"] .fng-chip,',
      'html[dir="rtl"] #liveStatusPill, html[dir="rtl"] .status-pill, html[dir="rtl"] [data-ltr="1"] {',
      '  direction: ltr !important;',
      '  unicode-bidi: isolate !important;',
      '}',
      'html[dir="rtl"] #liveStatusPill, html[dir="rtl"] .status-pill {',
      '  flex-shrink: 0;',
      '  white-space: nowrap;',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  let _applyingTextMap = false;
  function applyTextMap(rootEl, lang) {
    if (_applyingTextMap || !rootEl || typeof document === 'undefined') return;
    _applyingTextMap = true;
    try {
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent) continue;
        const tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'TEXTAREA') continue;
        if (parent.id === 'desktopLangToggleBtn' || parent.closest('.cq-lang-btn')) continue;
        const raw = node.nodeValue;
        if (!raw || !raw.trim()) continue;
        const trimmed = raw.trim();
        if (lang === 'ar') {
          if (TEXT_MAP_EN_TO_AR[trimmed]) {
            if (node.__cqOrigText === undefined) node.__cqOrigText = raw;
            node.nodeValue = raw.replace(trimmed, TEXT_MAP_EN_TO_AR[trimmed]);
          }
        } else {
          if (node.__cqOrigText !== undefined) {
            node.nodeValue = node.__cqOrigText;
          } else if (TEXT_MAP_AR_TO_EN[trimmed]) {
            node.nodeValue = raw.replace(trimmed, TEXT_MAP_AR_TO_EN[trimmed]);
          }
        }
      }
      const inputs = rootEl.querySelectorAll ? rootEl.querySelectorAll('input[placeholder], textarea[placeholder]') : [];
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        const ph = inp.getAttribute('placeholder') || '';
        if (lang === 'ar') {
          if (TEXT_MAP_EN_TO_AR[ph]) {
            if (!inp.dataset.cqOrigPh) inp.dataset.cqOrigPh = ph;
            inp.setAttribute('placeholder', TEXT_MAP_EN_TO_AR[ph]);
          }
        } else if (inp.dataset.cqOrigPh) {
          inp.setAttribute('placeholder', inp.dataset.cqOrigPh);
        } else if (TEXT_MAP_AR_TO_EN[ph]) {
          inp.setAttribute('placeholder', TEXT_MAP_AR_TO_EN[ph]);
        }
      }
    } finally {
      _applyingTextMap = false;
    }
  }

  let _lastToggleTs = 0;
  function toggleLang() {
    const now = Date.now();
    if (now - _lastToggleTs < 120) return getLang();
    _lastToggleTs = now;
    return setLang(getLang() === 'ar' ? 'en' : 'ar');
  }

  function wireDesktopLangButton() {
    if (typeof document === 'undefined') return;
    let btn = document.getElementById('desktopLangToggleBtn');
    if (!btn) {
      const topRight = document.querySelector('.top-right');
      if (topRight) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'icon-btn';
        btn.id = 'desktopLangToggleBtn';
        btn.title = 'Switch Language (AR/EN)';
        btn.setAttribute('aria-label', 'Switch Language');
        btn.style.cssText = 'font-size:11px;font-weight:800;min-width:32px;padding:0 6px;letter-spacing:0.4px;';
        const themeBtn = document.getElementById('themeToggleBtn');
        if (themeBtn && themeBtn.parentNode === topRight) {
          topRight.insertBefore(btn, themeBtn);
        } else {
          topRight.appendChild(btn);
        }
      }
    }
    if (!btn) return;
    const syncBtn = () => {
      btn.textContent = getLang() === 'ar' ? 'EN' : 'AR';
    };
    syncBtn();
    if (btn.dataset.cqLangWired !== '1') {
      btn.dataset.cqLangWired = '1';
      btn.addEventListener('click', toggleLang);
      if (typeof window !== 'undefined') {
        window.addEventListener('cq:lang-changed', syncBtn);
      }
    }
  }

  if (typeof document !== 'undefined') {
    const onReady = () => {
      injectRtlStyles();
      applyDirection();
      applyTranslations(document);
      applyTextMap(document.body || document.documentElement, getLang());
      wireDesktopLangButton();
      if (typeof MutationObserver !== 'undefined' && document.body) {
        let moTimer = null;
        const mo = new MutationObserver(() => {
          if (getLang() !== 'ar' || _applyingTextMap) return;
          if (moTimer) clearTimeout(moTimer);
          moTimer = setTimeout(() => {
            if (getLang() === 'ar') applyTextMap(document.body, 'ar');
          }, 180);
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', onReady);
    } else {
      onReady();
    }
  }

  const api = {
    STORAGE_KEY,
    DEFAULT_LANG,
    SUPPORTED_LANGS,
    DICTIONARIES,
    t,
    getLang,
    setLang,
    toggleLang,
    applyTranslations
  };

  if (root) root.cqI18n = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
