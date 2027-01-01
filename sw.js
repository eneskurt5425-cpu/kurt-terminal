```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Service Worker & Çevrimdışı Çalışma Motoru
 * Dosya: sw.js
 * Sürüm: 5.0 Enterprise PWA Cache Engine
 * Marka Görseli: icon-1798835405105.png
 * ============================================================================
 * Sorumluluklar:
 *  1. Statik uygulama kabuğunu (HTML, CSS, JS, Manifest, Logo) önbelleğe alır.
 *  2. Sürüm değişiminde eski önbellekleri güvenli şekilde temizler.
 *  3. Navigasyon isteklerinde Network-First + Offline Fallback stratejisi uygular.
 *  4. Statik varlıklarda Cache-First + arka plan tazeleme (Stale-While-Revalidate)
 *     yaklaşımıyla hızlı açılış ve çevrimdışı dayanıklılık sağlar.
 *  5. İstemci ile postMessage üzerinden önbellek sürümü, temizleme ve senkron
 *     tetikleme komutlarını haberleştirir.
 * ============================================================================
 */

/* eslint-disable no-restricted-globals */

const SW_VERSION = 'kurt-ss-v5.0.0';
const STATIC_CACHE = `${SW_VERSION}-static`;
const RUNTIME_CACHE = `${SW_VERSION}-runtime`;
const TELEMETRY_CACHE = `${SW_VERSION}-telemetry`;

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon-1798835405105.png',
  './security.js',
  './auth.js',
  './exam_engine.js',
  './admin_panel.js',
  './app.js',
  './kurt_ss_integrity_engine.js'
];

const SYNC_TAG = 'kurt-ss-offline-sync';
const MAX_RUNTIME_ENTRIES = 60;
const FETCH_TIMEOUT_MS = 8500;
const CACHE_TTL_MS = {
  manifest: 1000 * 60 * 30,
  assets: 1000 * 60 * 60 * 24
};

const CachePolicyEngine = {
  classify(request) {
    const url = new URL(request.url);
    const path = url.pathname.toLowerCase();

    if (request.mode === 'navigate' || path.endsWith('.html')) {
      return { strategy: 'network-first', cacheName: RUNTIME_CACHE, ttlMs: 0 };
    }
    if (path.endsWith('manifest.json')) {
      return { strategy: 'stale-while-revalidate', cacheName: STATIC_CACHE, ttlMs: CACHE_TTL_MS.manifest };
    }
    if (/\.(png|jpg|jpeg|webp|svg|ico)$/.test(path)) {
      return { strategy: 'cache-first', cacheName: STATIC_CACHE, ttlMs: CACHE_TTL_MS.assets };
    }
    if (/\.(css|js)$/.test(path)) {
      return { strategy: 'stale-while-revalidate', cacheName: RUNTIME_CACHE, ttlMs: CACHE_TTL_MS.assets };
    }
    return { strategy: 'network-first', cacheName: RUNTIME_CACHE, ttlMs: 0 };
  },

  isExpired(response, ttlMs) {
    if (!response || !ttlMs) return false;
    const cachedAtHeader = response.headers.get('x-kurt-sw-cached-at');
    if (!cachedAtHeader) return false;
    const cachedAt = Number(cachedAtHeader);
    if (!Number.isFinite(cachedAt)) return false;
    return Date.now() - cachedAt > ttlMs;
  }
};

const TelemetryRecorder = {
  counters: {
    installs: 0,
    activations: 0,
    networkHits: 0,
    cacheHits: 0,
    fallbackHits: 0,
    fetchTimeouts: 0,
    syncEvents: 0
  },

  increment(key) {
    if (Object.prototype.hasOwnProperty.call(this.counters, key)) {
      this.counters[key] += 1;
    }
  },

  snapshot() {
    return {
      version: SW_VERSION,
      counters: { ...this.counters },
      updatedAt: new Date().toISOString()
    };
  },

  async persist() {
    try {
      const cache = await caches.open(TELEMETRY_CACHE);
      const body = JSON.stringify(this.snapshot());
      const res = new Response(body, {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
      await cache.put('/__kurt_ss_sw_telemetry__', res);
    } catch {
      // Sessiz geç
    }
  }
};

function fetchWithTimeout(request, timeoutMs = FETCH_TIMEOUT_MS) {
  if (typeof AbortController === 'undefined') {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal })
    .catch((err) => {
      if (err && err.name === 'AbortError') {
        TelemetryRecorder.increment('fetchTimeouts');
      }
      throw err;
    })
    .finally(() => clearTimeout(timer));
}

async function stampResponse(response) {
  const headers = new Headers(response.headers);
  headers.set('x-kurt-sw-cached-at', String(Date.now()));
  headers.set('x-kurt-sw-version', SW_VERSION);
  const blob = await response.clone().blob();
  return new Response(blob, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function trimCacheEntries(cacheName, maxEntries = MAX_RUNTIME_ENTRIES) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } catch {
    // Kota temizliği başarısız olursa akışı bozma
  }
}

async function broadcastToClients(message) {
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach((client) => {
      if (client && typeof client.postMessage === 'function') {
        client.postMessage(message);
      }
    });
  } catch {
    // Sessiz geç
  }
}

/**
 * Yardımcı: İsteğin aynı kökene (same-origin) ait olup olmadığını kontrol eder.
 */
function isSameOrigin(requestUrl) {
  try {
    const parsed = new URL(requestUrl);
    return parsed.origin === self.location.origin;
  } catch {
    return false;
  }
}

/**
 * Yardımcı: Önbelleğe güvenli yazma (hatalı yanıtları veya opak hataları yutar).
 */
async function safeCachePut(cacheName, request, response) {
  if (!response || !response.ok) return;
  try {
    const stamped = await stampResponse(response);
    const cache = await caches.open(cacheName);
    await cache.put(request, stamped);
    if (cacheName === RUNTIME_CACHE) {
      await trimCacheEntries(cacheName, MAX_RUNTIME_ENTRIES);
    }
  } catch {
    // Kota veya ağ hatası durumunda sessizce geç
  }
}

/**
 * 1. INSTALL: Temel uygulama kabuğunu önbelleğe alır.
 */
self.addEventListener('install', (event) => {
  TelemetryRecorder.increment('installs');
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        CORE_ASSETS.map(async (asset) => {
          try {
            const req = new Request(asset, { cache: 'reload' });
            const res = await fetchWithTimeout(req, FETCH_TIMEOUT_MS);
            if (res && res.ok) {
              const stamped = await stampResponse(res);
              await cache.put(asset, stamped);
            }
          } catch {
            // Tek bir varlık başarısız olursa kurulumu bloklama
          }
        })
      );
      await TelemetryRecorder.persist();
      await self.skipWaiting();
    })()
  );
});

/**
 * 2. ACTIVATE: Eski sürüm önbellekleri temizler ve istemci kontrolünü alır.
 */
self.addEventListener('activate', (event) => {
  TelemetryRecorder.increment('activations');
  event.waitUntil(
    (async () => {
      const validCaches = new Set([STATIC_CACHE, RUNTIME_CACHE, TELEMETRY_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !validCaches.has(key))
          .map((oldKey) => caches.delete(oldKey))
      );
      await self.clients.claim();
      await TelemetryRecorder.persist();

      await broadcastToClients({
        type: 'SW_ACTIVATED',
        version: SW_VERSION,
        telemetry: TelemetryRecorder.snapshot(),
        timestamp: new Date().toISOString()
      });
    })()
  );
});

/**
 * 3. FETCH: Politika tabanlı önbellek stratejileri (Network-First / Cache-First / SWR).
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') return;

  if (!isSameOrigin(request.url)) {
    return;
  }

  const policy = CachePolicyEngine.classify(request);

  // HTML / Navigasyon istekleri
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetchWithTimeout(request, FETCH_TIMEOUT_MS);
          TelemetryRecorder.increment('networkHits');
          await safeCachePut(RUNTIME_CACHE, request, networkResponse);
          return networkResponse;
        } catch {
          const cachedPage = await caches.match(request);
          if (cachedPage) {
            TelemetryRecorder.increment('cacheHits');
            return cachedPage;
          }
          const fallbackIndex = await caches.match('./index.html');
          if (fallbackIndex) {
            TelemetryRecorder.increment('fallbackHits');
            return fallbackIndex;
          }
          TelemetryRecorder.increment('fallbackHits');
          return new Response(
            '<!doctype html><html lang="tr"><meta charset="utf-8"><title>KURT SS — Çevrimdışı</title><body style="background:#060b14;color:#f8fafc;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;padding:24px;"><div><h2>KURT SS (KURT Sınav Sistemi)</h2><p style="color:#94a3b8">İnternet bağlantısı bulunamadı. Lütfen bağlantınızı kontrol edip yeniden deneyin.</p></div></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // Cache-First (Görseller / Logolar)
  if (policy.strategy === 'cache-first') {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached && !CachePolicyEngine.isExpired(cached, policy.ttlMs)) {
          TelemetryRecorder.increment('cacheHits');
          return cached;
        }
        try {
          const fresh = await fetchWithTimeout(request, FETCH_TIMEOUT_MS);
          TelemetryRecorder.increment('networkHits');
          await safeCachePut(policy.cacheName, request, fresh);
          return fresh;
        } catch {
          if (cached) {
            TelemetryRecorder.increment('fallbackHits');
            return cached;
          }
          return new Response('', { status: 503, statusText: 'Service Unavailable' });
        }
      })()
    );
    return;
  }

  // Stale-While-Revalidate / Varsayılan
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      const networkPromise = fetchWithTimeout(request, FETCH_TIMEOUT_MS)
        .then(async (response) => {
          TelemetryRecorder.increment('networkHits');
          await safeCachePut(policy.cacheName, request, response);
          return response;
        })
        .catch(() => null);

      if (cached) {
        TelemetryRecorder.increment('cacheHits');
        event.waitUntil(networkPromise);
        return cached;
      }

      const fresh = await networkPromise;
      if (fresh) return fresh;

      TelemetryRecorder.increment('fallbackHits');
      return new Response('', { status: 503, statusText: 'Service Unavailable' });
    })()
  );
});

/**
 * 4. BACKGROUND SYNC: Çevrimdışı kuyruk senkronizasyon sinyali.
 */
self.addEventListener('sync', (event) => {
  if (event.tag !== SYNC_TAG) return;
  TelemetryRecorder.increment('syncEvents');
  event.waitUntil(
    (async () => {
      await TelemetryRecorder.persist();
      await broadcastToClients({
        type: 'FLUSH_OFFLINE_QUEUE',
        version: SW_VERSION,
        telemetry: TelemetryRecorder.snapshot(),
        timestamp: new Date().toISOString()
      });
    })()
  );
});

/**
 * 5. MESSAGE: İstemciden gelen önbellek, telemetri ve durum komutları.
 */
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_RUNTIME_CACHE') {
    event.waitUntil(
      (async () => {
        await caches.delete(RUNTIME_CACHE);
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({ type: 'RUNTIME_CACHE_CLEARED', version: SW_VERSION });
        }
      })()
    );
    return;
  }

  if (data.type === 'WARM_CORE_CACHE') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        let warmed = 0;
        for (const asset of CORE_ASSETS) {
          try {
            const res = await fetchWithTimeout(new Request(asset, { cache: 'reload' }), FETCH_TIMEOUT_MS);
            if (res && res.ok) {
              await cache.put(asset, await stampResponse(res));
              warmed += 1;
            }
          } catch {
            // Devam et
          }
        }
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({
            type: 'CORE_CACHE_WARMED',
            version: SW_VERSION,
            warmed,
            total: CORE_ASSETS.length
          });
        }
      })()
    );
    return;
  }

  if (data.type === 'GET_SW_STATUS') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({
            type: 'SW_STATUS',
            version: SW_VERSION,
            caches: keys,
            telemetry: TelemetryRecorder.snapshot()
          });
        }
      })()
    );
  }
});
```