/* عامل خدمة رُحب لنسخة GitHub Pages — يُولَّد عند النشر (scripts/stage-pages.sh). إصدار: c0d7b3cad3
 * - نطاق /ruhb-app/ فقط.
 * - التنقل (الصفحات، ومنها /barista و/card): الشبكة أولاً، ودون اتصال نرجع لهيكل التطبيق المخزن.
 * - ملفات /assets/ المُجزّأة: التخزين أولاً (أسماؤها تتغير مع كل نشر).
 * - الـAPI: الشبكة أولاً. نعترض ونخزّن فقط القوائم العامة (/api/menu و/api/wallet/status) — لا نخزّن بيانات الحساب.
 * - skipWaiting + clients.claim وحذف الذاكرات القديمة عند التفعيل حتى لا يعلق أي نشر على نسخة قديمة.
 */
const VERSION = 'c0d7b3cad3';
const CACHE = `ruhb-${VERSION}`;
const BASE = '/ruhb-app/';
const SHELL = `${BASE}index.html`;
const PRECACHE = [SHELL, `${BASE}manifest.json`, `${BASE}favicon.svg`, ...["AccountScreen-BC5wG-SL.js", "AddCarSheet-D2bOsvFz.js", "AnalyticsScreen-CwUXWAPE.js", "AuthScreen-CxAzaHAV.js", "BaristaApp-DPJ4IMJB.js", "CartScreen-DOrLhe6R.js", "OrdersScreen-DdodSz32.js", "PaymentSuccess-CZ3uF6di.js", "PickupSheet-BkjI_0Vj.js", "ProductDetail-Dyy0P_mF.js", "TopUpSheet-CTFyptnP.js", "arrow-right-B77mDu0E.js", "chart-column-CBZeICtR.js", "circle-check--jqIYcGi.js", "credit-card-Bc0OIMfV.js", "index-DXeK4WzF.js", "index-hzbxySXC.css", "orderTime-CbJ5u-lp.js", "package-check-BO5Rub7t.js", "phone-M_IbDXki.js", "star-B5LIUf9A.js", "trash-DM_t9SIG.js"].map((f) => `${BASE}assets/${f}`)];
const API_CACHEABLE = [/\/api\/menu$/, /\/api\/wallet\/status$/, /\/icons\/[\w@.-]+\.png$/];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirstNavigation(request) {
  try {
    const res = await fetch(request, { cache: 'no-store' });
    // /barista و/card تُخدم عبر 404.html (حالة 404) لكنها هيكل التطبيق نفسه
    if (res.status === 200 && new URL(request.url).pathname === BASE) {
      const c = await caches.open(CACHE);
      c.put(SHELL, res.clone());
    }
    return res;
  } catch {
    const cached = await caches.match(SHELL);
    return cached || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) (await caches.open(CACHE)).put(request, res.clone());
  return res;
}

async function networkFirst(request, store) {
  try {
    const res = await fetch(request);
    if (store && res.ok) (await caches.open(CACHE)).put(request, res.clone());
    return res;
  } catch {
    const cached = store ? await caches.match(request) : null;
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'network' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.pathname.startsWith(BASE)) {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (url.origin === self.location.origin && url.pathname.startsWith(`${BASE}assets/`)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // بقية طلبات الـAPI (الحساب والطلبات) تمر مباشرة للشبكة دون تخزين
  if (API_CACHEABLE.some((re) => re.test(url.pathname))) {
    event.respondWith(networkFirst(request, true));
  }
});
