```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Kurumsal Yönetici & Sınav Kontrol Stüdyosu
 * Dosya: admin_panel.js
 * Sürüm: 4.0 Enterprise
 * Marka Görseli: icon-1798835405105.png
 * ============================================================================
 * Bu modül yalnızca yetkili kurucu hesap (eneskurt5425@gmail.com) doğrulandığında
 * etkinleşir. Standart kullanıcı arayüzünde bu panelin varlığına dair hiçbir
 * ipucu, etiket veya bağlantı gösterilmez.
 *
 * Modüler Entegrasyonlar:
 *  - Auth.getCurrentUser() / Auth.isAdmin(email)  -> auth.js
 *  - ExamStore.getExams() / saveExams()           -> exam_engine.js
 *  - ExamStore.getResults() / saveResults()       -> exam_engine.js
 *  - Security.sanitizeText()                      -> security.js
 *  - UI.toast() / UI.confirm()                    -> app.js
 * ============================================================================
 */

(function (global) {
  'use strict';

  /**
   * 1. MERKEZİ MARKA, GÖRSEL VE DEPOLAMA SABİTLERİ
   */
  const BRAND = Object.freeze({
    SHORT_NAME: 'KURT SS',
    FULL_NAME: 'KURT Sınav Sistemi',
    LOGO_PATH: 'icon-1798835405105.png',
    AUTHORIZED_EMAIL: 'eneskurt5425@gmail.com',
    STORAGE_SETTINGS: 'kurt_ss_admin_settings_v4',
    STORAGE_AUDIT: 'kurt_ss_admin_audit_v4',
    MAX_AUDIT_LOGS: 250
  });

  /**
   * 2. VARSAYILAN SİSTEM VE GÜVENLİK AYARLARI
   */
  const DEFAULT_SETTINGS = Object.freeze({
    maxViolations: 3,              // Sekme / pencere çıkışı limiti
    strictFullscreen: true,        // Sınavda tam ekran zorunluluğu
    shuffleQuestions: true,        // Her adaya farklı soru sırası
    shuffleOptions: true,          // Şıkları rastgele karıştır
    disableCopyPaste: true,        // Sağ tık, kopyalama ve yapıştırma engeli
    disableDevToolsKeys: true,     // F12 / Ctrl+Shift+I kısayol engeli
    autoSaveIntervalSec: 15,       // Otomatik cevap kaydetme aralığı (sn)
    showInstantResult: true,       // Sınav bitince puanı hemen göster
    showSolutionNotes: false,      // Sonuç ekranında çözüm açıklamalarını göster
    passingScore: 60,              // Başarı baraj puanı
    allowRetake: false,            // Aynı sınavı tekrar çözebilme
    maintenanceMode: false         // Bakım modu (yeni sınav başlatmayı durdurur)
  });

  /**
   * 3. KATEGORİ VE ZORLUK TANIMLARI
   */
  const CATEGORIES = [
    'Genel',
    'Matematik',
    'Türkçe',
    'Fizik',
    'Kimya',
    'Biyoloji',
    'Tarih',
    'Coğrafya',
    'İngilizce',
    'Yazılım & Teknoloji',
    'Siber Güvenlik'
  ];

  const DIFFICULTIES = [
    { value: 'easy', label: 'Kolay', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    { value: 'medium', label: 'Orta', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    { value: 'hard', label: 'Zor', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30' }
  ];

  /**
   * 4. YARDIMCI ARAÇLAR (Tarih, CSV, Güvenlik, Formatlama)
   */
  const AdminUtils = {
    escapeHtml(str) {
      if (global.Security && typeof global.Security.sanitizeText === 'function') {
        return global.Security.sanitizeText(String(str ?? ''));
      }
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    escapeCsv(val) {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    },

    generateId(prefix = 'exam') {
      const rand = Math.random().toString(36).substring(2, 8);
      return `${prefix}-${Date.now()}-${rand}`;
    },

    formatDate(isoString) {
      try {
        const d = isoString ? new Date(isoString) : new Date();
        return d.toLocaleString('tr-TR', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch {
        return String(isoString || '-');
      }
    },

    downloadFile(content, fileName, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 500);
    },

    getDifficultyMeta(value) {
      return DIFFICULTIES.find((d) => d.value === value) || DIFFICULTIES[1];
    },

    getStore() {
      return global.ExamStore || {
        getExams: () => [],
        saveExams: () => {},
        getResults: () => [],
        saveResults: () => {}
      };
    }
  };

  /**
   * 5. DENETİM KAYDI (AUDIT LOG) YÖNETİCİSİ
   */
  const AuditLogger = {
    getLogs() {
      try {
        const raw = localStorage.getItem(BRAND.STORAGE_AUDIT);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },

    record(action, details = '', level = 'info') {
      const logs = this.getLogs();
      logs.unshift({
        id: AdminUtils.generateId('log'),
        action,
        details,
        level,
        timestamp: new Date().toISOString()
      });
      try {
        localStorage.setItem(
          BRAND.STORAGE_AUDIT,
          JSON.stringify(logs.slice(0, BRAND.MAX_AUDIT_LOGS))
        );
      } catch (err) {
        console.warn('[KURT SS Admin] Denetim kaydı yazılamadı:', err);
      }
    },

    clear() {
      localStorage.removeItem(BRAND.STORAGE_AUDIT);
    }
  };

  /**
   * 6. ANALİTİK VE İSTATİSTİK MOTORU
   */
  const AnalyticsEngine = {
    computeOverview() {
      const store = AdminUtils.getStore();
      const exams = store.getExams();
      const results = store.getResults();

      const totalExams = exams.length;
      const totalQuestions = exams.reduce((sum, ex) => sum + (Array.isArray(ex.questions) ? ex.questions.length : 0), 0);
      const totalAttempts = results.length;
      const violationCount = results.filter((r) => r.byViolation).length;

      const avgScore = totalAttempts > 0
        ? Math.round(results.reduce((sum, r) => sum + Number(r.score || 0), 0) / totalAttempts)
        : 0;

      const maxScore = totalAttempts > 0
        ? Math.max(...results.map((r) => Number(r.score || 0)))
        : 0;

      const minScore = totalAttempts > 0
        ? Math.min(...results.map((r) => Number(r.score || 0)))
        : 0;

      const passing = AdminPanel.settings.passingScore || 60;
      const passedCount = results.filter((r) => Number(r.score || 0) >= passing && !r.byViolation).length;
      const passRate = totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 100) : 0;

      return {
        totalExams,
        totalQuestions,
        totalAttempts,
        violationCount,
        avgScore,
        maxScore,
        minScore,
        passRate
      };
    },

    computeExamBreakdown() {
      const store = AdminUtils.getStore();
      const exams = store.getExams();
      const results = store.getResults();

      return exams.map((ex) => {
        const examResults = results.filter((r) => r.examId === ex.id || r.examTitle === ex.title);
        const attempts = examResults.length;
        const avg = attempts > 0
          ? Math.round(examResults.reduce((s, r) => s + Number(r.score || 0), 0) / attempts)
          : 0;
        const violations = examResults.filter((r) => r.byViolation).length;
        return {
          id: ex.id,
          title: ex.title,
          category: ex.category || 'Genel',
          questionCount: Array.isArray(ex.questions) ? ex.questions.length : 0,
          attempts,
          avgScore: avg,
          violations
        };
      });
    }
  };

  /**
   * 7. ANA YÖNETİCİ PANELİ OBJESİ
   */
  const AdminPanel = {
    brand: BRAND,
    settings: { ...DEFAULT_SETTINGS },
    questionCounter: 0,
    editingExamId: null,
    activeTab: 'overview', // 'overview' | 'create' | 'manage' | 'results' | 'settings' | 'audit'
    searchQuery: '',
    categoryFilter: 'all',
    resultSearchQuery: '',
    resultStatusFilter: 'all',

    /**
     * Yetki Kontrolü: Sadece yetkili e-posta doğrulandıysa true döner.
     */
    verifyAccess() {
      const user = global.Auth && typeof global.Auth.getCurrentUser === 'function'
        ? global.Auth.getCurrentUser()
        : null;

      if (!user || !user.email) return false;
      if (global.Auth && typeof global.Auth.isAdmin === 'function') {
        return global.Auth.isAdmin(user.email);
      }
      return user.email.trim().toLowerCase() === BRAND.AUTHORIZED_EMAIL;
    },

    notify(message, type = 'info') {
      if (global.UI && typeof global.UI.toast === 'function') {
        global.UI.toast(message, type);
      } else {
        console.log(`[${BRAND.SHORT_NAME} Admin][${type}] ${message}`);
      }
    },

    confirm(title, message, onConfirm, confirmText = 'Onayla', icon = '🛡️') {
      if (global.UI && typeof global.UI.confirm === 'function') {
        global.UI.confirm({ title, message, icon, confirmText, onConfirm });
      } else if (typeof onConfirm === 'function') {
        onConfirm();
      }
    },

    /**
     * Modülü Başlat
     */
    init() {
      this.loadSettings();
      if (!this.verifyAccess()) {
        return false;
      }

      this.applyBrandIdentity();
      this.bindTabButtons();
      this.bindFilters();
      this.renderOverview();
      this.initQuestionBuilder();
      this.renderExamList();
      this.renderResultsTable();
      this.renderSettingsForm();
      this.renderAuditLogs();
      this.switchTab(this.activeTab);
      return true;
    },

    /**
     * Sitenin adı, başlığı ve logosunu (icon-1798835405105.png) DOM üzerinde doğrular/uygular
     */
    applyBrandIdentity() {
      const logoNodes = document.querySelectorAll('[data-brand-logo]');
      logoNodes.forEach((img) => {
        img.src = BRAND.LOGO_PATH;
        img.alt = BRAND.FULL_NAME;
      });
      const nameNodes = document.querySelectorAll('[data-brand-name]');
      nameNodes.forEach((el) => {
        el.textContent = BRAND.SHORT_NAME;
      });
      const fullNameNodes = document.querySelectorAll('[data-brand-fullname]');
      fullNameNodes.forEach((el) => {
        el.textContent = BRAND.FULL_NAME;
      });
    },

    /**
     * Ayarları Yükle / Kaydet
     */
    loadSettings() {
      try {
        const raw = localStorage.getItem(BRAND.STORAGE_SETTINGS);
        if (raw) {
          this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
        }
      } catch (err) {
        console.warn('[KURT SS Admin] Ayarlar okunamadı:', err);
        this.settings = { ...DEFAULT_SETTINGS };
      }
      return this.settings;
    },

    saveSettings(partial = null, silent = false) {
      if (!this.verifyAccess()) {
        this.notify('Yetkisiz erişim denemesi engellendi.', 'danger');
        return;
      }
      if (partial && typeof partial === 'object') {
        this.settings = { ...this.settings, ...partial };
      }
      try {
        localStorage.setItem(BRAND.STORAGE_SETTINGS, JSON.stringify(this.settings));
        AuditLogger.record('Ayarlar Güncellendi', JSON.stringify(partial || 'tam'), 'info');
        if (!silent) {
          this.notify('Sistem ve güvenlik ayarları kaydedildi.', 'success');
        }
      } catch (err) {
        this.notify('Ayarlar kaydedilirken depolama hatası oluştu.', 'danger');
      }
    },

    resetSettingsToDefault() {
      this.confirm(
        'Ayarları Sıfırla',
        'Tüm güvenlik ve sınav ayarları varsayılan önerilen değerlere döndürülecek.',
        () => {
          this.settings = { ...DEFAULT_SETTINGS };
          this.saveSettings(null, true);
          this.renderSettingsForm();
          AuditLogger.record('Ayarlar Sıfırlandı', 'Varsayılan değerlere dönüldü', 'warning');
          this.notify('Ayarlar varsayılan değerlere sıfırlandı.', 'info');
        },
        'Sıfırla'
      );
    },

    /**
     * Sekme Yönetimi
     */
    bindTabButtons() {
      document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
        btn.onclick = () => this.switchTab(btn.getAttribute('data-admin-tab'));
      });
    },

    switchTab(tabName) {
      this.activeTab = tabName;
      document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
        const active = btn.getAttribute('data-admin-tab') === tabName;
        btn.classList.toggle('active-admin-tab', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('[data-admin-panel]').forEach((panel) => {
        const visible = panel.getAttribute('data-admin-panel') === tabName;
        panel.classList.toggle('hidden', !visible);
      });

      if (tabName === 'overview') this.renderOverview();
      if (tabName === 'manage') this.renderExamList();
      if (tabName === 'results') this.renderResultsTable();
      if (tabName === 'settings') this.renderSettingsForm();
      if (tabName === 'audit') this.renderAuditLogs();
    },

    /**
     * Arama ve Kategori Filtrelerini Bağla
     */
    bindFilters() {
      const examSearch = document.getElementById('admin-exam-search');
      if (examSearch) {
        examSearch.oninput = (e) => {
          this.searchQuery = e.target.value.trim().toLowerCase();
          this.renderExamList();
        };
      }

      const catFilter = document.getElementById('admin-category-filter');
      if (catFilter) {
        if (catFilter.options.length <= 1) {
          catFilter.innerHTML = `<option value="all">Tüm Kategoriler</option>` +
            CATEGORIES.map((c) => `<option value="${AdminUtils.escapeHtml(c)}">${AdminUtils.escapeHtml(c)}</option>`).join('');
        }
        catFilter.onchange = (e) => {
          this.categoryFilter = e.target.value;
          this.renderExamList();
        };
      }

      const resSearch = document.getElementById('admin-result-search');
      if (resSearch) {
        resSearch.oninput = (e) => {
          this.resultSearchQuery = e.target.value.trim().toLowerCase();
          this.renderResultsTable();
        };
      }

      const resStatus = document.getElementById('admin-result-status');
      if (resStatus) {
        resStatus.onchange = (e) => {
          this.resultStatusFilter = e.target.value;
          this.renderResultsTable();
        };
      }
    },

    /**
     * ------------------------------------------------------------------------
     * BÖLÜM A: GENEL BAKIŞ & İSTATİSTİK EKRANI
     * ------------------------------------------------------------------------
     */
    renderOverview() {
      const container = document.getElementById('admin-overview-container');
      if (!container) return;

      const stats = AnalyticsEngine.computeOverview();
      const breakdown = AnalyticsEngine.computeExamBreakdown();

      container.innerHTML = `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div class="text-xs text-slate-400 font-semibold">Toplam Sınav</div>
            <div class="text-3xl font-black text-sky-400 mt-1">${stats.totalExams}</div>
            <div class="text-[11px] text-slate-500 mt-1">${stats.totalQuestions} toplam soru</div>
          </div>
          <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div class="text-xs text-slate-400 font-semibold">Toplam Katılım</div>
            <div class="text-3xl font-black text-emerald-400 mt-1">${stats.totalAttempts}</div>
            <div class="text-[11px] text-slate-500 mt-1">Başarı oranı: %${stats.passRate}</div>
          </div>
          <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div class="text-xs text-slate-400 font-semibold">Ortalama Puan</div>
            <div class="text-3xl font-black text-amber-400 mt-1">${stats.avgScore}</div>
            <div class="text-[11px] text-slate-500 mt-1">En yüksek: ${stats.maxScore} • En düşük: ${stats.minScore}</div>
          </div>
          <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div class="text-xs text-slate-400 font-semibold">Kural İhlali</div>
            <div class="text-3xl font-black text-rose-400 mt-1">${stats.violationCount}</div>
            <div class="text-[11px] text-slate-500 mt-1">Sekme çıkışı tespiti</div>
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-bold text-white">Sınav Bazlı Performans Analizi</h4>
            <button type="button" onclick="AdminPanel.exportBackup()" class="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold transition">
              JSON Yedek İndir
            </button>
          </div>
          ${breakdown.length === 0
            ? `<div class="text-xs text-slate-400 py-4 text-center">Analiz için henüz sınav bulunmuyor.</div>`
            : breakdown.map((item) => `
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-xs">
                  <div class="font-semibold text-slate-200">
                    ${AdminUtils.escapeHtml(item.title)}
                    <span class="text-slate-500 font-normal">(${AdminUtils.escapeHtml(item.category)} • ${item.attempts} katılım)</span>
                  </div>
                  <div class="font-bold text-sky-400">Ort: ${item.avgScore} Puan</div>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-500" style="width: ${Math.min(100, Math.max(0, item.avgScore))}%"></div>
                </div>
              </div>
            `).join('')
          }
        </div>
      `;
    },

    /**
     * ------------------------------------------------------------------------
     * BÖLÜM B: SORU VE SINAV OLUŞTURMA STÜDYOSU
     * ------------------------------------------------------------------------
     */
    initQuestionBuilder(existingQuestions = null) {
      const container = document.getElementById('admin-questions-builder');
      if (!container) return;

      container.innerHTML = '';
      this.questionCounter = 0;

      if (Array.isArray(existingQuestions) && existingQuestions.length > 0) {
        existingQuestions.forEach((q) => this.addQuestionField(q));
      } else {
        this.addQuestionField();
      }
      this.updateBuilderSummary();
    },

    addQuestionField(prefill = null) {
      if (!this.verifyAccess()) return;
      const container = document.getElementById('admin-questions-builder');
      if (!container) return;

      this.questionCounter += 1;
      const qIndex = this.questionCounter;
      const wrapper = document.createElement('div');
      wrapper.className = 'admin-q-item p-4 sm:p-5 rounded-2xl bg-slate-900/95 border border-slate-700/80 hover:border-amber-500/40 transition space-y-3 fade-in';
      wrapper.dataset.qId = String(qIndex);

      const qText = prefill ? AdminUtils.escapeHtml(prefill.q) : '';
      const opts = prefill && Array.isArray(prefill.options) ? prefill.options : ['', '', '', ''];
      const correctAns = prefill && typeof prefill.answer === 'number' ? prefill.answer : 0;
      const points = prefill && prefill.points ? Number(prefill.points) : 10;
      const difficulty = prefill && prefill.difficulty ? prefill.difficulty : 'medium';
      const explanation = prefill && prefill.explanation ? AdminUtils.escapeHtml(prefill.explanation) : '';

      wrapper.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-bold">
              Soru <span class="q-number-label">${container.children.length + 1}</span>
            </span>
            <label class="text-[11px] text-slate-400 flex items-center gap-1">
              Puan:
              <input type="number" min="1" max="100" value="${points}" class="q-points w-14 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 text-xs font-bold focus:outline-none focus:border-amber-400" />
            </label>
            <select class="q-difficulty px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-[11px] font-semibold focus:outline-none focus:border-amber-400">
              ${DIFFICULTIES.map((d) => `<option value="${d.value}" ${difficulty === d.value ? 'selected' : ''}>${d.label}</option>`).join('')}
            </select>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" class="btn-duplicate-q px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-semibold" title="Soruyu Çoğalt">Kopyala</button>
            <button type="button" class="btn-move-up px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs" title="Yukarı Taşı">↑</button>
            <button type="button" class="btn-move-down px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs" title="Aşağı Taşı">↓</button>
            <button type="button" class="btn-remove-q px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold" title="Soruyu Sil">Sil</button>
          </div>
        </div>

        <textarea required rows="2" placeholder="Soru metnini buraya yazın..." class="q-text w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-amber-400 focus:outline-none">${qText}</textarea>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${['A', 'B', 'C', 'D'].map((letter, idx) => `
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center shrink-0">${letter}</span>
              <input required value="${AdminUtils.escapeHtml(opts[idx] || '')}" placeholder="${letter} şıkkı" class="q-opt-${idx} w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:border-amber-400 focus:outline-none" />
            </div>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 items-center">
          <div class="flex items-center gap-2 text-xs text-slate-300">
            <span class="font-semibold">Doğru Cevap:</span>
            <select class="q-ans bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-amber-300 font-bold focus:outline-none focus:border-amber-400">
              <option value="0" ${correctAns === 0 ? 'selected' : ''}>A Şıkkı</option>
              <option value="1" ${correctAns === 1 ? 'selected' : ''}>B Şıkkı</option>
              <option value="2" ${correctAns === 2 ? 'selected' : ''}>C Şıkkı</option>
              <option value="3" ${correctAns === 3 ? 'selected' : ''}>D Şıkkı</option>
            </select>
          </div>
          <input value="${explanation}" placeholder="Çözüm / Açıklama notu (isteğe bağlı)" class="q-explanation w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:border-amber-400 focus:outline-none" />
        </div>
      `;

      // Buton olayları
      wrapper.querySelector('.q-points').oninput = () => this.updateBuilderSummary();

      wrapper.querySelector('.btn-duplicate-q').onclick = () => {
        const snapshot = this._readSingleQuestion(wrapper);
        this.addQuestionField(snapshot);
        this.notify('Soru kopyalandı.', 'info');
      };

      wrapper.querySelector('.btn-remove-q').onclick = () => {
        if (container.children.length <= 1) {
          this.notify('Bir sınavda en az 1 soru bulunmalıdır.', 'warning');
          return;
        }
        wrapper.remove();
        this.renumberQuestions();
        this.updateBuilderSummary();
      };

      wrapper.querySelector('.btn-move-up').onclick = () => {
        if (wrapper.previousElementSibling) {
          container.insertBefore(wrapper, wrapper.previousElementSibling);
          this.renumberQuestions();
        }
      };

      wrapper.querySelector('.btn-move-down').onclick = () => {
        if (wrapper.nextElementSibling) {
          container.insertBefore(wrapper.nextElementSibling, wrapper);
          this.renumberQuestions();
        }
      };

      container.appendChild(wrapper);
      this.renumberQuestions();
      this.updateBuilderSummary();
    },

    _readSingleQuestion(node) {
      return {
        q: node.querySelector('.q-text').value.trim(),
        options: [
          node.querySelector('.q-opt-0').value.trim(),
          node.querySelector('.q-opt-1').value.trim(),
          node.querySelector('.q-opt-2').value.trim(),
          node.querySelector('.q-opt-3').value.trim()
        ],
        answer: Number(node.querySelector('.q-ans').value),
        points: Math.max(1, Number(node.querySelector('.q-points')?.value) || 10),
        difficulty: node.querySelector('.q-difficulty')?.value || 'medium',
        explanation: node.querySelector('.q-explanation')?.value.trim() || ''
      };
    },

    renumberQuestions() {
      const container = document.getElementById('admin-questions-builder');
      if (!container) return;
      Array.from(container.children).forEach((el, idx) => {
        const label = el.querySelector('.q-number-label');
        if (label) label.textContent = String(idx + 1);
      });
    },

    updateBuilderSummary() {
      const summaryEl = document.getElementById('admin-builder-summary');
      if (!summaryEl) return;
      const nodes = document.querySelectorAll('#admin-questions-builder .admin-q-item');
      let totalPoints = 0;
      nodes.forEach((n) => {
        totalPoints += Math.max(1, Number(n.querySelector('.q-points')?.value) || 10);
      });
      summaryEl.textContent = `${nodes.length} Soru • Toplam ${totalPoints} Puan`;
    },

    collectExamFromForm() {
      const titleEl = document.getElementById('new-exam-title');
      const descEl = document.getElementById('new-exam-desc');
      const durationEl = document.getElementById('new-exam-duration');
      const categoryEl = document.getElementById('new-exam-category');

      const title = titleEl ? titleEl.value.trim() : '';
      const description = descEl ? descEl.value.trim() : '';
      const durationMin = durationEl ? Math.max(1, Math.min(240, Number(durationEl.value) || 10)) : 10;
      const category = categoryEl ? categoryEl.value.trim() : 'Genel';

      if (!title) {
        this.notify('Lütfen sınav başlığını girin.', 'warning');
        return null;
      }

      const nodes = document.querySelectorAll('#admin-questions-builder .admin-q-item');
      const questions = [];

      for (let i = 0; i < nodes.length; i++) {
        const data = this._readSingleQuestion(nodes[i]);
        if (!data.q || data.options.some((o) => !o)) {
          this.notify(`${i + 1}. sorunun metni veya şıklarından biri boş bırakılmış.`, 'warning');
          return null;
        }
        questions.push(data);
      }

      return {
        id: this.editingExamId || AdminUtils.generateId('exam'),
        title,
        description: description || `${category} kategorisinde hazırlanan sınav.`,
        category,
        durationMin,
        questions,
        status: document.getElementById('new-exam-status')?.value || 'published',
        isPaid: Boolean(document.getElementById('new-exam-is-paid')?.checked),
        priceTRY: Math.max(0, Number(document.getElementById('new-exam-price')?.value) || 0),
        updatedAt: new Date().toISOString()
      };
    },

    saveExam(event) {
      if (event) event.preventDefault();
      if (!this.verifyAccess()) {
        this.notify('Bu işlem için yönetici yetkisi gerekiyor.', 'danger');
        return;
      }

      const examData = this.collectExamFromForm();
      if (!examData) return;

      const store = AdminUtils.getStore();
      const exams = store.getExams();
      const existingIdx = exams.findIndex((ex) => ex.id === examData.id);

      if (existingIdx >= 0) {
        exams[existingIdx] = { ...exams[existingIdx], ...examData };
        AuditLogger.record('Sınav Güncellendi', examData.title, 'info');
        this.notify(`"${examData.title}" sınavı başarıyla güncellendi.`, 'success');
      } else {
        examData.createdAt = new Date().toISOString();
        exams.unshift(examData);
        AuditLogger.record('Yeni Sınav Yayınlandı', `${examData.title} (${examData.questions.length} soru)`, 'success');
        this.notify(`"${examData.title}" sınavı sisteme yüklendi ve yayınlandı.`, 'success');
      }

      store.saveExams(exams);
      this.resetForm();
      this.renderExamList();
      this.renderOverview();
      if (global.App && typeof global.App.renderExamGrids === 'function') {
        global.App.renderExamGrids();
      }
    },

    resetForm() {
      this.editingExamId = null;
      const form = document.getElementById('admin-exam-form');
      if (form) form.reset();
      const submitBtn = document.getElementById('admin-submit-btn');
      if (submitBtn) submitBtn.textContent = 'Sınavı Sisteme Yükle ve Yayınla';
      this.initQuestionBuilder();
    },

    editExam(examId) {
      if (!this.verifyAccess()) return;
      const exam = AdminUtils.getStore().getExams().find((x) => x.id === examId);
      if (!exam) return;

      this.editingExamId = exam.id;
      this.switchTab('create');

      const titleEl = document.getElementById('new-exam-title');
      const descEl = document.getElementById('new-exam-desc');
      const durationEl = document.getElementById('new-exam-duration');
      const categoryEl = document.getElementById('new-exam-category');
      const submitBtn = document.getElementById('admin-submit-btn');

      if (titleEl) titleEl.value = exam.title;
      if (descEl) descEl.value = exam.description || '';
      if (durationEl) durationEl.value = exam.durationMin;
      if (categoryEl) categoryEl.value = exam.category || 'Genel';
      if (submitBtn) submitBtn.textContent = 'Değişiklikleri Kaydet ve Güncelle';

      this.initQuestionBuilder(exam.questions);
      this.notify(`"${exam.title}" düzenleme moduna alındı.`, 'info');
    },

    duplicateExam(examId) {
      if (!this.verifyAccess()) return;
      const store = AdminUtils.getStore();
      const exams = store.getExams();
      const source = exams.find((x) => x.id === examId);
      if (!source) return;

      const copy = {
        ...JSON.parse(JSON.stringify(source)),
        id: AdminUtils.generateId('exam'),
        title: `${source.title} (Kopya)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      exams.unshift(copy);
      store.saveExams(exams);
      AuditLogger.record('Sınav Çoğaltıldı', copy.title, 'info');
      this.renderExamList();
      this.renderOverview();
      if (global.App && typeof global.App.renderExamGrids === 'function') {
        global.App.renderExamGrids();
      }
      this.notify(`"${copy.title}" oluşturuldu.`, 'success');
    },

    toggleExamStatus(examId) {
      if (!this.verifyAccess()) return;
      const store = AdminUtils.getStore();
      const exams = store.getExams();
      const target = exams.find((x) => x.id === examId);
      if (!target) return;

      target.status = target.status === 'draft' ? 'published' : 'draft';
      store.saveExams(exams);
      AuditLogger.record('Sınav Durumu Değişti', `${target.title} -> ${target.status}`, 'info');
      this.renderExamList();
      if (global.App && typeof global.App.renderExamGrids === 'function') {
        global.App.renderExamGrids();
      }
      this.notify(`Sınav durumu güncellendi: ${target.status === 'published' ? 'Yayında' : 'Taslak'}`, 'info');
    },

    deleteExam(examId) {
      if (!this.verifyAccess()) return;
      const store = AdminUtils.getStore();
      const exam = store.getExams().find((x) => x.id === examId);
      if (!exam) return;

      this.confirm(
        'Sınavı Sil',
        `"${exam.title}" sınavını kalıcı olarak silmek istediğinize emin misiniz?`,
        () => {
          const updated = store.getExams().filter((x) => x.id !== examId);
          store.saveExams(updated);
          AuditLogger.record('Sınav Silindi', exam.title, 'warning');
          this.renderExamList();
          this.renderOverview();
          if (global.App && typeof global.App.renderExamGrids === 'function') {
            global.App.renderExamGrids();
          }
          this.notify('Sınav sistemden silindi.', 'info');
        },
        'Evet, Sil'
      );
    },

    /**
     * ------------------------------------------------------------------------
     * BÖLÜM C: SINAV LİSTESİ & YÖNETİMİ
     * ------------------------------------------------------------------------
     */
    renderExamList() {
      const listEl = document.getElementById('admin-exams-list');
      if (!listEl) return;

      const exams = AdminUtils.getStore().getExams().filter((ex) => {
        const matchesSearch = !this.searchQuery ||
          ex.title.toLowerCase().includes(this.searchQuery) ||
          (ex.description || '').toLowerCase().includes(this.searchQuery);
        const matchesCat = this.categoryFilter === 'all' || (ex.category || 'Genel') === this.categoryFilter;
        return matchesSearch && matchesCat;
      });

      if (exams.length === 0) {
        listEl.innerHTML = `<div class="p-8 text-center text-sm text-slate-400 rounded-2xl bg-slate-900/60 border border-slate-800">Arama kriterlerine uygun sınav bulunamadı.</div>`;
        return;
      }

      listEl.innerHTML = exams.map((ex) => {
        const isPublished = ex.status !== 'draft';
        return `
          <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/35 transition flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="text-sm font-bold text-white truncate">${AdminUtils.escapeHtml(ex.title)}</h4>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isPublished ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'}">
                  ${isPublished ? 'Yayında' : 'Taslak'}
                </span>
                <span class="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 text-[10px] font-semibold">
                  ${AdminUtils.escapeHtml(ex.category || 'Genel')}
                </span>
              </div>
              <p class="text-[11px] text-slate-400">
                ${Array.isArray(ex.questions) ? ex.questions.length : 0} Soru • ${ex.durationMin} Dakika • Güncelleme: ${AdminUtils.formatDate(ex.updatedAt || ex.createdAt)}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="AdminPanel.toggleExamStatus('${ex.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition">
                ${isPublished ? 'Taslağa Al' : 'Yayınla'}
              </button>
              <button type="button" onclick="AdminPanel.duplicateExam('${ex.id}')" class="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-xs font-semibold transition">
                Çoğalt
              </button>
              <button type="button" onclick="AdminPanel.editExam('${ex.id}')" class="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-bold transition">
                Düzenle
              </button>
              <button type="button" onclick="AdminPanel.deleteExam('${ex.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold transition">
                Sil
              </button>
            </div>
          </div>
        `;
      }).join('');
    },

    /**
     * ------------------------------------------------------------------------
     * BÖLÜM D: SONUÇLAR TABLOSU & CSV/EXCEL DIŞA AKTARIM
     * ------------------------------------------------------------------------
     */
    renderResultsTable() {
      const container = document.getElementById('admin-results-list');
      if (!container) return;

      const results = AdminUtils.getStore().getResults().filter((r) => {
        const matchSearch = !this.resultSearchQuery ||
          String(r.userName || '').toLowerCase().includes(this.resultSearchQuery) ||
          String(r.examTitle || '').toLowerCase().includes(this.resultSearchQuery);
        const matchStatus = this.resultStatusFilter === 'all' ||
          (this.resultStatusFilter === 'violation' && r.byViolation) ||
          (this.resultStatusFilter === 'clean' && !r.byViolation);
        return matchSearch && matchStatus;
      });

      if (results.length === 0) {
        container.innerHTML = `<div class="p-8 text-center text-sm text-slate-400 rounded-2xl bg-slate-900/60 border border-slate-800">Kayıtlı sınav sonucu bulunmuyor.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="overflow-x-auto rounded-2xl border border-slate-800">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900 text-slate-400 uppercase tracking-wider">
              <tr>
                <th class="p-3">Aday</th>
                <th class="p-3">Sınav</th>
                <th class="p-3">Puan</th>
                <th class="p-3">Doğru / Yanlış</th>
                <th class="p-3">Durum</th>
                <th class="p-3">Tarih</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80 bg-slate-950/60">
              ${results.map((r) => `
                <tr class="hover:bg-slate-900/60 transition">
                  <td class="p-3 font-semibold text-white">${AdminUtils.escapeHtml(r.userName || 'Aday')}</td>
                  <td class="p-3 text-slate-300">${AdminUtils.escapeHtml(r.examTitle)}</td>
                  <td class="p-3 font-black text-sky-400">${r.score}</td>
                  <td class="p-3">
                    <span class="text-emerald-400 font-bold">${r.correct}</span> /
                    <span class="text-rose-400 font-bold">${r.wrong}</span>
                  </td>
                  <td class="p-3">
                    ${r.byViolation
                      ? '<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-bold">Kural İhlali</span>'
                      : Number(r.score || 0) >= this.settings.passingScore
                        ? '<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">Başarılı</span>'
                        : '<span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">Tamamlandı</span>'}
                  </td>
                  <td class="p-3 text-slate-500">${AdminUtils.escapeHtml(r.date)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    },

    exportResultsCsv() {
      if (!this.verifyAccess()) return;
      const results = AdminUtils.getStore().getResults();
      if (!results.length) {
        this.notify('Dışa aktarılacak sonuç bulunmuyor.', 'warning');
        return;
      }

      const header = ['Aday', 'Sinav', 'Puan', 'Dogru', 'Yanlis', 'Kural_Ihlali', 'Tarih'].join(',');
      const rows = results.map((r) => [
        AdminUtils.escapeCsv(r.userName || 'Aday'),
        AdminUtils.escapeCsv(r.examTitle),
        AdminUtils.escapeCsv(r.score),
        AdminUtils.escapeCsv(r.correct),
        AdminUtils.escapeCsv(r.wrong),
        AdminUtils.escapeCsv(r.byViolation ? 'Evet' : 'Hayir'),
        AdminUtils.escapeCsv(r.date)
      ].join(','));

      const csvContent = '\uFEFF' + [header, ...rows].join('\n');
      AdminUtils.downloadFile(csvContent, `kurt-ss-sonuclar-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
      AuditLogger.record('CSV Rapor İndirildi', `${results.length} sonuç`, 'info');
      this.notify('Excel uyumlu CSV raporu indirildi.', 'success');
    },

    /**
     * ------------------------------------------------------------------------
     * BÖLÜM E: AYARLAR, YEDEKLEME VE DENETİM KAYITLARI
     * ------------------------------------------------------------------------
     */
    renderSettingsForm() {
      const bindToggle = (id, key) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.checked = Boolean(this.settings[key]);
        el.onchange = () => this.saveSettings({ [key]: el.checked });
      };

      bindToggle('setting-strict-tab', 'strictFullscreen');
      bindToggle('setting-shuffle', 'shuffleQuestions');
      bindToggle('setting-shuffle-opts', 'shuffleOptions');
      bindToggle('setting-disable-copy', 'disableCopyPaste');
      bindToggle('setting-disable-devtools', 'disableDevToolsKeys');
      bindToggle('setting-instant-result', 'showInstantResult');
      bindToggle('setting-solution-notes', 'showSolutionNotes');
      bindToggle('setting-allow-retake', 'allowRetake');
      bindToggle('setting-maintenance', 'maintenanceMode');

      const bindNumber = (id, key, min, max) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = String(this.settings[key]);
        el.onchange = () => {
          const val = Math.max(min, Math.min(max, Number(el.value) || min));
          el.value = String(val);
          this.saveSettings({ [key]: val });
        };
      };

      bindNumber('setting-max-violations', 'maxViolations', 1, 10);
      bindNumber('setting-passing-score', 'passingScore', 1, 100);
      bindNumber('setting-autosave-sec', 'autoSaveIntervalSec', 5, 120);
    },

    renderAuditLogs() {
      const container = document.getElementById('admin-audit-list');
      if (!container) return;
      const logs = AuditLogger.getLogs();

      if (logs.length === 0) {
        container.innerHTML = `<div class="p-6 text-center text-xs text-slate-400 rounded-2xl bg-slate-900/60 border border-slate-800">Henüz kayıtlı işlem geçmişi yok.</div>`;
        return;
      }

      container.innerHTML = logs.map((log) => {
        const color = log.level === 'warning' ? 'text-amber-300' : log.level === 'success' ? 'text-emerald-300' : 'text-sky-300';
        return `
          <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-start justify-between gap-3 text-xs">
            <div>
              <span class="font-bold ${color}">${AdminUtils.escapeHtml(log.action)}</span>
              <span class="text-slate-400 ml-2">${AdminUtils.escapeHtml(log.details)}</span>
            </div>
            <span class="text-[10px] text-slate-500 shrink-0">${AdminUtils.formatDate(log.timestamp)}</span>
          </div>
        `;
      }).join('');
    },

    exportBackup() {
      if (!this.verifyAccess()) return;
      const store = AdminUtils.getStore();
      const payload = {
        app: BRAND.SHORT_NAME,
        fullName: BRAND.FULL_NAME,
        logo: BRAND.LOGO_PATH,
        exportedAt: new Date().toISOString(),
        version: '4.0',
        settings: this.settings,
        exams: store.getExams(),
        results: store.getResults()
      };
      AdminUtils.downloadFile(
        JSON.stringify(payload, null, 2),
        `kurt-ss-tam-yedek-${Date.now()}.json`,
        'application/json'
      );
      AuditLogger.record('Tam Yedek Alındı', `${payload.exams.length} sınav, ${payload.results.length} sonuç`, 'success');
      this.notify('Sistem yedeği başarıyla indirildi.', 'success');
    },

    importBackup(file) {
      if (!this.verifyAccess() || !file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!Array.isArray(parsed.exams)) {
            throw new Error('Geçersiz sınav verisi');
          }
          const store = AdminUtils.getStore();
          store.saveExams(parsed.exams);
          if (Array.isArray(parsed.results) && typeof store.saveResults === 'function') {
            store.saveResults(parsed.results);
          }
          if (parsed.settings) {
            this.saveSettings(parsed.settings, true);
          }
          AuditLogger.record('Yedek Geri Yüklendi', `${parsed.exams.length} sınav yüklendi`, 'success');
          this.renderOverview();
          this.renderExamList();
          this.renderResultsTable();
          this.renderSettingsForm();
          if (global.App && typeof global.App.renderExamGrids === 'function') {
            global.App.renderExamGrids();
          }
          this.notify(`${parsed.exams.length} sınav yedekten başarıyla yüklendi.`, 'success');
        } catch {
          this.notify('Yedek dosyası okunamadı. Lütfen geçerli bir KURT SS JSON dosyası seçin.', 'danger');
        }
      };
      reader.readAsText(file);
    }
  };

  global.AdminPanel = AdminPanel;
})(window);
```