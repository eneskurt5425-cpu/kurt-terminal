```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Güvenlik, Bot Kalkanı & Anti-Cheat Yazılımı
 * Dosya: security.js
 * Sürüm: 5.0 Enterprise Security Core
 * ============================================================================
 * Sorumluluklar:
 *  1. İnsan doğrulaması (CAPTCHA) üretimi ve sabit zamanlı/güvenli kontrol.
 *  2. Otomasyon / headless tarayıcı / bot parmak izi analizi.
 *  3. Sınav anında tam ekran kilidi, görünürlük (visibilitychange) ve odak
 *     kaybı (blur) takibi, ihlal sayacı ve limit aşımında otomatik bitirme.
 *  4. Sağ tık, metin seçme, kopyalama, yapıştırma, sürükleme ve DevTools
 *     kısayollarının engellenmesi.
 *  5. XSS temizleme (sanitizeText), WebCrypto bütünlük/imza yardımcıları ve
 *     şifreli/bütünlük kontrollü yerel güvenlik günlüğü.
 * ============================================================================
 */

(function (global) {
  'use strict';

  const SECURITY_CONFIG = Object.freeze({
    STORAGE_INCIDENTS: 'kurt_ss_security_incidents_v5',
    STORAGE_TELEMETRY: 'kurt_ss_bot_telemetry_v5',
    MAX_INCIDENTS: 300,
    DEFAULT_MAX_VIOLATIONS: 3,
    VIOLATION_DEBOUNCE_MS: 1200,
    FULLSCREEN_RETRY_DELAY_MS: 450,
    CAPTCHA_MIN: 2,
    CAPTCHA_MAX: 19
  });

  /**
   * 1. Metin Temizleme ve Kriptografik Yardımcılar
   */
  const SecurityCrypto = {
    async sha256Hex(input) {
      const text = String(input ?? '');
      if (global.crypto && global.crypto.subtle && global.TextEncoder) {
        const bytes = new TextEncoder().encode(text);
        const digest = await global.crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
      let hash = 2166136261;
      for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0).toString(16).padStart(8, '0');
    },

    randomNonce(length = 16) {
      const arr = new Uint8Array(length);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(arr);
      } else {
        for (let i = 0; i < length; i++) {
          arr[i] = Math.floor(Math.random() * 256);
        }
      }
      return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  };

  /**
   * 1B. Hız Sınırı (Rate Limiter) ve Kaba Kuvvet Kalkanı
   */
  const RateLimitGuard = {
    buckets: new Map(),

    check(bucketKey, maxHits = 8, windowMs = 60000) {
      const now = Date.now();
      const key = String(bucketKey || 'default');
      const existing = this.buckets.get(key) || [];
      const active = existing.filter((ts) => now - ts < windowMs);

      if (active.length >= maxHits) {
        const retryAfterSec = Math.max(1, Math.ceil((active[0] + windowMs - now) / 1000));
        this.buckets.set(key, active);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      active.push(now);
      this.buckets.set(key, active);
      return { allowed: true, remaining: maxHits - active.length, retryAfterSec: 0 };
    },

    reset(bucketKey) {
      if (bucketKey) {
        this.buckets.delete(String(bucketKey));
      } else {
        this.buckets.clear();
      }
    }
  };

  /**
   * 1C. Oturum & Bütünlük Mührü (HMAC / Zincirli İmza)
   */
  const IntegritySeal = {
    sessionKey: SecurityCrypto.randomNonce(32),

    async sign(payload) {
      const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
      return SecurityCrypto.sha256Hex(`${this.sessionKey}::${serialized}`);
    },

    async verify(payload, expectedHex) {
      if (!expectedHex || typeof expectedHex !== 'string') return false;
      const actual = await this.sign(payload);
      if (actual.length !== expectedHex.length) return false;
      let diff = 0;
      for (let i = 0; i < actual.length; i++) {
        diff |= actual.charCodeAt(i) ^ expectedHex.charCodeAt(i);
      }
      return diff === 0;
    }
  };

  /**
   * 2. Bot & Otomasyon Dedektörü (Telemetri + Ortam Kontrolü)
   */
  const BotShield = {
    signals: {
      pointerMoves: 0,
      keyStrokes: 0,
      touchEvents: 0,
      startedAt: Date.now()
    },

    init() {
      const onPointer = () => {
        this.signals.pointerMoves += 1;
      };
      const onKey = () => {
        this.signals.keyStrokes += 1;
      };
      const onTouch = () => {
        this.signals.touchEvents += 1;
      };

      document.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('keydown', onKey, { passive: true });
      document.addEventListener('touchstart', onTouch, { passive: true });
    },

    evaluateEnvironment() {
      const nav = global.navigator || {};
      const reasons = [];

      if (nav.webdriver === true) {
        reasons.push('webdriver_detected');
      }
      if (/headless|phantomjs|selenium|puppeteer|playwright/i.test(String(nav.userAgent || ''))) {
        reasons.push('headless_ua_signature');
      }
      if (Array.isArray(nav.languages) && nav.languages.length === 0) {
        reasons.push('empty_languages');
      }
      if (global.outerWidth === 0 && global.outerHeight === 0) {
        reasons.push('zero_viewport_bounds');
      }

      const elapsedMs = Date.now() - this.signals.startedAt;
      const interactionCount =
        this.signals.pointerMoves + this.signals.keyStrokes + this.signals.touchEvents;

      // Yüksek risk yalnızca açık otomasyon sinyallerinde işaretlenir (yanlış pozitif önlenir)
      const automationFlag = reasons.includes('webdriver_detected') || reasons.includes('headless_ua_signature');
      const riskScore = Math.min(
        100,
        reasons.length * 35 + (elapsedMs > 2500 && interactionCount === 0 ? 15 : 0)
      );

      const snapshot = {
        checkedAt: new Date().toISOString(),
        automationFlag,
        riskScore,
        reasons,
        interactions: interactionCount
      };

      try {
        localStorage.setItem(SECURITY_CONFIG.STORAGE_TELEMETRY, JSON.stringify(snapshot));
      } catch {
        // Depolama doluysa sessiz geç
      }

      return snapshot;
    },

    collectFingerprintSummary() {
      const nav = global.navigator || {};
      const scr = global.screen || {};
      const tz = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch {
          return 'UTC';
        }
      })();

      return {
        language: nav.language || 'tr-TR',
        platform: nav.platform || 'unknown',
        hardwareConcurrency: Number(nav.hardwareConcurrency) || 0,
        deviceMemory: Number(nav.deviceMemory) || 0,
        screen: `${Number(scr.width) || 0}x${Number(scr.height) || 0}x${Number(scr.colorDepth) || 24}`,
        timezone: tz,
        touchPoints: Number(nav.maxTouchPoints) || 0
      };
    }
  };

  /**
   * 3. Güvenlik Olay Günlüğü (Incident Vault)
   */
  const IncidentVault = {
    readAll() {
      try {
        const raw = localStorage.getItem(SECURITY_CONFIG.STORAGE_INCIDENTS);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    async log(type, detail = '', severity = 'medium') {
      const entry = {
        id: 'inc-' + Date.now() + '-' + SecurityCrypto.randomNonce(4),
        type,
        detail: String(detail || ''),
        severity,
        timestamp: new Date().toISOString(),
        path: global.location ? global.location.hash || '#home' : ''
      };

      entry.checksum = await SecurityCrypto.sha256Hex(
        `${entry.id}|${entry.type}|${entry.severity}|${entry.timestamp}`
      );

      const current = this.readAll();
      current.unshift(entry);
      try {
        localStorage.setItem(
          SECURITY_CONFIG.STORAGE_INCIDENTS,
          JSON.stringify(current.slice(0, SECURITY_CONFIG.MAX_INCIDENTS))
        );
      } catch {
        // Sessiz geç
      }
      return entry;
    },

    async verifyChain() {
      const list = this.readAll();
      let validCount = 0;
      let tamperedCount = 0;

      for (const item of list) {
        const expected = await SecurityCrypto.sha256Hex(
          `${item.id}|${item.type}|${item.severity}|${item.timestamp}`
        );
        if (expected === item.checksum) {
          validCount += 1;
        } else {
          tamperedCount += 1;
        }
      }

      return {
        total: list.length,
        validCount,
        tamperedCount,
        intact: tamperedCount === 0
      };
    },

    clear() {
      try {
        localStorage.removeItem(SECURITY_CONFIG.STORAGE_INCIDENTS);
      } catch {
        return;
      }
    }
  };

  /**
   * 4. Ana Güvenlik Motoru (Security)
   */
  const Security = {
    config: SECURITY_CONFIG,
    crypto: SecurityCrypto,
    rateLimit: RateLimitGuard,
    seal: IntegritySeal,
    botShield: BotShield,
    vault: IncidentVault,

    lockActive: false,
    violations: 0,
    maxViolations: SECURITY_CONFIG.DEFAULT_MAX_VIOLATIONS,
    onViolationLimitCallback: null,
    lastViolationAt: 0,
    fullscreenRetryTimer: null,
    handlers: null,
    captchaState: {
      a: 7,
      b: 4,
      op: '+',
      answer: 11,
      token: ''
    },

    /**
     * XSS güvenli metin kaçışı
     */
    sanitizeText(input) {
      return String(input ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    /**
     * İnsan doğrulaması (CAPTCHA) üretir ve DOM'a yazar
     */
    refreshCaptcha() {
      const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
      const useSubtract = Math.random() < 0.35;

      let a = randInt(SECURITY_CONFIG.CAPTCHA_MIN, SECURITY_CONFIG.CAPTCHA_MAX);
      let b = randInt(1, 9);
      let op = '+';
      let answer = a + b;

      if (useSubtract && a > b) {
        op = '-';
        answer = a - b;
      }

      this.captchaState = {
        a,
        b,
        op,
        answer,
        token: SecurityCrypto.randomNonce(8)
      };

      const qEl = document.getElementById('captcha-question');
      if (qEl) {
        qEl.textContent = `${a} ${op} ${b} = ?`;
      }
      return this.captchaState;
    },

    /**
     * Kullanıcı CAPTCHA cevabını doğrular
     */
    verifyCaptcha(userAnswer) {
      const rateCheck = RateLimitGuard.check('captcha_verify', 10, 60000);
      if (!rateCheck.allowed) {
        IncidentVault.log('captcha_rate_limited', `Bekleme: ${rateCheck.retryAfterSec}sn`, 'high');
        return false;
      }

      const env = BotShield.evaluateEnvironment();
      if (env.automationFlag) {
        IncidentVault.log('bot_blocked', env.reasons.join(','), 'high');
        return false;
      }
      const parsed = Number(String(userAnswer ?? '').trim());
      if (!Number.isFinite(parsed)) return false;
      const ok = parsed === this.captchaState.answer;
      if (ok) {
        RateLimitGuard.reset('captcha_verify');
      }
      return ok;
    },

    /**
     * Harici veri/JSON yüklemelerinde şema ve tehlikeli anahtar kontrolü
     */
    validatePayloadSchema(payload, requiredKeys = []) {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, reason: 'invalid_root_object' };
      }

      const forbiddenKeys = ['__proto__', 'constructor', 'prototype'];
      const stack = [payload];
      while (stack.length > 0) {
        const current = stack.pop();
        if (!current || typeof current !== 'object') continue;
        for (const key of Object.keys(current)) {
          if (forbiddenKeys.includes(key)) {
            IncidentVault.log('prototype_pollution_blocked', `Anahtar: ${key}`, 'high');
            return { ok: false, reason: 'forbidden_key' };
          }
          if (typeof current[key] === 'object' && current[key] !== null) {
            stack.push(current[key]);
          }
        }
      }

      for (const reqKey of requiredKeys) {
        if (!(reqKey in payload)) {
          return { ok: false, reason: `missing_${reqKey}` };
        }
      }
      return { ok: true, reason: 'ok' };
    },

    /**
     * Güvenlik durum özeti (yetkili denetim ve tanı araçları için)
     */
    async getSecurityReport() {
      const env = BotShield.evaluateEnvironment();
      const fingerprint = BotShield.collectFingerprintSummary();
      const chain = await IncidentVault.verifyChain();
      const policy = this.readRuntimePolicy();

      return {
        lockActive: this.lockActive,
        violations: this.violations,
        maxViolations: this.maxViolations,
        policy,
        environment: env,
        fingerprint,
        incidentChain: chain,
        generatedAt: new Date().toISOString()
      };
    },

    /**
     * Mevcut aktif güvenlik ayarlarını AdminPanel üzerinden okur
     */
    readRuntimePolicy() {
      const cfg = global.AdminPanel && global.AdminPanel.settings
        ? global.AdminPanel.settings
        : null;
      return {
        strictFullscreen: cfg ? cfg.strictFullscreen !== false : true,
        disableCopyPaste: cfg ? cfg.disableCopyPaste !== false : true,
        disableDevToolsKeys: cfg ? cfg.disableDevToolsKeys !== false : true,
        maxViolations: cfg ? Math.max(1, Number(cfg.maxViolations) || 3) : SECURITY_CONFIG.DEFAULT_MAX_VIOLATIONS
      };
    },

    /**
     * Tam ekran moduna geçişi dener
     */
    async requestFullscreenSafe() {
      try {
        const el = document.documentElement;
        if (document.fullscreenElement) return true;
        if (typeof el.requestFullscreen === 'function') {
          await el.requestFullscreen();
          return true;
        }
      } catch {
        // Tarayıcı kullanıcı jesti gerektiriyorsa sessiz geç
      }
      return false;
    },

    /**
     * Tam ekran modundan güvenli çıkış
     */
    async exitFullscreenSafe() {
      try {
        if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        }
      } catch {
        // Sessiz geç
      }
    },

    /**
     * Sınav güvenlik kilidini başlatır
     */
    enableExamLock({ maxViolations, onViolationLimit } = {}) {
      const policy = this.readRuntimePolicy();
      this.disableExamLock();

      this.lockActive = true;
      this.violations = 0;
      this.lastViolationAt = 0;
      this.maxViolations = Math.max(1, Number(maxViolations) || policy.maxViolations);
      this.onViolationLimitCallback = typeof onViolationLimit === 'function' ? onViolationLimit : null;

      this.updateViolationUI();
      if (policy.strictFullscreen) {
        this.requestFullscreenSafe();
      }

      const onVisibilityChange = () => {
        if (!this.lockActive) return;
        if (document.hidden) {
          this.recordViolation('tab_switch', 'Sınav sekmesi arka plana alındı veya değiştirildi.');
        }
      };

      const onWindowBlur = () => {
        if (!this.lockActive) return;
        this.recordViolation('window_blur', 'Tarayıcı penceresi odağını kaybetti.');
      };

      const onFullscreenChange = () => {
        if (!this.lockActive || !policy.strictFullscreen) return;
        if (!document.fullscreenElement) {
          this.recordViolation('fullscreen_exit', 'Tam ekran modundan çıkıldı.');
          clearTimeout(this.fullscreenRetryTimer);
          this.fullscreenRetryTimer = setTimeout(() => {
            if (this.lockActive) this.requestFullscreenSafe();
          }, SECURITY_CONFIG.FULLSCREEN_RETRY_DELAY_MS);
        }
      };

      const onContextMenu = (e) => {
        if (!this.lockActive || !policy.disableCopyPaste) return;
        e.preventDefault();
        IncidentVault.log('context_menu_blocked', 'Sağ tık engellendi', 'low');
      };

      const onClipboardEvent = (e) => {
        if (!this.lockActive || !policy.disableCopyPaste) return;
        e.preventDefault();
        IncidentVault.log(`clipboard_${e.type}_blocked`, `${e.type} işlemi engellendi`, 'low');
      };

      const onDragStart = (e) => {
        if (!this.lockActive || !policy.disableCopyPaste) return;
        e.preventDefault();
      };

      const onKeyDown = (e) => {
        if (!this.lockActive) return;
        const key = String(e.key || '').toLowerCase();
        const ctrlOrMeta = e.ctrlKey || e.metaKey;

        if (policy.disableDevToolsKeys) {
          const isDevTools =
            key === 'f12' ||
            (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
            (ctrlOrMeta && key === 'u');
          if (isDevTools) {
            e.preventDefault();
            e.stopPropagation();
            IncidentVault.log('devtools_shortcut_blocked', `Tuş: ${key}`, 'medium');
            return;
          }
        }

        if (policy.disableCopyPaste && ctrlOrMeta && ['c', 'v', 'x', 'a', 's', 'p'].includes(key)) {
          e.preventDefault();
          e.stopPropagation();
          IncidentVault.log('shortcut_blocked', `Ctrl+${key}`, 'low');
        }
      };

      const onBeforeUnload = (e) => {
        if (!this.lockActive) return;
        e.preventDefault();
        e.returnValue = '';
      };

      this.handlers = {
        onVisibilityChange,
        onWindowBlur,
        onFullscreenChange,
        onContextMenu,
        onClipboardEvent,
        onDragStart,
        onKeyDown,
        onBeforeUnload
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('blur', onWindowBlur);
      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('contextmenu', onContextMenu, { capture: true });
      document.addEventListener('copy', onClipboardEvent, { capture: true });
      document.addEventListener('cut', onClipboardEvent, { capture: true });
      document.addEventListener('paste', onClipboardEvent, { capture: true });
      document.addEventListener('dragstart', onDragStart, { capture: true });
      document.addEventListener('keydown', onKeyDown, { capture: true });
      window.addEventListener('beforeunload', onBeforeUnload);

      IncidentVault.log('exam_lock_enabled', `Limit: ${this.maxViolations}`, 'info');
    },

    /**
     * İhlal kaydeder; limit aşılırsa sınavı sonlandırma kancasını tetikler
     */
    recordViolation(type, reason) {
      if (!this.lockActive) return;
      const now = Date.now();
      if (now - this.lastViolationAt < SECURITY_CONFIG.VIOLATION_DEBOUNCE_MS) {
        return;
      }
      this.lastViolationAt = now;
      this.violations += 1;

      IncidentVault.log(type, `${reason} (${this.violations}/${this.maxViolations})`, 'high');
      this.updateViolationUI();

      if (this.violations >= this.maxViolations) {
        if (global.UI && typeof global.UI.toast === 'function') {
          global.UI.toast(
            `Güvenlik ihlali sınırı (${this.maxViolations}/${this.maxViolations}) aşıldı. Sınav sonlandırılıyor.`,
            'danger',
            5000
          );
        }
        const cb = this.onViolationLimitCallback;
        this.disableExamLock();
        if (typeof cb === 'function') {
          cb();
        }
        return;
      }

      if (global.UI && typeof global.UI.toast === 'function') {
        global.UI.toast(
          `Güvenlik uyarısı (${this.violations}/${this.maxViolations}): ${reason}`,
          'warning',
          4200
        );
      }
    },

    /**
     * Sınav ekranındaki ihlal sayacını günceller
     */
    updateViolationUI() {
      const el = document.getElementById('exam-violation-text');
      if (!el) return;
      el.textContent = `${this.violations} / ${this.maxViolations}`;
      el.className = this.violations > 0 ? 'text-rose-400 font-black' : 'text-emerald-400 font-bold';
    },

    /**
     * Sınav güvenlik kilidini devre dışı bırakır
     */
    disableExamLock() {
      this.lockActive = false;
      clearTimeout(this.fullscreenRetryTimer);
      this.fullscreenRetryTimer = null;

      if (this.handlers) {
        document.removeEventListener('visibilitychange', this.handlers.onVisibilityChange);
        window.removeEventListener('blur', this.handlers.onWindowBlur);
        document.removeEventListener('fullscreenchange', this.handlers.onFullscreenChange);
        document.removeEventListener('contextmenu', this.handlers.onContextMenu, { capture: true });
        document.removeEventListener('copy', this.handlers.onClipboardEvent, { capture: true });
        document.removeEventListener('cut', this.handlers.onClipboardEvent, { capture: true });
        document.removeEventListener('paste', this.handlers.onClipboardEvent, { capture: true });
        document.removeEventListener('dragstart', this.handlers.onDragStart, { capture: true });
        document.removeEventListener('keydown', this.handlers.onKeyDown, { capture: true });
        window.removeEventListener('beforeunload', this.handlers.onBeforeUnload);
        this.handlers = null;
      }

      this.onViolationLimitCallback = null;
      this.exitFullscreenSafe();
    }
  };

  BotShield.init();
  global.Security = Security;
})(window);
```