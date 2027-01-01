```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Ana Uygulama Yönlendiricisi & UI Motoru
 * Dosya: app.js
 * Sürüm: 4.0 Enterprise
 * Marka Görseli: icon-1798835405105.png
 * ============================================================================
 * Tüm modülleri (Auth, Security, ExamEngine, ExamStore, AdminPanel) tek bir
 * uyumlu akışta birleştirir. Standart kullanıcı arayüzünde yetkili paneline
 * dair hiçbir ipucu veya etiket göstermez.
 * ============================================================================
 */

(function (global) {
  'use strict';

  /**
   * 1. MERKEZİ MARKA VE KONFİGÜRASYON SABİTLERİ
   */
  const APP_BRAND = Object.freeze({
    SHORT_NAME: 'KURT SS',
    FULL_NAME: 'KURT Sınav Sistemi',
    TAGLINE: 'Güvenli, Hızlı ve Akıllı Sınav Platformu',
    LOGO_PATH: 'icon-1798835405105.png',
    THEME_KEY: 'kurt_ss_theme_v4',
    LAST_VIEW_KEY: 'kurt_ss_last_view_v4',
    VERSION: '4.0.0'
  });

  /**
   * 2. MODERN UI BİLDİRİM VE ONAY SİSTEMİ (alert() / confirm() YERİNE)
   */
  const UI = {
    toastQueue: [],
    maxToasts: 4,

    /**
     * Sağ üstte şık bildirim kutusu gösterir
     */
    toast(message, type = 'info', durationMs = 3800) {
      let container = document.getElementById('toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'fixed top-5 right-5 z-[120] flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0';
        document.body.appendChild(container);
      }

      // Çok fazla bildirim birikirse en eskisini kaldır
      while (container.children.length >= this.maxToasts) {
        container.firstElementChild.remove();
      }

      const styles = {
        info: 'border-sky-500/40 bg-slate-900/95 text-sky-100',
        success: 'border-emerald-500/40 bg-slate-900/95 text-emerald-100',
        warning: 'border-amber-500/40 bg-slate-900/95 text-amber-100',
        danger: 'border-rose-500/50 bg-rose-950/95 text-rose-100 danger-pulse'
      };
      const icons = {
        info: 'ℹ️',
        success: '✅',
        warning: '⚠️',
        danger: '🚨'
      };

      const el = document.createElement('div');
      el.setAttribute('role', 'status');
      el.className = `pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-2xl text-xs sm:text-sm font-semibold fade-in ${styles[type] || styles.info}`;
      el.innerHTML = `
        <span class="text-base shrink-0">${icons[type] || icons.info}</span>
        <div class="flex-1 leading-snug">${this.escape(message)}</div>
        <button type="button" aria-label="Kapat" class="text-slate-400 hover:text-white text-xs font-bold pl-1">✕</button>
      `;

      const removeToast = () => {
        if (!el.parentNode) return;
        el.style.opacity = '0';
        el.style.transform = 'translateX(16px)';
        el.style.transition = 'all 0.22s ease';
        setTimeout(() => el.remove(), 240);
      };

      el.querySelector('button').onclick = removeToast;
      container.appendChild(el);
      if (durationMs > 0) {
        setTimeout(removeToast, durationMs);
      }
    },

    /**
     * Modern onay penceresi (confirm yerine)
     */
    confirm({ title = 'Onay Gerekli', message = '', icon = '🛡️', confirmText = 'Onayla', cancelText = 'Vazgeç', onConfirm, onCancel }) {
      const overlay = document.getElementById('modal-overlay');
      if (!overlay) {
        if (typeof onConfirm === 'function') onConfirm();
        return;
      }

      const titleEl = document.getElementById('modal-title');
      const msgEl = document.getElementById('modal-message');
      const iconEl = document.getElementById('modal-icon');
      const confirmBtn = document.getElementById('modal-confirm');
      const cancelBtn = document.getElementById('modal-cancel');

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      if (iconEl) iconEl.textContent = icon;
      if (confirmBtn) confirmBtn.textContent = confirmText;
      if (cancelBtn) cancelBtn.textContent = cancelText;

      const close = () => {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
        document.removeEventListener('keydown', onEsc);
      };

      const onEsc = (e) => {
        if (e.key === 'Escape') {
          close();
          if (typeof onCancel === 'function') onCancel();
        }
      };

      if (confirmBtn) {
        confirmBtn.onclick = () => {
          close();
          if (typeof onConfirm === 'function') onConfirm();
        };
      }
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          close();
          if (typeof onCancel === 'function') onCancel();
        };
      }

      overlay.onclick = (e) => {
        if (e.target === overlay) {
          close();
          if (typeof onCancel === 'function') onCancel();
        }
      };

      document.addEventListener('keydown', onEsc);
      overlay.classList.remove('hidden');
      overlay.classList.add('flex');
    },

    /**
     * XSS korumalı basit metin temizleyici
     */
    escape(text) {
      if (global.Security && typeof global.Security.sanitizeText === 'function') {
        return global.Security.sanitizeText(String(text ?? ''));
      }
      return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  };

  /**
   * 3. TEMA YÖNETİCİSİ (Koyu / Açık Mod)
   */
  const ThemeManager = {
    init() {
      const saved = localStorage.getItem(APP_BRAND.THEME_KEY) || 'dark';
      this.apply(saved);
      const toggleBtn = document.getElementById('theme-toggle-btn');
      if (toggleBtn) {
        toggleBtn.onclick = () => this.toggle();
      }
    },

    apply(theme) {
      const isDark = theme !== 'light';
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
      localStorage.setItem(APP_BRAND.THEME_KEY, isDark ? 'dark' : 'light');
      const toggleBtn = document.getElementById('theme-toggle-btn');
      if (toggleBtn) {
        toggleBtn.textContent = isDark ? '☀️' : '🌙';
        toggleBtn.title = isDark ? 'Açık Tema' : 'Koyu Tema';
      }
    },

    toggle() {
      const current = localStorage.getItem(APP_BRAND.THEME_KEY) || 'dark';
      this.apply(current === 'dark' ? 'light' : 'dark');
    }
  };

  /**
   * 4. PWA (UYGULAMA İNDİRME / KISAYOL) YÖNETİCİSİ
   */
  const PWAManager = {
    deferredPrompt: null,

    init() {
      const installBtn = document.getElementById('pwa-install-btn');

      // Service Worker kaydı
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch((err) => {
          console.warn('[KURT SS] Service Worker kaydı atlandı:', err.message);
        });
      }

      // Kurulum istemini yakala
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e;
        if (installBtn) {
          installBtn.classList.remove('hidden');
          installBtn.classList.add('flex');
        }
      });

      if (installBtn) {
        installBtn.onclick = async () => {
          if (!this.deferredPrompt) {
            UI.toast('Tarayıcı menüsündeki 3 noktaya (⋮) dokunup "Uygulamayı Yükle" seçeneğini kullanabilirsiniz.', 'info', 5000);
            return;
          }
          this.deferredPrompt.prompt();
          const { outcome } = await this.deferredPrompt.userChoice;
          if (outcome === 'accepted') {
            UI.toast('KURT SS cihazınıza başarıyla yüklendi!', 'success');
          }
          this.deferredPrompt = null;
          installBtn.classList.add('hidden');
        };
      }

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        if (installBtn) installBtn.classList.add('hidden');
        UI.toast('KURT SS ana ekranınıza eklendi.', 'success');
      });
    }
  };

  /**
   * 5. AĞ DURUMU İZLEYİCİ (Çevrimiçi / Çevrimdışı)
   */
  const NetworkMonitor = {
    init() {
      window.addEventListener('online', () => {
        UI.toast('İnternet bağlantısı yeniden sağlandı. Kayıtlarınız güvende.', 'success');
        this.updateBadge(true);
      });
      window.addEventListener('offline', () => {
        UI.toast('İnternet bağlantısı kesildi. Çevrimdışı koruma devrede, cevaplarınız cihazda saklanıyor.', 'warning', 5500);
        this.updateBadge(false);
      });
      this.updateBadge(navigator.onLine);
    },

    updateBadge(isOnline) {
      const badge = document.getElementById('network-status-badge');
      if (!badge) return;
      badge.textContent = isOnline ? 'Çevrimiçi' : 'Çevrimdışı';
      badge.className = isOnline
        ? 'text-[10px] font-bold text-emerald-400'
        : 'text-[10px] font-bold text-amber-400';
    }
  };

  /**
   * 6. ANA UYGULAMA KONTROLCÜSÜ (App)
   */
  const App = {
    brand: APP_BRAND,
    views: ['home', 'about', 'auth', 'dashboard', 'admin', 'exam', 'result'],
    currentView: 'home',
    searchFilter: '',
    categoryFilter: 'all',

    /**
     * Uygulamayı Başlat
     */
    init() {
      try {
        this.applyBrandMeta();
        ThemeManager.init();
        NetworkMonitor.init();
        PWAManager.init();
        this.bindGlobalErrors();
        this.bindSearchFilters();

        if (global.Auth && typeof global.Auth.init === 'function') {
          global.Auth.init();
        }
        if (global.Security && typeof global.Security.refreshCaptcha === 'function') {
          global.Security.refreshCaptcha();
        }

        this.renderExamGrids();
        this.updateHeaderVisibility();

        // URL hash veya son görünümü kontrol et
        const hash = window.location.hash.replace('#', '');
        const initialView = this.views.includes(hash) ? hash : 'home';
        this.navigate(initialView, { updateHash: false });
      } catch (err) {
        console.error('[KURT SS] Başlatma hatası:', err);
        UI.toast('Uygulama başlatılırken beklenmeyen bir durum oluştu.', 'danger');
      }
    },

    /**
     * Sayfa başlığı, favicon ve logo görselini merkezi olarak uygula
     */
    applyBrandMeta() {
      document.title = `${APP_BRAND.SHORT_NAME} — ${APP_BRAND.FULL_NAME}`;

      let favicon = document.querySelector('link[rel="icon"]');
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.rel = 'icon';
        favicon.type = 'image/png';
        document.head.appendChild(favicon);
      }
      favicon.href = APP_BRAND.LOGO_PATH;

      document.querySelectorAll('[data-brand-logo]').forEach((img) => {
        img.src = APP_BRAND.LOGO_PATH;
        img.alt = APP_BRAND.FULL_NAME;
      });
      document.querySelectorAll('[data-brand-name]').forEach((el) => {
        el.textContent = APP_BRAND.SHORT_NAME;
      });
      document.querySelectorAll('[data-brand-fullname]').forEach((el) => {
        el.textContent = APP_BRAND.FULL_NAME;
      });
    },

    /**
     * Global hata yakalama (uygulamanın donmasını/kilitlenmesini engeller)
     */
    bindGlobalErrors() {
      window.addEventListener('error', (event) => {
        console.warn('[KURT SS ErrorGuard]', event.message);
      });
      window.addEventListener('unhandledrejection', (event) => {
        console.warn('[KURT SS PromiseGuard]', event.reason);
      });
    },

    /**
     * Sınav arama ve kategori filtresi
     */
    bindSearchFilters() {
      const searchInput = document.getElementById('exams-search-input');
      if (searchInput) {
        searchInput.oninput = (e) => {
          this.searchFilter = e.target.value.trim().toLowerCase();
          this.renderExamGrids();
        };
      }

      const catSelect = document.getElementById('exams-category-select');
      if (catSelect) {
        catSelect.onchange = (e) => {
          this.categoryFilter = e.target.value;
          this.renderExamGrids();
        };
      }
    },

    /**
     * Yetkili panel butonunu sadece yetkili e-posta doğrulandığında göster
     */
    updateHeaderVisibility() {
      const user = global.Auth && typeof global.Auth.getCurrentUser === 'function'
        ? global.Auth.getCurrentUser()
        : null;
      const isAdmin = Boolean(
        user && global.Auth && typeof global.Auth.isAdmin === 'function' && global.Auth.isAdmin(user.email)
      );

      const adminBtn = document.getElementById('nav-admin-btn');
      if (adminBtn) {
        if (isAdmin) {
          adminBtn.classList.remove('hidden');
          adminBtn.classList.add('flex');
        } else {
          adminBtn.classList.add('hidden');
          adminBtn.classList.remove('flex');
        }
      }
    },

    /**
     * Sayfa Geçiş Yönlendiricisi (SPA Router)
     */
    navigate(viewName, options = { updateHash: true }) {
      if (!this.views.includes(viewName)) {
        viewName = 'home';
      }

      // Sınav aktifken sayfa değiştirmeye izin verme
      if (global.Security && global.Security.lockActive && viewName !== 'exam' && viewName !== 'result') {
        UI.toast('Sınav devam ederken başka bir sayfaya geçilemez.', 'warning');
        return;
      }

      // Yetkisiz yönetici paneli erişimini sessizce ana sayfaya/panele yönlendir
      if (viewName === 'admin') {
        const user = global.Auth && global.Auth.getCurrentUser ? global.Auth.getCurrentUser() : null;
        const allowed = user && global.Auth.isAdmin && global.Auth.isAdmin(user.email);
        if (!allowed) {
          this.navigate(user ? 'dashboard' : 'home');
          return;
        }
      }

      this.views.forEach((v) => {
        const el = document.getElementById(`view-${v}`);
        if (el) el.classList.add('hidden');
      });

      const target = document.getElementById(`view-${viewName}`);
      if (target) {
        target.classList.remove('hidden');
      }

      this.currentView = viewName;
      if (options.updateHash) {
        try {
          window.location.hash = viewName;
        } catch {
          // hash güncellenemezse sessiz geç
        }
      }

      if (viewName === 'home') this.renderExamGrids();
      if (viewName === 'dashboard') this.renderDashboard();
      if (viewName === 'admin' && global.AdminPanel && typeof global.AdminPanel.init === 'function') {
        global.AdminPanel.init();
      }
      if (viewName === 'auth' && global.Security && typeof global.Security.refreshCaptcha === 'function') {
        global.Security.refreshCaptcha();
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    /**
     * "Sınava Başla / Giriş Yap" akıllı yönlendirmesi
     */
    startFlow() {
      const user = global.Auth && global.Auth.getCurrentUser ? global.Auth.getCurrentUser() : null;
      if (!user) {
        this.navigate('auth');
        return;
      }
      const isAdmin = global.Auth.isAdmin && global.Auth.isAdmin(user.email);
      this.navigate(isAdmin ? 'admin' : 'dashboard');
    },

    /**
     * Yayındaki sınavları ana sayfa ve aday paneline çizer
     */
    renderExamGrids() {
      const store = global.ExamStore;
      if (!store || typeof store.getExams !== 'function') return;

      const allExams = store.getExams().filter((ex) => ex.status !== 'draft');
      const totalStat = document.getElementById('stat-total-exams');
      if (totalStat) totalStat.textContent = String(allExams.length);

      const filtered = allExams.filter((ex) => {
        const matchSearch = !this.searchFilter ||
          String(ex.title || '').toLowerCase().includes(this.searchFilter) ||
          String(ex.description || '').toLowerCase().includes(this.searchFilter);
        const matchCat = this.categoryFilter === 'all' || (ex.category || 'Genel') === this.categoryFilter;
        return matchSearch && matchCat;
      });

      const emptyHtml = `
        <div class="col-span-full p-8 text-center rounded-2xl bg-slate-900/70 border border-slate-800 text-slate-400 text-sm">
          Aradığınız kritere uygun aktif sınav bulunamadı.
        </div>
      `;

      const cardsHtml = filtered.length === 0
        ? emptyHtml
        : filtered.map((ex) => `
          <div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-sky-400/50 transition group">
            <div class="space-y-2.5">
              <div class="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span class="px-2.5 py-0.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  ${Number(ex.durationMin || 10)} Dakika
                </span>
                <span class="text-slate-400">${Array.isArray(ex.questions) ? ex.questions.length : 0} Soru</span>
              </div>
              <h3 class="text-lg font-bold text-white group-hover:text-sky-300 transition">${UI.escape(ex.title)}</h3>
              <p class="text-xs text-slate-400 leading-relaxed line-clamp-2">${UI.escape(ex.description || '')}</p>
            </div>
            <button type="button" onclick="ExamEngine.start('${ex.id}')" class="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-lg shadow-sky-600/20">
              Sınava Başla →
            </button>
          </div>
        `).join('');

      const homeGrid = document.getElementById('home-exams-grid');
      if (homeGrid) homeGrid.innerHTML = cardsHtml;

      const dashGrid = document.getElementById('dashboard-exams-grid');
      if (dashGrid) dashGrid.innerHTML = cardsHtml;
    },

    /**
     * Aday / Öğrenci panelini günceller (hiçbir yetkili/VIP ifadesi içermez)
     */
    renderDashboard() {
      const user = global.Auth && global.Auth.getCurrentUser ? global.Auth.getCurrentUser() : null;
      if (!user) {
        this.navigate('auth');
        return;
      }

      const nameEl = document.getElementById('dash-user-name');
      if (nameEl) nameEl.textContent = user.name || user.email.split('@')[0];

      const badgeEl = document.getElementById('dash-user-badge');
      if (badgeEl) {
        badgeEl.textContent = 'Aktif Aday';
      }

      const store = global.ExamStore;
      const results = store && typeof store.getResults === 'function'
        ? store.getResults().filter((r) => !r.userEmail || r.userEmail === user.email)
        : [];

      const countEl = document.getElementById('dash-completed-count');
      if (countEl) countEl.textContent = String(results.length);

      const listEl = document.getElementById('dashboard-results-list');
      if (listEl) {
        if (results.length === 0) {
          listEl.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Henüz tamamlanmış bir sınavınız bulunmuyor.</div>`;
        } else {
          listEl.innerHTML = results.map((r) => `
            <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div>
                <div class="font-bold text-white text-sm">
                  ${UI.escape(r.examTitle)}
                  ${r.byViolation ? '<span class="ml-1.5 text-rose-400 text-[10px] font-semibold">(Kural İhlali)</span>' : ''}
                </div>
                <div class="text-[11px] text-slate-500 mt-0.5">${UI.escape(r.date)}</div>
              </div>
              <div class="flex items-center gap-2.5 text-xs font-bold">
                <span class="text-emerald-400">${r.correct} D</span>
                <span class="text-rose-400">${r.wrong} Y</span>
                <span class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30">${r.score} Puan</span>
              </div>
            </div>
          `).join('');
        }
      }

      this.renderExamGrids();
    }
  };

  // Global erişime aç
  global.UI = UI;
  global.ThemeManager = ThemeManager;
  global.PWAManager = PWAManager;
  global.App = App;

  // DOM hazır olduğunda başlat
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
  } else {
    App.init();
  }
})(window);
```