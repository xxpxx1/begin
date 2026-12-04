import { escapeHTML } from '../core/security.js';
import { store } from '../state.js?v=36';
import { speakText, playTone, startRecognition, evaluateSpeech } from './speak.js?v=36';

export function initPathModule(levelsData, notifyIsland, openSheet, closeSheet) {
  const pillsEl = document.getElementById('levelPills');
  const unitsEl = document.getElementById('unitsList');
  let activeLevel = store.state.currentLevel || 'A1';

  const difficultyNote = {
    A1: 'Pemula · Kosakata dasar & tempo santai',
    A2: 'Dasar · Percakapan harian & rencana',
    B1: 'Menengah · Opini & pemecahan masalah',
    B2: 'Menengah Atas · Nuansa kerja & kata pengecoh',
    C1: 'Mahir · Retorika strategis & akurasi tinggi'
  };

  function render() {
    pillsEl.innerHTML = levelsData.levels.map((lvl) => `
      <button class="level-pill ${lvl.id === activeLevel ? 'active' : ''}" data-lvl="${lvl.id}">${lvl.id} · ${lvl.title}</button>
    `).join('');
    pillsEl.querySelectorAll('[data-lvl]').forEach((btn) => {
      btn.onclick = () => { activeLevel = btn.dataset.lvl; store.setLevel(activeLevel); render(); };
    });

    const levelObj = levelsData.levels.find((l) => l.id === activeLevel) || levelsData.levels[0];
    unitsEl.innerHTML = `
      <div class="ios-card" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div class="card-label" style="color:${levelObj.color};">CEFR ${levelObj.id}</div>
          <span style="font-size:11px;font-weight:700;color:var(--ios-blue);">${difficultyNote[levelObj.id] || ''}</span>
        </div>
        <h2 style="font-size:21px;margin:4px 0 2px;">${levelObj.title}</h2>
        <p style="font-size:13px;color:var(--text-secondary);">${levelObj.subtitle}</p>
      </div>
      ${levelObj.units.map((u, idx) => {
        const done = store.state.completedUnits.includes(u.id);
        return `
          <div class="ios-card unit-card interactive" data-uid="${u.id}">
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="unit-badge" style="background:${done ? 'var(--ios-green)' : levelObj.color};">${done ? '✓' : idx + 1}</div>
              <div>
                <div style="font-weight:700;font-size:15px;">${escapeHTML(u.title)}</div>
                <div style="font-size:12px;color:var(--text-secondary);">${u.duration} · +${u.xp} XP</div>
              </div>
            </div>
            <span style="color:var(--ios-blue);font-weight:800;font-size:18px;">›</span>
          </div>`;
      }).join('')}
    `;
    unitsEl.querySelectorAll('[data-uid]').forEach((card) => {
      card.onclick = () => launchUnit(levelObj, levelObj.units.find((u) => u.id === card.dataset.uid));
    });
  }

  function launchUnit(levelObj, unit) {
    if (!unit || !Array.isArray(unit.exercises) || unit.exercises.length === 0) return;
    let step = 0;
    const isHard = ['B2', 'C1'].includes(levelObj.id);
    const minPass = isHard ? 80 : 65;

    const exitUnit = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      closeSheet();
      render();
    };

    const skipExercise = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      step += 1;
      if (typeof notifyIsland === 'function') notifyIsland('Soal dilewati');
      renderExercise();
    };

    const sheetNavHeader = (badgeText, badgeColor, rightNote = '') => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <span class="card-label" style="color:${badgeColor};margin:0;">${badgeText}</span>
        <div style="display:flex;align-items:center;gap:6px;">
          ${rightNote ? `<span style="font-size:11px;font-weight:700;color:var(--text-secondary);">${rightNote}</span>` : ''}
          <button type="button" class="btn-secondary" id="unitSkipBtn" style="padding:5px 10px;font-size:11.5px;min-height:30px;">Lewati →</button>
          <button type="button" class="btn-secondary" id="unitExitBtn" style="padding:5px 9px;font-size:12px;min-height:30px;" aria-label="Keluar latihan">✕</button>
        </div>
      </div>
    `;

    const bindSheetNav = () => {
      const exitBtn = document.getElementById('unitExitBtn');
      const skipBtn = document.getElementById('unitSkipBtn');
      if (exitBtn) exitBtn.onclick = exitUnit;
      if (skipBtn) skipBtn.onclick = skipExercise;
    };

    function showAppreciation(sentence, xpGain, onContinue, isSimulated = false) {
      playTone('fanfare');
      if (navigator.vibrate) navigator.vibrate([15, 40, 25]);
      const nextLabel = step + 1 < unit.exercises.length ? 'Lanjut Soal Berikutnya →' : 'Selesaikan Unit ✓';
      openSheet(`
        <div style="display:flex;justify-content:flex-end;margin-bottom:4px;">
          <button type="button" class="btn-secondary" id="unitExitBtn" style="padding:5px 9px;font-size:12px;min-height:30px;" aria-label="Tutup">✕ Tutup</button>
        </div>
        <div class="praise-stage">
          <div class="praise-badge">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          ${isSimulated ? '<div class="card-label" style="color:var(--text-secondary);">MODE SIMULASI · 0 XP (TIDAK TERCATAT)</div>' : `<div class="card-label" style="color:var(--ios-green);">+${xpGain} XP EARNED</div>`}
          <h2 class="jakarta-heading" style="font-size:26px;margin:4px 0 6px;">${isHard ? 'Outstanding!' : 'Perfect!'}</h2>
          <p style="font-size:14.5px;font-weight:700;color:var(--text-primary);margin-bottom:14px;">"${escapeHTML(sentence)}"</p>
          <div style="display:grid;grid-template-columns:1fr 1.8fr;gap:8px;">
            <button type="button" class="btn-secondary" id="replayPraiseBtn">Dengar Ulang</button>
            <button type="button" class="btn-primary" id="nextAfterAudioBtn">${nextLabel}</button>
          </div>
        </div>
      `);
      bindSheetNav();
      speakText(sentence);
      const replayBtn = document.getElementById('replayPraiseBtn');
      const nextBtn = document.getElementById('nextAfterAudioBtn');
      if (replayBtn) replayBtn.onclick = () => speakText(sentence);
      if (nextBtn) {
        nextBtn.onclick = () => {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch {}
          }
          onContinue();
        };
      }
    }

    function renderExercise() {
      if (step >= unit.exercises.length) {
        store.completeUnit(unit.id, unit.xp);
        closeSheet();
        render();
        return;
      }
      const ex = unit.exercises[step];

      if (ex.type === 'arrange') {
        const distractors = isHard ? ['however', 'nearly'] : [];
        const pool = [...ex.tokens, ...distractors].sort(() => Math.random() - 0.5);
        let picked = [];
        let checked = false;

        const drawArrange = () => {
          openSheet(`
            ${sheetNavHeader(`Soal ${step + 1} dari ${unit.exercises.length} · Susun Kalimat`, 'var(--ios-blue)', `Level ${levelObj.id}`)}
            <h3 style="font-size:18px;margin:6px 0 6px;line-height:1.4;">${escapeHTML(ex.prompt)}</h3>
            <p style="font-size:12px;color:var(--text-secondary);margin-bottom:12px;">Ketuk kata untuk menyusun. Hijau = posisi tepat, merah = urutan salah.</p>
            <div class="answer-box" id="ansBox">
              ${picked.length ? picked.map((item, i) => {
                let cls = 'word-token';
                if (checked) cls += item.token === ex.answer[i] ? ' token-correct' : ' token-wrong';
                return `<span class="${cls}" data-rem="${i}">${escapeHTML(item.token)}</span>`;
              }).join('') : '<span style="color:var(--text-tertiary);font-size:13px;">Ketuk kata di bawah untuk menyusun kalimat...</span>'}
            </div>
            <div class="token-pool" id="poolBox">
              ${pool.map((tok, i) => `<span class="word-token ${picked.some((p) => p.idx === i) ? 'used' : ''}" data-add="${i}">${escapeHTML(tok)}</span>`).join('')}
            </div>
            <div style="display:grid;grid-template-columns:auto 1fr;gap:8px;">
              <button type="button" class="btn-secondary" id="resetArrangeBtn" style="padding:0 14px;">Reset</button>
              <button type="button" class="btn-primary" id="checkArrangeBtn">Periksa Susunan</button>
            </div>
          `);

          bindSheetNav();
          document.querySelectorAll('[data-add]').forEach((el) => {
            el.onclick = () => {
              const idx = Number(el.dataset.add);
              if (picked.some((p) => p.idx === idx)) return;
              checked = false;
              picked.push({ token: pool[idx], idx });
              drawArrange();
            };
          });
          document.querySelectorAll('[data-rem]').forEach((el) => {
            el.onclick = () => { checked = false; picked.splice(Number(el.dataset.rem), 1); drawArrange(); };
          });
          const resetBtn = document.getElementById('resetArrangeBtn');
          if (resetBtn) {
            resetBtn.onclick = () => { picked = []; checked = false; drawArrange(); };
          }
          document.getElementById('checkArrangeBtn').onclick = () => {
            if (!picked.length) {
              if (typeof notifyIsland === 'function') notifyIsland('Pilih kata terlebih dahulu');
              return;
            }
            checked = true;
            const isAllRight = picked.length === ex.answer.length && picked.every((p, i) => p.token === ex.answer[i]);
            if (isAllRight) {
              drawArrange();
              setTimeout(() => showAppreciation(ex.answer.join(' '), 15, () => { step++; renderExercise(); }), 380);
            } else {
              playTone('error');
              if (navigator.vibrate) navigator.vibrate(35);
              drawArrange();
            }
          };
        };
        drawArrange();
      } else {
        openSheet(`
          ${sheetNavHeader(`Soal ${step + 1} dari ${unit.exercises.length} · Pelafalan`, 'var(--ios-green)', `Min. ${minPass}%`)}
          <h3 style="font-size:17px;margin:6px 0 6px;">${escapeHTML(ex.prompt)}</h3>
          <div class="ios-card" style="background:var(--bg-grouped);font-size:18px;font-weight:800;margin-bottom:10px;">"${escapeHTML(ex.target)}"</div>
          <div class="waveform" id="unitWave"><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div></div>
          <div id="unitSpeakFeedback" style="margin-bottom:10px;"></div>
          <div style="display:grid;grid-template-columns:1fr 1.4fr 0.8fr;gap:8px;">
            <button type="button" class="btn-secondary" id="unitListenBtn">Dengar</button>
            <button type="button" class="btn-primary" id="unitRecBtn">Rekam Suara</button>
            <button type="button" class="btn-secondary" id="unitSimBtn">Simulasi</button>
          </div>
        `);

        bindSheetNav();

        const handleEval = (spoken, isSimulated = false) => {
          const res = evaluateSpeech(ex.target, spoken);
          const passed = res.accuracy >= minPass;
          const fbEl = document.getElementById('unitSpeakFeedback');
          if (fbEl) {
            fbEl.innerHTML = `
              <div style="margin-bottom:6px;font-size:13px;">
                Skor: <strong style="color:${passed ? 'var(--ios-green)' : 'var(--ios-red)'};">${res.accuracy}%</strong>
                ${isSimulated ? '<span style="margin-left:6px;font-size:11px;padding:2px 8px;border-radius:99px;background:rgba(148,163,184,0.2);color:var(--text-secondary);">Simulasi · 0 XP</span>' : ''}
              </div>
              <div>${res.wordAnalysis.map((w) => `<span class="word-chip-result ${w.ok ? 'word-ok' : 'word-miss'}">${escapeHTML(w.word)}</span>`).join('')}</div>
            `;
          }
          if (isSimulated) {
            if (typeof store.recordSpeechAttempt === 'function') {
              store.recordSpeechAttempt({ id: `${unit.id}:${step}`, target: ex.target, transcript: spoken, simulated: true });
            }
            setTimeout(() => showAppreciation(ex.target, 0, () => { step++; renderExercise(); }, true), 450);
            return;
          }
          if (passed) {
            const reward = store.incrementRing('speaking', 1, 15, `path-speak:${unit.id}:${step}`);
            const gained = reward && reward.awarded ? reward.xpAwarded : 0;
            setTimeout(() => showAppreciation(ex.target, gained, () => { step++; renderExercise(); }, false), 450);
          } else {
            playTone('error');
            if (navigator.vibrate) navigator.vibrate(35);
          }
        };

        document.getElementById('unitListenBtn').onclick = () => speakText(ex.target);
        document.getElementById('unitRecBtn').onclick = () => {
          const w = document.getElementById('unitWave');
          const fbEl = document.getElementById('unitSpeakFeedback');
          if (w) w.classList.add('active');
          if (fbEl) fbEl.innerHTML = '<div style="font-size:12.5px;color:var(--ios-blue);font-weight:700;">Mendengarkan... Ucapkan kalimat di atas sekarang.</div>';
          startRecognition({
            onResult: (txt) => handleEval(txt, false),
            onError: (err) => {
              if (w) w.classList.remove('active');
              if (fbEl) fbEl.innerHTML = `<div style="font-size:12.5px;color:#D97706;font-weight:600;">Mikrofon: ${escapeHTML(String(err))}. Gunakan tombol "Simulasi" atau "Lewati →" jika mikrofon diblokir.</div>`;
            },
            onEnd: () => { if (w) w.classList.remove('active'); }
          });
        };
        document.getElementById('unitSimBtn').onclick = () => handleEval(ex.target, true);
      }
    }
    renderExercise();
  }
  render();
}
