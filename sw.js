// VetCalc PRO - Service Worker
const CACHE_NAME = 'vetcalc-pro-v60';
const ASSETS = [
  './',
  './index.html',
  './data/drugs_main.js',
  './src/app_calc.js',
  './src/app_main.js',
  './src/app_ui.js',
  './manifest.json'
];
// 集計用。取れなくても install を止めない（広告ブロッカー等で弾かれた端末でも更新できるように）
const OPTIONAL = ['./src/gc.js', './src/count.v5.js'];

// インストール時：全アセットをキャッシュ
// ※ skipWaiting()を削除 → 更新通知を出してからユーザー操作で切り替える
self.addEventListener('install', e => {
  // cache.addAll()はブラウザのHTTPキャッシュ経由で古い内容を取得することがあるため、
  // {cache:'reload'}で明示的にネットワークから再取得する
  // さらに push 直後は GitHub Pages が古い控えを返すことがあるので、取得する URL にだけ版を付ける（保存は元の URL）
  const fresh = url => url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sw=' + CACHE_NAME;
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.all(
        ASSETS.map(url =>
          fetch(fresh(url), { cache: 'reload' }).then(res => {
            if (!res.ok) throw new Error('fetch failed: ' + url);
            return cache.put(url, res);
          })
        )
      ).then(() => Promise.all(
        OPTIONAL.map(url =>
          fetch(fresh(url), { cache: 'reload' }).then(res => {
            if (res.ok) return cache.put(url, res);
          }).catch(() => {})
        )
      ));
    })
  );
});

// アクティベート時：古いキャッシュを削除
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// フェッチ：キャッシュ優先、失敗時はネットワーク
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        const clone = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

// メッセージ受信：SKIP_WAITINGでユーザー操作後に切り替え
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
