// Previous-Level Diagnostic Test View:
// Quick 10-question check of the level BELOW the user's target exam (B1->B2, A2->B1, B2->C1).
// Missed items are automatically added to a Reinforcement Set + scheduled in SRS daily planning.

import { api, escapeHtml, showToast } from '../api.js';
import { getUiLang, t } from '../i18n.js';

const LANG_CARDS = {
  en: { flag: '🇬🇧', name: 'English', prev: 'B1', target: 'Cambridge B2 First' },
  fr: { flag: '🇫🇷', name: 'Français', prev: 'A2', target: 'DELF B1' },
  es: { flag: '🇪🇸', name: 'Español', prev: 'B2', target: 'DELE C1' },
  nl: { flag: '🇳🇱', name: 'Nederlands', prev: 'B2', target: 'CNaVT C1 (EDUP)' },
};

function copy() {
  const ui = getUiLang();
  if (ui === 'fr') {
    return {
      title: '🧪 Test de Niveau Précédent',
      sub: 'Avant de commencer votre préparation, vérifiez en 2 minutes les bases du niveau précédent. Tout ce que vous ratez sera ajouté automatiquement à votre planning SRS !',
      pickLang: 'Choisissez la langue à évaluer :',
      startBtn: 'Commencer le test (10 questions) →',
      skipBtn: 'Passer et aller à l’accueil →',
      questionOf: 'Question',
      nextBtn: 'Question suivante →',
      finishBtn: 'Voir mon diagnostic & planning →',
      scoreTitle: 'Résultat du test de niveau',
      perfect: '🎉 Excellente base ! Vous êtes prêt(e) à attaquer le niveau cible directement.',
      addedPlan: (n) => `📌 ${n} point(s) à renforcer ont été ajoutés automatiquement à votre planning SRS et à votre liste de renforcement !`,
      studyPlanBtn: '⚡ Étudier mon Plan de Renforcement maintenant',
      otherLangBtn: '🧪 Tester une autre langue',
      goHomeBtn: '🏠 Aller à l’accueil',
      weakTopics: 'Points à renforcer ajoutés au planning :',
      xpEarned: '+120 XP gagnés !',
    };
  }
  if (ui === 'en') {
    return {
      title: '🧪 Previous-Level Diagnostic Test',
      sub: 'Before diving in, check your foundations from the previous CEFR level in 2 minutes. Any missed concepts are automatically added to your SRS study plan!',
      pickLang: 'Choose a language to test:',
      startBtn: 'Start quick test (10 questions) →',
      skipBtn: 'Skip to Dashboard →',
      questionOf: 'Question',
      nextBtn: 'Next question →',
      finishBtn: 'See my diagnostic & study plan →',
      scoreTitle: 'Diagnostic Result',
      perfect: '🎉 Rock-solid foundation! You are ready to jump straight into your target exam.',
      addedPlan: (n) => `📌 ${n} weak point(s) were automatically added to your SRS daily planning and Reinforcement Set!`,
      studyPlanBtn: '⚡ Study my Reinforcement Plan now',
      otherLangBtn: '🧪 Test another language',
      goHomeBtn: '🏠 Go to Dashboard',
      weakTopics: 'Topics added to your planning:',
      xpEarned: '+120 XP earned!',
    };
  }
  if (ui === 'nl') {
    return {
      title: '🧪 Diagnostische Niveautest',
      sub: 'Controleer in 2 minuten je basis van het vorige ERK-niveau. Alles wat je mist wordt automatisch toegevoegd aan je SRS-planning!',
      pickLang: 'Kies de taal die je wilt testen:',
      startBtn: 'Start snelle test (10 vragen) →',
      skipBtn: 'Overslaan en naar Start →',
      questionOf: 'Vraag',
      nextBtn: 'Volgende vraag →',
      finishBtn: 'Bekijk mijn resultaat & planning →',
      scoreTitle: 'Resultaat niveautest',
      perfect: '🎉 Sterke basis! Je bent klaar voor je doelniveau.',
      addedPlan: (n) => `📌 ${n} aandachtspunt(en) zijn automatisch toegevoegd aan je SRS-planning en oefenlijst!`,
      studyPlanBtn: '⚡ Oefen mijn herhalingsplan nu',
      otherLangBtn: '🧪 Test een andere taal',
      goHomeBtn: '🏠 Naar Start',
      weakTopics: 'Toegevoegd aan je planning:',
      xpEarned: '+120 XP verdiend!',
    };
  }
  return {
    title: '🧪 Test de Nivel Previo (Diagnóstico Rápido)',
    sub: 'Antes de empezar, haz este pequeño examen de 2 minutos del nivel anterior al que quieres preparar. ¡Todo lo que falles se añadirá automáticamente a tu planning de repaso SRS!',
    pickLang: 'Elige el idioma que quieres evaluar:',
    startBtn: 'Empezar test rápido (10 preguntas) →',
    skipBtn: 'Saltar por ahora e ir al Inicio →',
    questionOf: 'Pregunta',
    nextBtn: 'Siguiente pregunta →',
    finishBtn: 'Ver diagnóstico y crear mi planning →',
    scoreTitle: 'Resultado del Test de Nivel',
    perfect: '🎉 ¡Base impecable! Dominas el nivel previo y estás listo para atacar tu examen objetivo.',
    addedPlan: (n) => `📌 ¡Se han añadido ${n} tema(s) a tu planning diario SRS y a un set personalizado de Refuerzo!`,
    studyPlanBtn: '⚡ Estudiar mi Plan de Refuerzo ahora',
    otherLangBtn: '🧪 Evaluar otro idioma',
    goHomeBtn: '🏠 Ir al Inicio',
    weakTopics: 'Temas añadidos automáticamente a tu planning:',
    xpEarned: '¡+120 XP conseguidos!',
  };
}

export async function renderDiagnosticView(container, app, params = {}) {
  const c = copy();
  const learningLangs = (app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) =>
    x.slice(0, 2).toLowerCase()
  );

  let selectedLang = params.lang && learningLangs.includes(params.lang) ? params.lang : learningLangs[0] || 'en';
  let quiz = null;
  let qIdx = 0;
  let picked = null;
  let correctCount = 0;
  let missedQuestions = [];
  let submitResult = null;

  async function startQuiz(lang) {
    selectedLang = lang;
    container.innerHTML = `<div class="muted" style="padding:36px; text-align:center">${t('loading')}</div>`;
    quiz = await api.getDiagnostic(lang);
    qIdx = 0;
    picked = null;
    correctCount = 0;
    missedQuestions = [];
    submitResult = null;
    drawQuestion();
  }

  function drawSelector() {
    container.innerHTML = `
      <div class="card" style="max-width:760px; margin:16px auto; padding:28px">
        <div class="between row-wrap">
          <div>
            <h1 class="page-title">${c.title}</h1>
            <p class="page-subtitle mt-12">${c.sub}</p>
          </div>
        </div>

        <div class="mt-20">
          <div class="field-label">${c.pickLang}</div>
          <div class="grid-2 mt-12">
            ${learningLangs
              .filter((code) => LANG_CARDS[code])
              .map((code) => {
                const info = LANG_CARDS[code];
                const active = code === selectedLang;
                return `
                  <button class="card ${active ? 'selected' : ''}" data-diag-lang="${code}"
                    style="text-align:left; cursor:pointer; border-color:${active ? 'var(--accent)' : 'var(--border)'}; background:${active ? 'var(--accent-soft)' : 'var(--bg-card)'}">
                    <div class="between">
                      <span style="font-size:22px">${info.flag} <strong>${info.name}</strong></span>
                      <span class="badge badge-warning">Test ${info.prev} → ${info.target}</span>
                    </div>
                  </button>`;
              })
              .join('')}
          </div>
        </div>

        <div class="between row-wrap mt-20">
          <button class="btn btn-ghost" id="diagSkip">${c.skipBtn}</button>
          <button class="btn btn-primary btn-lg" id="diagStart">${c.startBtn}</button>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-diag-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLang = btn.dataset.diagLang;
        drawSelector();
      });
    });
    container.querySelector('#diagSkip').addEventListener('click', () => app.navigate('dashboard'));
    container.querySelector('#diagStart').addEventListener('click', () => startQuiz(selectedLang));
  }

  function drawQuestion() {
    const q = quiz.questions[qIdx];
    const total = quiz.questions.length;
    const pct = Math.round(((qIdx + (picked !== null ? 1 : 0)) / total) * 100);
    const info = LANG_CARDS[selectedLang] || LANG_CARDS.en;

    container.innerHTML = `
      <div class="card" style="max-width:760px; margin:12px auto; padding:28px">
        <div class="between row-wrap">
          <div class="row">
            <button class="btn btn-sm" id="diagBackSel">${t('btnBack')}</button>
            <span class="badge badge-accent">${info.flag} ${info.prev} → ${info.target}</span>
            <span class="badge">${escapeHtml(q.topic)}</span>
          </div>
          <span class="small muted">${c.questionOf} ${qIdx + 1} / ${total}</span>
        </div>

        <div class="progress-bar mt-12"><div class="progress-fill" style="width:${pct}%"></div></div>

        <h2 style="margin:24px 0 16px; font-size:22px; line-height:1.45">${escapeHtml(q.prompt)}</h2>

        <div class="choices-grid">
          ${q.options
            .map((opt, idx) => {
              let cls = '';
              if (picked !== null) {
                if (idx === q.answer_index) cls = 'correct';
                else if (idx === picked && idx !== q.answer_index) cls = 'wrong';
              }
              return `
                <button class="choice-btn ${cls}" data-diag-opt="${idx}" ${picked !== null ? 'disabled' : ''}>
                  <span class="choice-num">${idx + 1}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>`;
            })
            .join('')}
        </div>

        ${
          picked !== null
            ? `
          <div class="feedback-banner ${picked === q.answer_index ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${picked === q.answer_index ? t('correct') : t('wrong')}</strong>
                <div class="small muted mt-12">${escapeHtml(q.explanation)}</div>
              </div>
              <button class="btn btn-primary btn-sm" id="diagNext">
                ${qIdx + 1 < total ? c.nextBtn : c.finishBtn}
              </button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    container.querySelector('#diagBackSel')?.addEventListener('click', () => drawSelector());
    container.querySelectorAll('[data-diag-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        picked = Number(btn.dataset.diagOpt);
        if (picked === q.answer_index) {
          correctCount++;
        } else {
          missedQuestions.push(q);
        }
        drawQuestion();
      });
    });

    container.querySelector('#diagNext')?.addEventListener('click', async () => {
      if (qIdx + 1 < total) {
        qIdx++;
        picked = null;
        drawQuestion();
      } else {
        const btn = container.querySelector('#diagNext');
        if (btn) btn.disabled = true;
        try {
          submitResult = await api.submitDiagnostic({
            lang: selectedLang,
            missed_ids: missedQuestions.map((m) => m.id),
            correct_count: correctCount,
            total_count: total,
          });
          await app.refreshSidebar();
          showToast(c.xpEarned, 'ok');
          drawSummary();
        } catch (err) {
          if (btn) btn.disabled = false;
          showToast(err.message || 'Error guardando diagnóstico', 'err');
        }
      }
    });
  }

  function drawSummary() {
    const total = quiz.questions.length;
    const pct = Math.round((correctCount / total) * 100);
    const info = LANG_CARDS[selectedLang] || LANG_CARDS.en;

    container.innerHTML = `
      <div class="card" style="max-width:740px; margin:16px auto; padding:32px; text-align:center">
        <div style="font-size:48px">${pct >= 80 ? '🏆' : pct >= 50 ? '🎯' : '🚀'}</div>
        <h1 class="mt-12">${c.scoreTitle} — ${info.flag} ${info.prev} → ${info.target}</h1>
        <div class="row-wrap mt-12" style="justify-content:center">
          <span class="badge ${pct >= 70 ? 'badge-success' : 'badge-warning'}" style="font-size:15px; padding:6px 14px">${correctCount} / ${total} (${pct}%)</span>
          <span class="badge badge-accent" style="font-size:15px; padding:6px 14px">⭐ ${c.xpEarned}</span>
        </div>

        <p class="mt-12" style="font-size:16px">
          ${missedQuestions.length === 0 ? c.perfect : c.addedPlan(missedQuestions.length)}
        </p>

        ${
          missedQuestions.length > 0
            ? `
          <div class="card mt-12" style="text-align:left; background:var(--bg-elevated)">
            <div class="field-label">${c.weakTopics}</div>
            <div class="stack mt-12" style="gap:8px">
              ${missedQuestions
                .map(
                  (m) => `
                <div class="between small" style="padding:8px 10px; border-radius:8px; background:var(--bg-card)">
                  <div><strong>${escapeHtml(m.topic)}</strong> · <span class="muted">${escapeHtml(m.card.term)}</span></div>
                  <span class="badge badge-warning">SRS ✓</span>
                </div>`
                )
                .join('')}
            </div>
          </div>`
            : ''
        }

        <div class="row-wrap mt-20" style="justify-content:center">
          ${
            submitResult && submitResult.set_id
              ? `<button class="btn btn-primary btn-lg" id="diagStudyPlan">${c.studyPlanBtn}</button>`
              : ''
          }
          ${learningLangs.length > 1 ? `<button class="btn" id="diagOtherLang">${c.otherLangBtn}</button>` : ''}
          <button class="btn" id="diagHome">${c.goHomeBtn}</button>
        </div>
      </div>
    `;

    container.querySelector('#diagStudyPlan')?.addEventListener('click', () => {
      app.navigate('set', { id: submitResult.set_id });
    });
    container.querySelector('#diagOtherLang')?.addEventListener('click', () => drawSelector());
    container.querySelector('#diagHome')?.addEventListener('click', () => app.navigate('dashboard'));
  }

  drawSelector();
}
