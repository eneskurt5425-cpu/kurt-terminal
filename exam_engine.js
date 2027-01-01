```javascript
/**
 * ============================================================================
 * KURT SS (KURT Sınav Sistemi) — Sınav Motoru, Veri Deposu & Puanlama
 * Dosya: exam_engine.js
 * Sürüm: 5.0 Enterprise
 * Marka Görseli: icon-1798835405105.png
 * ============================================================================
 * Özellikler:
 *  - ExamStore: Varsayılan sınavlar, sonuçlar ve otomatik cevap taslağı.
 *  - ExamEngine: Soru/şık karıştırma, geri sayım, klavye kısayolları, ihlal
 *    ile otomatik sonlandırma, puan/net/başarı analizi ve sonuç özeti.
 *  - Standart kullanıcı arayüzünde hiçbir yönetici/VIP ibaresi göstermez.
 * ============================================================================
 */

(function (global) {
  'use strict';

  const EXAM_CONFIG = Object.freeze({
    STORAGE_EXAMS: 'kurt_ss_exams_v5',
    STORAGE_RESULTS: 'kurt_ss_results_v5',
    STORAGE_DRAFT: 'kurt_ss_exam_draft_v5',
    MAX_RESULTS: 250,
    DEFAULT_MAX_VIOLATIONS: 3,
    LETTERS: Object.freeze(['A', 'B', 'C', 'D', 'E'])
  });

  const DEFAULT_EXAMS = Object.freeze([
    {
      id: 'exam-general-1',
      title: 'Genel Kültür & Teknoloji Denemesi',
      description: 'KURT SS güvenlik korumalı örnek başlangıç sınavı.',
      category: 'Yazılım & Teknoloji',
      durationMin: 6,
      status: 'published',
      isPaid: false,
      priceTRY: 0,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
      questions: [
        {
          q: 'KURT SS platformunun tam açılımı aşağıdakilerden hangisidir?',
          options: ['KURT Sosyal Sistem', 'KURT Sınav Sistemi', 'KURT Süper Sunucu', 'KURT Sanal Stüdyo'],
          answer: 1,
          points: 25,
          difficulty: 'easy',
          explanation: 'KURT SS, KURT Sınav Sistemi kısaltmasıdır.'
        },
        {
          q: 'Bir web uygulamasının tarayıcı menüsünden telefona veya bilgisayara yüklenmesini sağlayan yapı hangisidir?',
          options: ['FTP', 'PWA (Progressive Web App)', 'BIOS', 'SMTP'],
          answer: 1,
          points: 25,
          difficulty: 'easy',
          explanation: 'manifest.json ve Service Worker ile çalışan uygulamalar PWA olarak kurulabilir.'
        },
        {
          q: 'Sınav güvenliğinde sekme değiştirildiğini algılayan tarayıcı olayı hangisidir?',
          options: ['onclick', 'onmouseover', 'visibilitychange', 'onload'],
          answer: 2,
          points: 25,
          difficulty: 'medium',
          explanation: 'visibilitychange olayı sayfanın arka plana alındığını tespit eder.'
        },
        {
          q: 'Otomatik bot ve script girişlerini engellemek için kullanılan temel yöntem hangisidir?',
          options: ['CAPTCHA / İnsan Doğrulaması', 'Duvar kağıdı', 'Ekran parlaklığı', 'Ses sürücüsü'],
          answer: 0,
          points: 25,
          difficulty: 'easy',
          explanation: 'Doğrulama testleri ve hız sınırlamaları bot trafiğini azaltır.'
        }
      ]
    },
    {
      id: 'exam-cyber-1',
      title: 'Siber Güvenlik & Ağ Temelleri',
      description: 'Şifreleme, kimlik doğrulama ve web güvenliği soruları.',
      category: 'Siber Güvenlik',
      durationMin: 8,
      status: 'published',
      isPaid: false,
      priceTRY: 0,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
      questions: [
        {
          q: 'HTTPS protokolündeki "S" harfi neyi ifade eder?',
          options: ['Speed', 'Secure', 'System', 'Server'],
          answer: 1,
          points: 30,
          difficulty: 'easy',
          explanation: 'HTTPS, TLS/SSL şifrelemesi ile güvenli iletişim sağlar.'
        },
        {
          q: 'Aşağıdaki şifrelerden hangisi kaba kuvvet (brute-force) saldırılarına karşı daha dayanıklıdır?',
          options: ['123456', 'enes123', 'K!9x#pL2$mQ8', 'password'],
          answer: 2,
          points: 35,
          difficulty: 'medium',
          explanation: 'Uzun, büyük/küçük harf, rakam ve sembol içeren şifreler daha güçlüdür.'
        },
        {
          q: 'Kullanıcıları sahte sayfalara yönlendirerek bilgi toplama saldırısına ne ad verilir?',
          options: ['Phishing (Oltalama)', 'Caching', 'Rendering', 'Compiling'],
          answer: 0,
          points: 35,
          difficulty: 'medium',
          explanation: 'Oltalama saldırıları sosyal mühendislik temellidir.'
        }
      ]
    }
  ]);

  const ExamStore = {
    cloneDefaults() {
      return JSON.parse(JSON.stringify(DEFAULT_EXAMS));
    },

    getExams() {
      try {
        const raw = localStorage.getItem(EXAM_CONFIG.STORAGE_EXAMS);
        if (!raw) {
          const initial = this.cloneDefaults();
          this.saveExams(initial);
          return initial;
        }
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : this.cloneDefaults();
      } catch {
        return this.cloneDefaults();
      }
    },

    saveExams(exams) {
      try {
        const list = Array.isArray(exams) ? exams : [];
        localStorage.setItem(EXAM_CONFIG.STORAGE_EXAMS, JSON.stringify(list));
      } catch (err) {
        console.warn('[KURT SS ExamStore] Sınavlar kaydedilemedi:', err);
      }
    },

    getResults() {
      try {
        const raw = localStorage.getItem(EXAM_CONFIG.STORAGE_RESULTS);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },

    saveResults(results) {
      try {
        const list = Array.isArray(results) ? results.slice(0, EXAM_CONFIG.MAX_RESULTS) : [];
        localStorage.setItem(EXAM_CONFIG.STORAGE_RESULTS, JSON.stringify(list));
      } catch (err) {
        console.warn('[KURT SS ExamStore] Sonuçlar kaydedilemedi:', err);
      }
    },

    addResult(result) {
      const current = this.getResults();
      current.unshift(result);
      this.saveResults(current);
      if (global.OfflineSyncQueue && typeof global.OfflineSyncQueue.enqueue === 'function') {
        global.OfflineSyncQueue.enqueue('exam_result', result);
      }
    },

    saveDraft(draft) {
      try {
        localStorage.setItem(EXAM_CONFIG.STORAGE_DRAFT, JSON.stringify(draft));
      } catch {
        return;
      }
    },

    getDraft() {
      try {
        const raw = localStorage.getItem(EXAM_CONFIG.STORAGE_DRAFT);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    clearDraft() {
      try {
        localStorage.removeItem(EXAM_CONFIG.STORAGE_DRAFT);
      } catch {
        return;
      }
    }
  };

  function shuffleArray(source) {
    const arr = source.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function escapeText(value) {
    if (global.Security && typeof global.Security.sanitizeText === 'function') {
      return global.Security.sanitizeText(String(value ?? ''));
    }
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const ExamEngine = {
    activeExam: null,
    preparedQuestions: [],
    selectedAnswers: {},
    flaggedQuestions: {},
    currentIndex: 0,
    remainingSec: 0,
    totalDurationSec: 0,
    timerId: null,
    autoSaveId: null,
    isFinished: false,
    startedAt: null,
    lastResult: null,

    getSettings() {
      const adminSettings = global.AdminPanel && global.AdminPanel.settings
        ? global.AdminPanel.settings
        : null;
      return {
        maxViolations: Number(adminSettings?.maxViolations) || EXAM_CONFIG.DEFAULT_MAX_VIOLATIONS,
        shuffleQuestions: adminSettings?.shuffleQuestions !== false,
        shuffleOptions: adminSettings?.shuffleOptions !== false,
        autoSaveIntervalSec: Math.max(5, Number(adminSettings?.autoSaveIntervalSec) || 15),
        showSolutionNotes: Boolean(adminSettings?.showSolutionNotes),
        passingScore: Number(adminSettings?.passingScore) || 60,
        allowRetake: adminSettings?.allowRetake !== false,
        maintenanceMode: Boolean(adminSettings?.maintenanceMode)
      };
    },

    notify(message, type = 'info') {
      if (global.UI && typeof global.UI.toast === 'function') {
        global.UI.toast(message, type);
      } else {
        console.log(`[KURT SS Exam][${type}] ${message}`);
      }
    },

    prepareQuestions(exam, settings) {
      const rawList = Array.isArray(exam.questions) ? exam.questions : [];
      const indexed = rawList.map((qItem, origIdx) => {
        const opts = Array.isArray(qItem.options) ? qItem.options.slice() : [];
        const optionPairs = opts.map((text, optIdx) => ({
          text,
          isCorrect: optIdx === Number(qItem.answer)
        }));
        const orderedOptions = settings.shuffleOptions ? shuffleArray(optionPairs) : optionPairs;
        const correctIndex = orderedOptions.findIndex((o) => o.isCorrect);

        return {
          origIndex: origIdx,
          q: qItem.q,
          options: orderedOptions.map((o) => o.text),
          answer: correctIndex >= 0 ? correctIndex : 0,
          points: Math.max(1, Number(qItem.points) || 10),
          difficulty: qItem.difficulty || 'medium',
          explanation: qItem.explanation || ''
        };
      });

      return settings.shuffleQuestions ? shuffleArray(indexed) : indexed;
    },

    start(examId) {
      const user = global.Auth && typeof global.Auth.getCurrentUser === 'function'
        ? global.Auth.getCurrentUser()
        : null;

      if (!user) {
        this.notify('Sınava başlamak için önce giriş yapmalısınız.', 'warning');
        if (global.App && typeof global.App.navigate === 'function') {
          global.App.navigate('auth');
        }
        return;
      }

      const settings = this.getSettings();
      const isAdmin = global.Auth && typeof global.Auth.isAdmin === 'function'
        ? global.Auth.isAdmin(user.email)
        : false;

      if (settings.maintenanceMode && !isAdmin) {
        this.notify('Sistem şu anda bakım modundadır. Lütfen daha sonra tekrar deneyin.', 'warning');
        return;
      }

      const exam = ExamStore.getExams().find((x) => x.id === examId);
      if (!exam) {
        this.notify('Sınav bulunamadı.', 'danger');
        return;
      }

      if (!settings.allowRetake && !isAdmin) {
        const alreadyDone = ExamStore.getResults().some(
          (r) => r.examId === exam.id && r.userEmail === user.email
        );
        if (alreadyDone) {
          this.notify('Bu sınavı daha önce tamamladınız.', 'warning');
          return;
        }
      }

      if (global.StoreAccessManager && typeof global.StoreAccessManager.canStartExam === 'function') {
        const access = global.StoreAccessManager.canStartExam(exam);
        if (!access.allowed) {
          global.StoreAccessManager.promptUpgradeOrRestore(exam);
          return;
        }
      }

      const launch = () => {
        this.activeExam = exam;
        this.preparedQuestions = this.prepareQuestions(exam, settings);
        this.selectedAnswers = {};
        this.flaggedQuestions = {};
        this.currentIndex = 0;
        this.totalDurationSec = Math.max(60, Number(exam.durationMin || 10) * 60);
        this.remainingSec = this.totalDurationSec;
        this.isFinished = false;
        this.startedAt = new Date().toISOString();
        this.lastResult = null;

        const titleEl = document.getElementById('exam-active-title');
        if (titleEl) titleEl.textContent = exam.title;

        if (global.App && typeof global.App.navigate === 'function') {
          global.App.navigate('exam');
        }

        if (global.Security && typeof global.Security.enableExamLock === 'function') {
          global.Security.enableExamLock({
            maxViolations: settings.maxViolations,
            onViolationLimit: () => this.finishExam(true)
          });
        }

        this.bindKeyboardNavigation();
        this.renderQuestion();
        this.startTimer();
        this.startAutoSave(settings.autoSaveIntervalSec, user.email);
        this.persistDraft(user.email);
      };

      if (global.UI && typeof global.UI.confirm === 'function') {
        global.UI.confirm({
          title: 'Sınavı Başlat',
          message: `"${exam.title}" sınavı ${exam.durationMin} dakika sürecektir. Başladığında tam ekran ve sekme koruma kuralları aktif olur.`,
          icon: '🔒',
          confirmText: 'Sınavı Başlat',
          onConfirm: launch
        });
      } else {
        launch();
      }
    },

    bindKeyboardNavigation() {
      this.unbindKeyboardNavigation();
      this._keyHandler = (e) => {
        if (this.isFinished) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.prev();
        }
      };
      document.addEventListener('keydown', this._keyHandler);
    },

    unbindKeyboardNavigation() {
      if (this._keyHandler) {
        document.removeEventListener('keydown', this._keyHandler);
        this._keyHandler = null;
      }
    },

    startTimer() {
      clearInterval(this.timerId);
      this.updateTimerUI();
      this.timerId = setInterval(() => {
        if (this.isFinished) {
          clearInterval(this.timerId);
          return;
        }
        this.remainingSec -= 1;
        this.updateTimerUI();
        if (this.remainingSec <= 0) {
          clearInterval(this.timerId);
          this.notify('Süreniz doldu! Sınavınız otomatik olarak kaydedildi.', 'warning');
          this.finishExam(false);
        }
      }, 1000);
    },

    updateTimerUI() {
      const safeSec = Math.max(0, this.remainingSec);
      const mins = String(Math.floor(safeSec / 60)).padStart(2, '0');
      const secs = String(safeSec % 60).padStart(2, '0');
      const timerEl = document.getElementById('exam-timer');
      const boxEl = document.getElementById('exam-timer-box');
      if (timerEl) timerEl.textContent = `${mins}:${secs}`;
      if (boxEl) {
        if (safeSec <= 30) {
          boxEl.classList.add('border-rose-500', 'text-rose-400', 'danger-pulse');
        } else {
          boxEl.classList.remove('border-rose-500', 'text-rose-400', 'danger-pulse');
        }
      }
    },

    startAutoSave(intervalSec, userEmail) {
      clearInterval(this.autoSaveId);
      this.autoSaveId = setInterval(() => {
        if (!this.isFinished && this.activeExam) {
          this.persistDraft(userEmail);
        }
      }, intervalSec * 1000);
    },

    persistDraft(userEmail) {
      if (!this.activeExam) return;
      ExamStore.saveDraft({
        examId: this.activeExam.id,
        userEmail,
        startedAt: this.startedAt,
        remainingSec: this.remainingSec,
        currentIndex: this.currentIndex,
        selectedAnswers: this.selectedAnswers,
        flaggedQuestions: this.flaggedQuestions,
        savedAt: new Date().toISOString()
      });
    },

    selectOption(optionIndex) {
      if (this.isFinished) return;
      this.selectedAnswers[this.currentIndex] = optionIndex;
      const user = global.Auth && global.Auth.getCurrentUser ? global.Auth.getCurrentUser() : null;
      this.persistDraft(user ? user.email : '');
      this.renderQuestion();
    },

    toggleFlag() {
      if (this.isFinished) return;
      this.flaggedQuestions[this.currentIndex] = !this.flaggedQuestions[this.currentIndex];
      this.renderQuestion();
    },

    prev() {
      if (this.currentIndex > 0) {
        this.currentIndex -= 1;
        this.renderQuestion();
      }
    },

    next() {
      if (this.currentIndex < this.preparedQuestions.length - 1) {
        this.currentIndex += 1;
        this.renderQuestion();
      }
    },

    jumpTo(index) {
      if (index >= 0 && index < this.preparedQuestions.length) {
        this.currentIndex = index;
        this.renderQuestion();
      }
    },

    renderQuestion() {
      const total = this.preparedQuestions.length;
      if (!total) return;
      const item = this.preparedQuestions[this.currentIndex];
      const answeredCount = Object.keys(this.selectedAnswers).length;
      const isFlagged = Boolean(this.flaggedQuestions[this.currentIndex]);

      const badgeEl = document.getElementById('exam-q-badge');
      const progressEl = document.getElementById('exam-progress-text');
      const textEl = document.getElementById('exam-q-text');
      const container = document.getElementById('exam-options-container');
      const dotsEl = document.getElementById('exam-dots');
      const prevBtn = document.getElementById('exam-prev-btn');
      const nextBtn = document.getElementById('exam-next-btn');

      if (badgeEl) {
        badgeEl.textContent = `Soru ${this.currentIndex + 1} • ${item.points} Puan (${answeredCount}/${total} Yanıtlandı)`;
      }
      if (progressEl) {
        progressEl.textContent = `${this.currentIndex + 1} / ${total}`;
      }
      if (textEl) {
        textEl.textContent = item.q;
      }

      if (container) {
        container.innerHTML = '';
        item.options.forEach((optText, idx) => {
          const selected = this.selectedAnswers[this.currentIndex] === idx;
          const letter = EXAM_CONFIG.LETTERS[idx] || String(idx + 1);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `option-card w-full text-left p-4 rounded-2xl border flex items-center gap-3.5 ${
            selected
              ? 'selected border-sky-400'
              : 'border-slate-700 bg-slate-900/70'
          }`;
          btn.innerHTML = `
            <span class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
              selected ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-300'
            }">${letter}</span>
            <span class="text-sm sm:text-base font-medium text-slate-100">${escapeText(optText)}</span>
          `;
          btn.onclick = () => this.selectOption(idx);
          container.appendChild(btn);
        });

        const flagRow = document.createElement('div');
        flagRow.className = 'pt-1 flex justify-end';
        flagRow.innerHTML = `
          <button type="button" id="exam-flag-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
            isFlagged
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
          }">
            ${isFlagged ? '🚩 İşaretlendi' : '🏳️ Sonra Dönmek İçin İşaretle'}
          </button>
        `;
        flagRow.querySelector('#exam-flag-btn').onclick = () => this.toggleFlag();
        container.appendChild(flagRow);
      }

      if (prevBtn) prevBtn.disabled = this.currentIndex === 0;
      if (nextBtn) {
        const isLast = this.currentIndex === total - 1;
        nextBtn.textContent = isLast ? 'Sınavı Bitir ✓' : 'Sonraki →';
        nextBtn.onclick = () => (isLast ? this.confirmFinish() : this.next());
      }

      if (dotsEl) {
        dotsEl.innerHTML = '';
        for (let i = 0; i < total; i++) {
          const active = i === this.currentIndex;
          const answered = this.selectedAnswers[i] !== undefined;
          const flagged = Boolean(this.flaggedQuestions[i]);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `w-7 h-7 rounded-lg text-xs font-bold transition ${
            active
              ? 'bg-sky-500 text-white'
              : flagged
                ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40'
                : answered
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-800 text-slate-400'
          }`;
          btn.textContent = String(i + 1);
          btn.onclick = () => this.jumpTo(i);
          dotsEl.appendChild(btn);
        }
      }
    },

    confirmFinish() {
      if (this.isFinished) return;
      const total = this.preparedQuestions.length;
      const answered = Object.keys(this.selectedAnswers).length;
      const unanswered = total - answered;

      const msg = unanswered > 0
        ? `${unanswered} adet boş sorunuz bulunuyor. Sınavı şimdi bitirmek istediğinize emin misiniz?`
        : 'Tüm sorular yanıtlandı. Sınavı bitirip puanınızı hesaplamak istiyor musunuz?';

      if (global.UI && typeof global.UI.confirm === 'function') {
        global.UI.confirm({
          title: 'Sınavı Tamamla',
          message: msg,
          icon: '🏁',
          confirmText: 'Sınavı Bitir',
          onConfirm: () => this.finishExam(false)
        });
      } else {
        this.finishExam(false);
      }
    },

    finishExam(byViolation = false) {
      if (this.isFinished) return;
      this.isFinished = true;

      clearInterval(this.timerId);
      clearInterval(this.autoSaveId);
      this.unbindKeyboardNavigation();

      if (global.Security && typeof global.Security.disableExamLock === 'function') {
        global.Security.disableExamLock();
      }

      const settings = this.getSettings();
      let correct = 0;
      let wrong = 0;
      let blank = 0;
      let earnedPoints = 0;
      let maxPoints = 0;

      this.preparedQuestions.forEach((q, idx) => {
        maxPoints += q.points;
        const chosen = this.selectedAnswers[idx];
        if (chosen === undefined) {
          blank += 1;
        } else if (chosen === q.answer) {
          correct += 1;
          earnedPoints += q.points;
        } else {
          wrong += 1;
        }
      });

      const total = Math.max(1, this.preparedQuestions.length);
      const score = maxPoints > 0
        ? Math.round((earnedPoints / maxPoints) * 100)
        : Math.round((correct / total) * 100);

      const user = global.Auth && global.Auth.getCurrentUser ? global.Auth.getCurrentUser() : null;
      const violations = global.Security && typeof global.Security.violations === 'number'
        ? global.Security.violations
        : 0;

      const resultRecord = {
        id: 'res-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        examId: this.activeExam ? this.activeExam.id : 'unknown',
        examTitle: this.activeExam ? this.activeExam.title : 'Sınav',
        userEmail: user ? user.email : '',
        userName: user ? user.name : 'Aday',
        score,
        earnedPoints,
        maxPoints,
        correct,
        wrong,
        blank,
        violations,
        byViolation: Boolean(byViolation),
        passed: !byViolation && score >= settings.passingScore,
        durationUsedSec: Math.max(0, this.totalDurationSec - Math.max(0, this.remainingSec)),
        date: new Date().toLocaleString('tr-TR')
      };

      ExamStore.addResult(resultRecord);
      ExamStore.clearDraft();
      this.lastResult = resultRecord;

      const scoreEl = document.getElementById('res-score');
      const correctEl = document.getElementById('res-correct');
      const wrongEl = document.getElementById('res-wrong');
      const emojiEl = document.getElementById('result-emoji');
      const subtitleEl = document.getElementById('result-subtitle');

      if (scoreEl) scoreEl.textContent = String(score);
      if (correctEl) correctEl.textContent = String(correct);
      if (wrongEl) wrongEl.textContent = String(wrong + blank);
      if (emojiEl) {
        emojiEl.textContent = byViolation ? '🚫' : score >= settings.passingScore ? '🏆' : '📘';
      }
      if (subtitleEl) {
        subtitleEl.textContent = byViolation
          ? `Güvenlik kuralı ihlali (${violations}/${settings.maxViolations}) nedeniyle sınav otomatik sonlandırıldı.`
          : `${resultRecord.examTitle} değerlendirildi (${earnedPoints}/${maxPoints} puan, ${blank} boş).`;
      }

      if (global.App && typeof global.App.navigate === 'function') {
        global.App.navigate('result');
      }
    }
  };

  global.ExamStore = ExamStore;
  global.ExamEngine = ExamEngine;
})(window);
```