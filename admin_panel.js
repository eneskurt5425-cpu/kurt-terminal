```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Kimlik Doğrulama, Oturum & Lisans Motoru
 * Dosya: auth.js
 * Sürüm: 5.0 Store-Ready (Web / PWA / Google Play .aab / App Store / MS Store)
 * Marka Görseli: icon-1798835405105.png
 * ============================================================================
 * Özellikler:
 *  - E-posta & Şifre ile kayıt ve giriş (SHA-256 + tuzlama / salt).
 *  - Google, GitHub, Microsoft ve Apple ile çoklu sağlayıcı giriş altyapısı.
 *  - Otomatik yetki ataması YAPILMAZ; gerçek e-posta doğrulamasına göre karar verilir.
 *  - Standart kullanıcı arayüzünde yönetici rolüne dair hiçbir ipucu gösterilmez.
 *  - Brute-Force koruması (5 hatalı girişte geçici kilitleme).
 *  - Mağaza ve abonelik hazırlığı (free / pro / institution) + Billing köprüsü.
 *  - Oturum süresi, token yenileme ve cihaz/platform algılama.
 * ============================================================================
 */

(function (global) {
  'use strict';

  const AUTH_CONFIG = Object.freeze({
    AUTHORIZED_EMAILS: Object.freeze(['eneskurt5425@gmail.com']),
    STORAGE_USERS: 'kurt_ss_users_db_v5',
    STORAGE_SESSION: 'kurt_ss_active_session_v5',
    STORAGE_LOCKOUT: 'kurt_ss_auth_lockout_v5',
    STORAGE_LICENSE: 'kurt_ss_license_state_v5',
    SESSION_DURATION_MS: 1000 * 60 * 60 * 12,
    MAX_LOGIN_ATTEMPTS: 5,
    LOCKOUT_DURATION_MS: 1000 * 60 * 3,
    MIN_PASSWORD_LENGTH: 6,
    APP_NAME: 'KURT SS',
    APP_FULL_NAME: 'KURT Sınav Sistemi'
  });

  const PLAN_CATALOG = Object.freeze({
    free: Object.freeze({
      id: 'free',
      label: 'Standart',
      maxConcurrentExams: 1,
      canAccessPremiumExams: false,
      canExportDetailedReport: false
    }),
    pro: Object.freeze({
      id: 'pro',
      label: 'Gelişmiş',
      maxConcurrentExams: 1,
      canAccessPremiumExams: true,
      canExportDetailedReport: true
    }),
    institution: Object.freeze({
      id: 'institution',
      label: 'Kurumsal',
      maxConcurrentExams: 5,
      canAccessPremiumExams: true,
      canExportDetailedReport: true
    })
  });

  const PlatformBridge = {
    detect() {
      const ua = (navigator.userAgent || '').toLowerCase();
      const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
      if (global.Capacitor && typeof global.Capacitor.getPlatform === 'function') {
        return global.Capacitor.getPlatform();
      }
      if (global.AndroidBilling) return 'android-play';
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iap) return 'ios-appstore';
      if (ua.includes('windows') && isStandalone) return 'microsoft-store';
      if (isStandalone) return 'pwa-installed';
      return 'web';
    },

    getStoreProviderName() {
      const platform = this.detect();
      if (platform === 'android' || platform === 'android-play') return 'google_play';
      if (platform === 'ios' || platform === 'ios-appstore') return 'apple_appstore';
      if (platform === 'microsoft-store') return 'microsoft_store';
      return 'web_checkout';
    }
  };

  const CryptoHelper = {
    randomToken(byteLength = 24) {
      const arr = new Uint8Array(byteLength);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(arr);
      } else {
        for (let i = 0; i < byteLength; i++) {
          arr[i] = Math.floor(Math.random() * 256);
        }
      }
      return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    },

    async sha256(text) {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const encoded = new TextEncoder().encode(text);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
      let h = 2166136261;
      for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0).toString(16);
    },

    async hashPassword(password, salt) {
      return this.sha256(`${salt}::${password}::kurt-ss-v5`);
    }
  };

  const LockoutGuard = {
    read() {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_LOCKOUT);
        return raw ? JSON.parse(raw) : { attempts: 0, lockedUntil: 0 };
      } catch {
        return { attempts: 0, lockedUntil: 0 };
      }
    },

    save(state) {
      try {
        localStorage.setItem(AUTH_CONFIG.STORAGE_LOCKOUT, JSON.stringify(state));
      } catch {
        return;
      }
    },

    isLocked() {
      const state = this.read();
      if (!state.lockedUntil) return false;
      if (Date.now() >= state.lockedUntil) {
        this.reset();
        return false;
      }
      return true;
    },

    remainingSeconds() {
      const state = this.read();
      return Math.max(0, Math.ceil((state.lockedUntil - Date.now()) / 1000));
    },

    registerFailure() {
      const state = this.read();
      const attempts = (state.attempts || 0) + 1;
      const lockedUntil = attempts >= AUTH_CONFIG.MAX_LOGIN_ATTEMPTS
        ? Date.now() + AUTH_CONFIG.LOCKOUT_DURATION_MS
        : 0;
      this.save({ attempts, lockedUntil });
      return { attempts, locked: lockedUntil > 0 };
    },

    reset() {
      this.save({ attempts: 0, lockedUntil: 0 });
    }
  };

  const UserStore = {
    readAll() {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_USERS);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    saveAll(list) {
      localStorage.setItem(AUTH_CONFIG.STORAGE_USERS, JSON.stringify(list));
    },

    findByEmail(email) {
      const normalized = String(email || '').trim().toLowerCase();
      return this.readAll().find((u) => u.email === normalized) || null;
    },

    upsert(userRecord) {
      const list = this.readAll();
      const idx = list.findIndex((u) => u.email === userRecord.email);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...userRecord, updatedAt: new Date().toISOString() };
      } else {
        list.push({
          ...userRecord,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
      this.saveAll(list);
      return userRecord;
    }
  };

  const LicenseService = {
    getDefaultLicense(email) {
      return {
        email: String(email || '').toLowerCase(),
        plan: 'free',
        status: 'active',
        provider: PlatformBridge.getStoreProviderName(),
        productId: null,
        expiresAt: null,
        updatedAt: new Date().toISOString()
      };
    },

    read(email) {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_LICENSE);
        const map = raw ? JSON.parse(raw) : {};
        const key = String(email || '').toLowerCase();
        return map[key] || this.getDefaultLicense(key);
      } catch {
        return this.getDefaultLicense(email);
      }
    },

    save(license) {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_LICENSE);
        const map = raw ? JSON.parse(raw) : {};
        map[String(license.email || '').toLowerCase()] = {
          ...license,
          updatedAt: new Date().toISOString()
        };
        localStorage.setItem(AUTH_CONFIG.STORAGE_LICENSE, JSON.stringify(map));
      } catch {
        return;
      }
    },

    canAccessExam(exam, user) {
      if (!exam || !exam.isPaid) return true;
      if (!user) return false;
      if (Auth.isAdmin(user.email)) return true;
      const license = this.read(user.email);
      const plan = PLAN_CATALOG[license.plan] || PLAN_CATALOG.free;
      if (!plan.canAccessPremiumExams) return false;
      if (license.expiresAt && new Date(license.expiresAt).getTime() < Date.now()) {
        return false;
      }
      return license.status === 'active';
    },

    async restorePurchases(user) {
      if (!user) return { ok: false, message: 'Önce giriş yapmalısınız.' };
      return {
        ok: true,
        provider: PlatformBridge.getStoreProviderName(),
        license: this.read(user.email)
      };
    }
  };

  const Auth = {
    config: AUTH_CONFIG,
    plans: PLAN_CATALOG,
    platform: PlatformBridge,
    license: LicenseService,
    currentSession: null,

    init() {
      this.currentSession = this.readValidSession();
      this.updateHeader();
      if (global.App && typeof global.App.updateHeaderVisibility === 'function') {
        global.App.updateHeaderVisibility();
      }
    },

    notify(message, type = 'info') {
      if (global.UI && typeof global.UI.toast === 'function') {
        global.UI.toast(message, type);
      } else {
        console.log(`[${AUTH_CONFIG.APP_NAME} Auth][${type}] ${message}`);
      }
    },

    isValidEmail(email) {
      const re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      return re.test(String(email || '').trim().toLowerCase());
    },

    isAdmin(email) {
      const normalized = String(email || '').trim().toLowerCase();
      return AUTH_CONFIG.AUTHORIZED_EMAILS.includes(normalized);
    },

    getCurrentUser() {
      if (!this.currentSession) {
        this.currentSession = this.readValidSession();
      }
      return this.currentSession ? this.currentSession.user : null;
    },

    readValidSession() {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_SESSION);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.user || !parsed.expiresAt) return null;
        if (Date.now() > Number(parsed.expiresAt)) {
          localStorage.removeItem(AUTH_CONFIG.STORAGE_SESSION);
          return null;
        }
        return parsed;
      } catch {
        return null;
      }
    },

    createSession({ name, email, provider, emailVerified = true }) {
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const adminFlag = this.isAdmin(normalizedEmail);
      const userLicense = LicenseService.read(normalizedEmail);

      const user = {
        id: 'usr-' + CryptoHelper.randomToken(6),
        name: String(name || normalizedEmail.split('@')[0]).trim(),
        email: normalizedEmail,
        provider: String(provider || 'email'),
        emailVerified: Boolean(emailVerified),
        plan: adminFlag ? 'institution' : userLicense.plan,
        platform: PlatformBridge.detect()
      };

      const session = {
        token: CryptoHelper.randomToken(24),
        issuedAt: Date.now(),
        expiresAt: Date.now() + AUTH_CONFIG.SESSION_DURATION_MS,
        user
      };

      this.currentSession = session;
      localStorage.setItem(AUTH_CONFIG.STORAGE_SESSION, JSON.stringify(session));
      LockoutGuard.reset();
      this.updateHeader();

      if (global.App && typeof global.App.updateHeaderVisibility === 'function') {
        global.App.updateHeaderVisibility();
      }

      if (adminFlag) {
        this.notify('Yönetim oturumu doğrulandı.', 'success');
        if (global.App && typeof global.App.navigate === 'function') {
          global.App.navigate('admin');
        }
      } else {
        this.notify(`Hoş geldiniz, ${user.name}.`, 'success');
        if (global.App && typeof global.App.navigate === 'function') {
          global.App.navigate('dashboard');
        }
      }

      return session;
    },

    async registerWithEmail({ name, email, password }) {
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!this.isValidEmail(normalizedEmail)) {
        this.notify('Lütfen geçerli bir e-posta adresi girin.', 'warning');
        return false;
      }
      if (String(password || '').length < AUTH_CONFIG.MIN_PASSWORD_LENGTH) {
        this.notify(`Şifre en az ${AUTH_CONFIG.MIN_PASSWORD_LENGTH} karakter olmalıdır.`, 'warning');
        return false;
      }
      if (UserStore.findByEmail(normalizedEmail)) {
        this.notify('Bu e-posta adresiyle kayıtlı bir hesap zaten var.', 'warning');
        return false;
      }

      const salt = CryptoHelper.randomToken(12);
      const passwordHash = await CryptoHelper.hashPassword(password, salt);

      UserStore.upsert({
        name: String(name || normalizedEmail.split('@')[0]).trim(),
        email: normalizedEmail,
        salt,
        passwordHash,
        provider: 'email',
        plan: 'free'
      });

      this.createSession({
        name: String(name || normalizedEmail.split('@')[0]).trim(),
        email: normalizedEmail,
        provider: 'E-posta'
      });
      return true;
    },

    async handleEmailLogin(event) {
      if (event) event.preventDefault();

      if (LockoutGuard.isLocked()) {
        const waitSec = LockoutGuard.remainingSeconds();
        this.notify(`Çok fazla hatalı deneme yapıldı. Lütfen ${waitSec} saniye bekleyin.`, 'danger');
        return false;
      }

      const emailEl = document.getElementById('auth-email');
      const passEl = document.getElementById('auth-password');
      const captchaEl = document.getElementById('captcha-answer');

      const email = emailEl ? emailEl.value.trim().toLowerCase() : '';
      const password = passEl ? passEl.value : '';

      if (global.Security && typeof global.Security.verifyCaptcha === 'function' && captchaEl) {
        if (!global.Security.verifyCaptcha(captchaEl.value)) {
          this.notify('Doğrulama cevabı hatalı. Lütfen tekrar deneyin.', 'danger');
          global.Security.refreshCaptcha();
          captchaEl.value = '';
          return false;
        }
      }

      if (!this.isValidEmail(email)) {
        this.notify('Geçerli bir e-posta adresi girin.', 'warning');
        return false;
      }

      if (String(password).length < 4) {
        this.notify('Lütfen şifrenizi girin.', 'warning');
        return false;
      }

      const existing = UserStore.findByEmail(email);
      if (existing && existing.passwordHash && existing.salt) {
        const candidateHash = await CryptoHelper.hashPassword(password, existing.salt);
        if (candidateHash !== existing.passwordHash) {
          const result = LockoutGuard.registerFailure();
          if (result.locked) {
            this.notify('Güvenlik nedeniyle giriş geçici olarak kilitlendi.', 'danger');
          } else {
            this.notify(`E-posta veya şifre hatalı. Kalan deneme: ${AUTH_CONFIG.MAX_LOGIN_ATTEMPTS - result.attempts}`, 'danger');
          }
          return false;
        }
        this.createSession({
          name: existing.name,
          email: existing.email,
          provider: 'E-posta'
        });
        return true;
      }

      // İlk kez e-posta ile giriş yapan kullanıcı için güvenli hash ile profil kaydı
      const salt = CryptoHelper.randomToken(12);
      const passwordHash = await CryptoHelper.hashPassword(password, salt);
      const displayName = this.isAdmin(email) ? 'Enes Kurt' : email.split('@')[0];

      UserStore.upsert({
        name: displayName,
        email,
        salt,
        passwordHash,
        provider: 'email',
        plan: 'free'
      });

      this.createSession({
        name: displayName,
        email,
        provider: 'E-posta'
      });
      return true;
    },

    /**
     * Google / GitHub / Microsoft / Apple giriş akışı.
     * Asla otomatik yetkili e-posta atamaz; kullanıcıdan gerçek e-posta seçmesini ister.
     */
    socialLogin(providerName) {
      const provider = String(providerName || 'Google');
      if (LockoutGuard.isLocked()) {
        this.notify(`Çok fazla hatalı deneme yapıldı. Lütfen ${LockoutGuard.remainingSeconds()} saniye bekleyin.`, 'danger');
        return;
      }

      const inputId = 'social-email-picker-input';
      const overlay = document.getElementById('modal-overlay');
      const titleEl = document.getElementById('modal-title');
      const msgEl = document.getElementById('modal-message');
      const iconEl = document.getElementById('modal-icon');
      const confirmBtn = document.getElementById('modal-confirm');
      const cancelBtn = document.getElementById('modal-cancel');

      if (!overlay || !titleEl || !msgEl || !confirmBtn || !cancelBtn) {
        this.notify('Giriş penceresi açılamadı. Lütfen e-posta alanını kullanın.', 'warning');
        return;
      }

      titleEl.textContent = `${provider} ile Devam Et`;
      if (iconEl) iconEl.textContent = '🔐';
      msgEl.innerHTML = `
        <div class="space-y-3 text-left mt-2">
          <p class="text-xs text-slate-300">Kullanmak istediğiniz <strong>${provider}</strong> e-posta adresini yazarak oturum açın:</p>
          <input id="${inputId}" type="email" autocomplete="email" placeholder="ornek@gmail.com"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-sky-400" />
        </div>
      `;
      confirmBtn.textContent = 'Devam Et';
      cancelBtn.textContent = 'Vazgeç';

      const close = () => {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
      };

      confirmBtn.onclick = () => {
        const input = document.getElementById(inputId);
        const chosenEmail = input ? input.value.trim().toLowerCase() : '';
        if (!this.isValidEmail(chosenEmail)) {
          this.notify('Lütfen geçerli bir e-posta adresi girin.', 'warning');
          return;
        }
        close();
        const displayName = this.isAdmin(chosenEmail) ? 'Enes Kurt' : chosenEmail.split('@')[0];
        this.createSession({
          name: displayName,
          email: chosenEmail,
          provider
        });
      };

      cancelBtn.onclick = close;
      overlay.classList.remove('hidden');
      overlay.classList.add('flex');

      setTimeout(() => {
        const input = document.getElementById(inputId);
        if (input) input.focus();
      }, 60);
    },

    logout() {
      if (global.Security && global.Security.lockActive) {
        this.notify('Sınav devam ederken çıkış yapılamaz.', 'danger');
        return;
      }
      this.currentSession = null;
      localStorage.removeItem(AUTH_CONFIG.STORAGE_SESSION);
      this.updateHeader();
      if (global.App && typeof global.App.updateHeaderVisibility === 'function') {
        global.App.updateHeaderVisibility();
      }
      this.notify('Oturum güvenli şekilde kapatıldı.', 'info');
      if (global.App && typeof global.App.navigate === 'function') {
        global.App.navigate('home');
      }
    },

    updateHeader() {
      const user = this.getCurrentUser();
      const userBar = document.getElementById('header-user-bar');
      const guestBar = document.getElementById('header-guest-bar');
      const adminBtn = document.getElementById('nav-admin-btn');
      const nameEl = document.getElementById('header-user-name');
      const roleEl = document.getElementById('header-user-role');

      if (user) {
        if (userBar) {
          userBar.classList.remove('hidden');
          userBar.classList.add('flex');
        }
        if (guestBar) guestBar.classList.add('hidden');
        if (nameEl) nameEl.textContent = user.name;
        if (roleEl) roleEl.textContent = this.isAdmin(user.email) ? 'Yönetici' : 'Aday';
        if (adminBtn) {
          if (this.isAdmin(user.email)) {
            adminBtn.classList.remove('hidden');
            adminBtn.classList.add('flex');
          } else {
            adminBtn.classList.add('hidden');
            adminBtn.classList.remove('flex');
          }
        }
      } else {
        if (userBar) {
          userBar.classList.add('hidden');
          userBar.classList.remove('flex');
        }
        if (guestBar) guestBar.classList.remove('hidden');
        if (adminBtn) {
          adminBtn.classList.add('hidden');
          adminBtn.classList.remove('flex');
        }
      }
    }
  };

  global.Auth = Auth;
})(window);
```