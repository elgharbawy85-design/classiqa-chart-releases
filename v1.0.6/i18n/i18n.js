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
      'indicators.cat_scripts': 'My Scripts',
      'indicators.wavy_tunnel': 'Wavy Tunnel',
      'indicators.smc_ema_pp': 'SMC+EMA+PP',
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
      'about.copyright': 'All rights reserved.'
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
      'indicators.cat_scripts': 'سكربتاتي',
      'indicators.wavy_tunnel': 'Wavy Tunnel',
      'indicators.smc_ema_pp': 'SMC+EMA+PP',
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
      'about.copyright': 'جميع الحقوق محفوظة.'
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
      applyTranslations(document);
    }

    if (typeof root !== 'undefined' && root.cqNewsPanel && typeof root.cqNewsPanel.refreshUI === 'function') {
      root.cqNewsPanel.refreshUI();
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('cq:lang-changed', { detail: { lang: next } }));
    }
    return next;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        applyDirection();
        applyTranslations(document);
      });
    } else {
      applyDirection();
      applyTranslations(document);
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
    applyTranslations
  };

  if (root) root.cqI18n = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
