// DELF B1 (France Éducation International) Spain Exam Prep Hub
// Tabs: 1) Guide & 8 Curated Sets, 2) Grammar Trainer (Subjonctif/Pronoms/Temps/Connecteurs), 3) Production Écrite (>=160 mots), 4) Production Orale (Parties 1-3), 5) Faux Amis & Phonétique

import { api, escapeHtml, showToast } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { speakText, stopAudio, VoiceRecorder } from '../audio.js';

function normFr(s) {
  return String(s || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();
}

export async function renderDelfHub(container, app) {
  let hub = await api.delfHub();
  await app.refreshSidebar();

  let activeTab = 'guide'; // guide | grammar | writing | oral | traps

  // Grammar trainer state
  let grMod = 'subjonctif'; // subjonctif | pronoms | temps | connecteurs
  let grIdx = 0;
  let grScore = 0;
  let grFeedback = null;

  // Writing state
  let selectedPromptId = hub.writing_prompts[0]?.id || 'delf_forum_1';
  let draftId = null;
  let draftTitle = '';
  let draftContent = '';

  // Oral state
  let orPart = 'partie3';
  let orIdx = 0;
  let timerLeft = 180;
  let timerRunning = false;
  let timerInterval = null;
  const recorder = new VoiceRecorder();
  let isRecording = false;
  let recordedUrl = null;

  function stopTimer() {
    timerRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  app.registerCleanup(() => {
    stopTimer();
    stopAudio();
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
  });

  function render() {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="row-wrap">
            <span class="badge badge-warning">🥐 DELF B1 Francés · España (France Éducation International)</span>
            <span class="badge badge-success">Objetivo con nota: 80+ / 100 (mín. 50/100 y ≥ 5/25 por prueba)</span>
          </div>
          <h1 class="page-title" style="margin-top:8px">Centro de Preparación DELF B1</h1>
          <p class="page-subtitle">8 sets oficiales (~164 tarjetas) con voz neuronal francesa, entrenador de Subjonctif/Pronoms/Temps, Production Écrite (≥ 160 palabras) y Production Orale.</p>
        </div>
      </div>

      <div class="pill-tabs" style="margin-bottom:20px">
        <button class="pill-tab ${activeTab === 'guide' ? 'active' : ''}" data-dtab="guide">🎯 Guía y 8 Sets DELF</button>
        <button class="pill-tab ${activeTab === 'grammar' ? 'active' : ''}" data-dtab="grammar">📝 Gramática Clave B1</button>
        <button class="pill-tab ${activeTab === 'writing' ? 'active' : ''}" data-dtab="writing">✍️ Production Écrite (≥160w)</button>
        <button class="pill-tab ${activeTab === 'oral' ? 'active' : ''}" data-dtab="oral">🗣️ Production Orale (P1–P3)</button>
        <button class="pill-tab ${activeTab === 'traps' ? 'active' : ''}" data-dtab="traps">🇪🇸 Faux Amis & Fonética</button>
      </div>

      <div id="delfTabContent"></div>
    `;

    container.querySelectorAll('[data-dtab]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        stopAudio();
        activeTab = b.dataset.dtab;
        render();
      });
    });

    const slot = container.querySelector('#delfTabContent');
    if (activeTab === 'guide') renderGuideTab(slot);
    else if (activeTab === 'grammar') renderGrammarTab(slot);
    else if (activeTab === 'writing') renderWritingTab(slot);
    else if (activeTab === 'oral') renderOralTab(slot);
    else if (activeTab === 'traps') renderTrapsTab(slot);
  }

  // ==================== TAB 1: GUIDE & 8 SETS ====================
  function renderGuideTab(slot) {
    const g = hub.guide;
    const sets = hub.pack?.sets || [];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>📊 Sistema de Puntuación Oficial DELF B1</h3>
          <p class="small muted mt-12">Diploma oficial del Ministerio de Educación francés válido <strong>de por vida</strong>. Cada una de las 4 pruebas puntúa sobre 25.</p>
          <div class="stack mt-12">
            ${g.scoring
              .map(
                (r) => `
              <div class="between" style="padding:8px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${escapeHtml(r.range)}</strong> · <span class="badge ${r.badge}">${escapeHtml(r.label)}</span></div>
                <div class="small muted">${escapeHtml(r.note)}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>🇪🇸 Claves para sacar 80+/100 en España</h3>
          <ul class="stack small" style="padding-left:18px; margin-top:12px">
            ${g.spain_tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <h2 class="mt-20">Las 4 Épreuves Oficiales y Estrategia</h2>
      <div class="grid-4 mt-12">
        ${g.epreuves
          .map(
            (e) => `
          <div class="card">
            <div class="between">
              <span class="badge badge-warning">${escapeHtml(e.points)}</span>
              <span class="small muted">⏱️ ${escapeHtml(e.time)}</span>
            </div>
            <h3 class="mt-12" style="font-size:16px">${escapeHtml(e.name)}</h3>
            <div class="small muted">${escapeHtml(e.parts)}</div>
            <p class="small mt-12" style="margin-bottom:0; line-height:1.45">${escapeHtml(e.strategy)}</p>
          </div>`
          )
          .join('')}
      </div>

      <div class="between row-wrap mt-20">
        <div>
          <h2>📚 Pack Oficial DELF B1 Francés (${sets.length} sets listos)</h2>
          <p class="small muted">Estudia cualquier set en Flashcards, SRS, Learn, Write, Spell (dictado con voz nativa francesa), Test, Match o Gravity.</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" id="delfStudyAll">⚡ Estudiar TODOS combinados en Learn</button>
          <button class="btn btn-sm" id="delfSync">🔄 Restaurar sets faltantes</button>
        </div>
      </div>

      <div class="grid-3 mt-12">
        ${sets
          .map(
            (s) => `
          <div class="set-card" data-delf-set="${s.id}">
            <div class="between">
              <span class="badge">🇫🇷 DELF B1</span>
              <span class="badge ${s.memory_score >= 70 ? 'badge-success' : 'badge-warning'}">Memoria ${s.memory_score}%</span>
            </div>
            <div class="set-card-title">${escapeHtml(s.title)}</div>
            <div class="set-card-desc">${escapeHtml(s.description)}</div>
            <div class="between small muted" style="margin-top:auto">
              <span>${s.card_count} tarjetas</span>
              <span>${s.due_count} pendientes</span>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    slot.querySelectorAll('[data-delf-set]').forEach((el) => {
      el.addEventListener('click', () => app.navigate('set', { id: Number(el.dataset.delfSet) }));
    });
    slot.querySelector('#delfStudyAll')?.addEventListener('click', async () => {
      if (!sets.length) return;
      const combined = await api.combineSets(sets.map((s) => s.id));
      app.navigate('study', { mode: 'learn', combinedSet: combined });
    });
    slot.querySelector('#delfSync')?.addEventListener('click', async () => {
      const res = await api.delfInstallPack();
      hub = await api.delfHub();
      await app.refreshSidebar();
      showToast(`Pack DELF B1 sincronizado (${res.total_sets} sets)`, 'ok');
      render();
    });
  }

  // ==================== TAB 2: GRAMMAR & USAGE TRAINER ====================
  function renderGrammarTab(slot) {
    const list = hub.exercises[grMod] || [];
    const ex = list[grIdx];
    const meta = {
      subjonctif: { title: 'Le Subjonctif Présent', desc: 'Conjuga el verbo en MAYÚSCULAS en subjonctif présent (¡usa la barra de acentos si hace falta!).' },
      pronoms: { title: 'Pronoms (y, en, qui, que, dont, où, lui, leur)', desc: 'Elige el pronombre exacto para evitar repeticiones como exige el nivel B1.' },
      temps: { title: 'Temps du Passé, Futur & Conditionnel', desc: 'Domina la alternancia Passé Composé / Imparfait / Plus-que-parfait y Conditionnel.' },
      connecteurs: { title: 'Connecteurs Logiques & Faux Amis', desc: 'Elige el conector exacto o evita el falso amigo clásico de hispanohablantes.' },
    };

    if (!ex) {
      const pct = list.length ? Math.round((grScore / list.length) * 100) : 0;
      slot.innerHTML = `
        <div class="card" style="max-width:600px; margin:20px auto; text-align:center; padding:34px">
          <div style="font-size:48px">${pct >= 80 ? '🏆' : '🥐'}</div>
          <h2 class="mt-12">¡${meta[grMod].title} completado!</h2>
          <p class="mt-12" style="font-size:22px; font-weight:800">${grScore} / ${list.length} aciertos (${pct}%)</p>
          <button class="btn btn-primary mt-20" id="dgrRetry">🔄 Repetir módulo</button>
        </div>
      `;
      slot.querySelector('#dgrRetry').addEventListener('click', () => {
        grIdx = 0; grScore = 0; grFeedback = null;
        render();
      });
      return;
    }

    const isWritten = Boolean(ex.root);
    const fullSentence = ex.sentence.replace('___', isWritten ? ex.answers[0] : ex.answer);

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${grMod === 'subjonctif' ? 'active' : ''}" data-grmod="subjonctif">Subjonctif</button>
          <button class="pill-tab ${grMod === 'pronoms' ? 'active' : ''}" data-grmod="pronoms">Pronoms (y/en/dont)</button>
          <button class="pill-tab ${grMod === 'temps' ? 'active' : ''}" data-grmod="temps">Temps & Conditionnel</button>
          <button class="pill-tab ${grMod === 'connecteurs' ? 'active' : ''}" data-grmod="connecteurs">Connecteurs & Faux Amis</button>
        </div>
        <span class="badge badge-success">Aciertos: ${grScore}/${grIdx + (grFeedback ? 1 : 0)} · Pregunta ${grIdx + 1}/${list.length}</span>
      </div>

      <div class="card" style="max-width:800px; margin:0 auto; padding:28px">
        <h3>${meta[grMod].title}</h3>
        <p class="small muted mt-12">${meta[grMod].desc}</p>
        ${isWritten ? `<div class="mt-12"><span class="badge badge-warning" style="font-size:15px; padding:5px 14px">VERBE: ${escapeHtml(ex.root)}</span></div>` : ''}
        <div style="font-size:22px; font-weight:700; margin:18px 0; line-height:1.45">${escapeHtml(ex.sentence)}</div>

        ${
          isWritten
            ? `
          <form id="dgrForm">
            <div class="row">
              <input class="input" id="dgrInput" autocomplete="off" autofocus placeholder="Escribe la forma en subjonctif..." ${grFeedback ? 'disabled' : ''} />
              <button class="btn btn-primary" type="submit">${grFeedback ? 'Siguiente' : 'Comprobar'}</button>
            </div>
            <div id="dgrAcc"></div>
          </form>`
            : `
          <div class="choices-grid">
            ${ex.options
              .map((opt, i) => {
                let cls = '';
                if (grFeedback) {
                  if (opt === ex.answer) cls = 'correct';
                  else if (opt === grFeedback.user && !grFeedback.ok) cls = 'wrong';
                }
                return `<button class="choice-btn ${cls}" data-dopt="${i}" ${grFeedback ? 'disabled' : ''}>
                          <span class="choice-num">${['A', 'B', 'C', 'D'][i]}</span>
                          <span>${escapeHtml(opt)}</span>
                        </button>`;
              })
              .join('')}
          </div>`
        }

        ${
          grFeedback
            ? `
          <div class="feedback-banner ${grFeedback.ok ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${grFeedback.ok ? '✅ Très bien !' : `❌ Respuesta correcta: ${escapeHtml(grFeedback.official)}`}</strong>
                <div class="small mt-12 row">
                  <span style="font-style:italic">"${escapeHtml(fullSentence)}"</span>
                  <button type="button" class="icon-btn-xs" id="dgrSpeakFull" title="Escuchar frase en francés">🔊</button>
                </div>
                <div class="small muted mt-12">💡 ${escapeHtml(ex.explanation)}</div>
              </div>
              <button class="btn btn-primary btn-sm" id="dgrNext">Siguiente →</button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    slot.querySelectorAll('[data-grmod]').forEach((b) => {
      b.addEventListener('click', () => {
        grMod = b.dataset.grmod;
        grIdx = 0; grScore = 0; grFeedback = null;
        render();
      });
    });

    const goNext = async () => {
      grIdx++;
      grFeedback = null;
      if (grIdx >= list.length) {
        await api.recordSession({
          set_id: null,
          mode: `delf_${grMod}`,
          cards_reviewed: list.length,
          correct_count: grScore,
          score: Math.round((grScore / list.length) * 100),
          duration_sec: list.length * 12,
        });
        app.refreshSidebar();
      }
      render();
    };

    slot.querySelector('#dgrNext')?.addEventListener('click', goNext);
    slot.querySelector('#dgrSpeakFull')?.addEventListener('click', () => {
      speakText(fullSentence, 'fr-FR', { settings: app.settings });
    });

    if (isWritten) {
      const inp = slot.querySelector('#dgrInput');
      slot.querySelector('#dgrAcc').appendChild(createAccentBar('fr-FR', inp));
      if (!grFeedback) setTimeout(() => inp.focus(), 10);
      slot.querySelector('#dgrForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (grFeedback) return goNext();
        const val = inp.value.trim();
        if (!val) return;
        const ok = ex.answers.some((a) => normFr(a) === normFr(val));
        if (ok) grScore++;
        grFeedback = { ok, user: val, official: ex.answers[0] };
        speakText(fullSentence, 'fr-FR', { settings: app.settings });
        render();
      });
    } else {
      slot.querySelectorAll('[data-dopt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = ex.options[Number(btn.dataset.dopt)];
          const ok = chosen === ex.answer;
          if (ok) grScore++;
          grFeedback = { ok, user: chosen, official: ex.answer };
          speakText(fullSentence, 'fr-FR', { settings: app.settings });
          render();
        });
      });
    }
  }

  // ==================== TAB 3: PRODUCTION ÉCRITE (≥ 160 MOTS) ====================
  function renderWritingTab(slot) {
    const prompt = hub.writing_prompts.find((p) => p.id === selectedPromptId) || hub.writing_prompts[0];
    const words = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
    const wordBadgeCls = words >= 160 ? 'badge-success' : words >= 120 ? 'badge-warning' : 'badge-danger';

    slot.innerHTML = `
      <div class="grid-2" style="grid-template-columns: 1.35fr 0.85fr; align-items:start">
        <div class="card stack">
          <div class="between row-wrap">
            <select class="select" id="dwPromptSel" style="max-width:340px">
              ${hub.writing_prompts
                .map((p) => `<option value="${p.id}" ${p.id === prompt.id ? 'selected' : ''}>${escapeHtml(p.type)} — ${escapeHtml(p.title)}</option>`)
                .join('')}
            </select>
            <span class="badge ${wordBadgeCls}" id="dwWordBadge" style="font-size:14px; padding:6px 12px">${words} / mín. 160 palabras</span>
          </div>

          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:14px; line-height:1.5">
            <div class="small muted" style="margin-bottom:6px"><strong>Registro:</strong> ${escapeHtml(prompt.register)}</div>
            ${escapeHtml(prompt.prompt)}
          </div>

          <input class="input" id="dwTitle" placeholder="Título o asunto (opcional según el formato)..." value="${escapeHtml(draftTitle)}" />
          <textarea class="textarea" id="dwArea" style="min-height:260px; line-height:1.6" placeholder="Rédigez votre texte d'au moins 160 mots ici...">${escapeHtml(draftContent)}</textarea>
          <div id="dwAccBar"></div>

          <div class="between row-wrap">
            <span class="small muted">Zona óptima DELF B1: <strong>175–210 palabras</strong> (nunca menos de 160)</span>
            <div class="row">
              <button class="btn btn-sm" id="dwClear">📄 Limpiar</button>
              <button class="btn btn-primary" id="dwSave">💾 Guardar borrador</button>
            </div>
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h4>✅ Checklist Nota 20+/25 (DELF B1)</h4>
            <div class="stack small mt-12">
              ${prompt.checklist.map((c) => `<label class="row"><input type="checkbox" /> <span>${escapeHtml(c)}</span></label>`).join('')}
            </div>
          </div>

          <div class="card">
            <h4>✨ Banco de Frases DELF B1 (clic para insertar)</h4>
            <div class="stack mt-12">
              ${Object.entries(hub.writing_phrases)
                .map(
                  ([cat, phrases]) => `
                <div>
                  <div class="field-label">${escapeHtml(cat)}</div>
                  <div class="row-wrap" style="gap:6px">
                    ${phrases
                      .map((ph) => `<button type="button" class="btn btn-sm" style="font-size:12px; padding:4px 8px" data-dins="${escapeHtml(ph)}">+ ${escapeHtml(ph.trim())}</button>`)
                      .join('')}
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h4>📂 Tus borradores DELF guardados (${hub.drafts.length})</h4>
            <div class="stack mt-12">
              ${
                hub.drafts.length
                  ? hub.drafts
                      .map(
                        (d) => `
                    <div class="between" style="padding:8px; border-radius:8px; background:var(--bg-input)">
                      <div style="cursor:pointer" data-dload="${d.id}">
                        <div style="font-weight:700; font-size:13px">${escapeHtml(d.title)}</div>
                        <div class="small muted">${escapeHtml(d.task_type)} · ${d.word_count} mots</div>
                      </div>
                      <button class="icon-btn-xs" data-ddel="${d.id}" title="Borrar">✕</button>
                    </div>`
                      )
                      .join('')
                  : `<div class="small muted">Aún no has guardado ningún borrador en francés.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelector('#dwPromptSel').addEventListener('change', (e) => {
      selectedPromptId = e.target.value;
      render();
    });
    slot.querySelector('#dwTitle').addEventListener('input', (e) => (draftTitle = e.target.value));
    const area = slot.querySelector('#dwArea');
    slot.querySelector('#dwAccBar').appendChild(createAccentBar('fr-FR', area));

    area.addEventListener('input', () => {
      draftContent = area.value;
      const wc = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
      const badge = slot.querySelector('#dwWordBadge');
      if (badge) {
        badge.textContent = `${wc} / mín. 160 palabras`;
        badge.className = `badge ${wc >= 160 ? 'badge-success' : wc >= 120 ? 'badge-warning' : 'badge-danger'}`;
      }
    });

    slot.querySelectorAll('[data-dins]').forEach((b) => {
      b.addEventListener('click', () => {
        const phrase = b.dataset.dins;
        const start = area.selectionStart ?? area.value.length;
        const end = area.selectionEnd ?? area.value.length;
        area.value = area.value.slice(0, start) + phrase + area.value.slice(end);
        draftContent = area.value;
        area.focus();
        area.dispatchEvent(new Event('input'));
      });
    });

    slot.querySelector('#dwClear').addEventListener('click', () => {
      draftId = null; draftTitle = ''; draftContent = '';
      render();
    });
    slot.querySelector('#dwSave').addEventListener('click', async () => {
      if (!draftContent.trim()) return showToast('Escribe algo antes de guardar', 'err');
      const saved = await api.b2SaveDraft({
        id: draftId,
        prompt_id: prompt.id,
        task_type: prompt.type,
        title: draftTitle.trim() || `${prompt.type} — ${prompt.title}`,
        content: draftContent,
      });
      draftId = saved.id;
      hub = await api.delfHub();
      showToast(`Borrador DELF guardado (${saved.word_count} mots)`, 'ok');
      render();
    });
    slot.querySelectorAll('[data-dload]').forEach((el) => {
      el.addEventListener('click', () => {
        const d = hub.drafts.find((x) => x.id === Number(el.dataset.dload));
        if (!d) return;
        draftId = d.id; selectedPromptId = d.prompt_id || selectedPromptId; draftTitle = d.title; draftContent = d.content;
        render();
      });
    });
    slot.querySelectorAll('[data-ddel]').forEach((el) => {
      el.addEventListener('click', async () => {
        await api.b2DeleteDraft(Number(el.dataset.ddel));
        if (draftId === Number(el.dataset.ddel)) draftId = null;
        hub = await api.delfHub();
        showToast('Borrador eliminado', 'ok');
        render();
      });
    });
  }

  // ==================== TAB 4: PRODUCTION ORALE (PARTIES 1, 2, 3) ====================
  function renderOralTab(slot) {
    const prompts = hub.oral_prompts[orPart] || [];
    const cur = prompts[orIdx % prompts.length];
    const fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${orPart === 'partie1' ? 'active' : ''}" data-op="partie1">Partie 1 (Entretien 2–3m)</button>
          <button class="pill-tab ${orPart === 'partie2' ? 'active' : ''}" data-op="partie2">Partie 2 (Jeu de rôle 3–4m)</button>
          <button class="pill-tab ${orPart === 'partie3' ? 'active' : ''}" data-op="partie3">Partie 3 (Point de vue 10m+3m)</button>
        </div>
        <button class="btn btn-sm" id="doNext">🔀 Otro tema (${(orIdx % prompts.length) + 1}/${prompts.length})</button>
      </div>

      <div class="grid-2">
        <div class="card stack">
          <div class="between">
            <h3>${escapeHtml(cur.title)}</h3>
            <button class="btn btn-sm btn-primary" id="doSpeak">🔊 Escuchar al Examinador (FR)</button>
          </div>
          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:15px; line-height:1.6">
            ${escapeHtml(cur.prompt)}
          </div>

          <div class="card between row-wrap" style="background:var(--bg-elevated)">
            <div>
              <div class="small muted">Cronómetro Oficial DELF</div>
              <div id="doClock" style="font-size:34px; font-weight:800; color:${timerLeft <= 15 ? 'var(--danger)' : 'var(--success)'}">${fmtSec(timerLeft)}</div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" id="doTimerToggle">${timerRunning ? '⏸️ Pausar' : '▶️ Iniciar'}</button>
              <button class="btn btn-sm" id="doTimerReset">↺ Reiniciar</button>
              ${cur.prep_seconds ? `<button class="btn btn-sm" id="doTimerPrep">⏱️ 10:00 Prép</button>` : ''}
            </div>
          </div>

          <div class="row-wrap">
            <button class="btn ${isRecording ? 'btn-danger' : 'btn-success'}" id="doRec">
              ${isRecording ? '⏹️ Detener grabación' : '🎙️ Grabar mi oral para escucharme'}
            </button>
            ${recordedUrl ? `<audio controls src="${recordedUrl}" style="height:36px"></audio>` : ''}
          </div>
        </div>

        <div class="card stack">
          <h3>✨ Plan y Frases de 20+/25</h3>
          <div class="stack small">
            <div><strong>Partie 2 (Jeu de rôle / Negociar):</strong><br/>"Je suis désolé de vous déranger, mais..." · "Je comprends votre point de vue, mais..." · "Serait-il possible de... ?" · "Est-ce qu'on pourrait trouver un compromis ?"</div>
            <div><strong>Partie 3 (Monologue suivi — 4 pasos):</strong><br/>1. <em>Intro:</em> "Le document traite de... La question posée est de savoir si..."<br/>2. <em>Arguments:</em> "D'une part... D'autre part... Pour illustrer mon propos..."<br/>3. <em>Nuance:</em> "Cependant, il faut reconnaître que..."<br/>4. <em>Conclusion:</em> "Pour conclure, je pense que... Avez-vous des questions ?"</div>
          </div>
          <div class="feedback-banner ok small">
            <strong>Autoevaluación fonética para hispanohablantes:</strong>
            <ul style="margin:6px 0 0; padding-left:18px">
              <li>¿Distinguiste la <strong>u</strong> francesa (<em>tu, sur, lune</em>) de la <strong>ou</strong> (<em>tout, sous</em>)?</li>
              <li>¿Evitaste pronunciar consonantes finales mudas (<em>les gens, ils parlent, petit</em>)?</li>
              <li>¿Metiste al menos 1 <em>subjonctif</em> y 1 pronombre (<em>y / en / dont</em>)?</li>
            </ul>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-op]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        orPart = b.dataset.op;
        orIdx = 0;
        timerLeft = hub.oral_prompts[orPart][0].seconds;
        render();
      });
    });
    slot.querySelector('#doNext').addEventListener('click', () => {
      stopTimer();
      orIdx++;
      timerLeft = prompts[orIdx % prompts.length].seconds;
      render();
    });
    slot.querySelector('#doSpeak').addEventListener('click', () => {
      speakText(cur.prompt, 'fr-FR', { settings: app.settings });
    });
    slot.querySelector('#doTimerToggle').addEventListener('click', () => {
      if (timerRunning) {
        stopTimer();
        render();
      } else {
        if (timerLeft <= 0) timerLeft = cur.seconds;
        timerRunning = true;
        render();
        timerInterval = setInterval(() => {
          timerLeft--;
          const clk = slot.querySelector('#doClock');
          if (clk) {
            clk.textContent = fmtSec(Math.max(0, timerLeft));
            clk.style.color = timerLeft <= 15 ? 'var(--danger)' : 'var(--success)';
          }
          if (timerLeft <= 0) {
            stopTimer();
            showToast('⏰ Temps écoulé ! Bravo !', 'ok');
            render();
          }
        }, 1000);
      }
    });
    slot.querySelector('#doTimerReset').addEventListener('click', () => {
      stopTimer();
      timerLeft = cur.seconds;
      render();
    });
    slot.querySelector('#doTimerPrep')?.addEventListener('click', () => {
      stopTimer();
      timerLeft = 600;
      render();
    });
    slot.querySelector('#doRec').addEventListener('click', async () => {
      if (isRecording) {
        const blob = await recorder.stop();
        isRecording = false;
        if (blob) {
          if (recordedUrl) URL.revokeObjectURL(recordedUrl);
          recordedUrl = URL.createObjectURL(blob);
          showToast('Grabación lista para escuchar', 'ok');
        }
        render();
      } else {
        try {
          await recorder.start();
          isRecording = true;
          showToast('Grabando micrófono...');
          render();
        } catch (err) {
          showToast('Error micrófono: ' + err.message, 'err');
        }
      }
    });
  }

  // ==================== TAB 5: FAUX AMIS & PHONÉTIQUE ====================
  function renderTrapsTab(slot) {
    const fauxAmis = [
      ['entendre', 'oír / escuchar (≠ entender → comprendre)'],
      ['salir', 'ensuciar (≠ salir → sortir)'],
      ['embrasser', 'besar (≠ abrazar → serrer dans ses bras)'],
      ['demander', 'pedir / preguntar (≠ demandar)'],
      ['la location', 'el alquiler (≠ ubicación → emplacement)'],
      ['subir', 'sufrir / padecer (≠ subir → monter)'],
      ['rester', 'quedarse (≠ restar → soustraire)'],
      ['la journée', 'el transcurso del día (≠ jour = unidad de 24h)'],
    ];
    const prepTraps = [
      ['en France / en Espagne', 'Países femeninos o que empiezan por vocal → EN'],
      ['au Japon / au Portugal', 'Países masculinos → AU (plural: aux États-Unis)'],
      ['penser à quelqu’un', 'Pensar EN alguien → en francés es con À'],
      ['jouer au tennis / de la guitare', 'Deporte = jouer AU/À LA · Instrumento = jouer DU/DE LA'],
      ['être en train de + inf', 'Para "estar + gerundio" (nunca calcar el gerundio español)'],
      ['Il pleut / C’est important', 'Sujeto SIEMPRE obligatorio en francés'],
    ];
    const pronTraps = [
      ['tu / lune / sur', 'Vocal [y]: labios de "u", lengua de "i" (≠ tout / sous)'],
      ['bon / vin / vent', 'Vocales nasales: el aire sale por la nariz, NO pronuncies la "n" final'],
      ['petit / les gens / ils parlent', 'Consonantes finales mudas y terminación verbal -ent silenciosa'],
      ['les amis / vous avez', 'Liaison obligatoria: suena /z/ al enlazar con vocal'],
    ];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>⚠️ Top Faux Amis Francés (Haz clic en 🔊)</h3>
          <div class="stack mt-12">
            ${fauxAmis
              .map(
                ([fr, es]) => `
              <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${fr}</strong> — <span class="small muted">${es}</span></div>
                <button class="icon-btn-xs" data-sayfr="${fr}" title="Escuchar en francés">🔊</button>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h3>🧱 Preposiciones y Calcos Clásicos</h3>
            <div class="stack mt-12">
              ${prepTraps
                .map(
                  ([ok, note]) => `
                <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                  <div><strong style="color:var(--success)">✅ ${ok}</strong><div class="small muted">${note}</div></div>
                  <button class="icon-btn-xs" data-sayfr="${ok.split('/')[0].trim()}" title="Escuchar">🔊</button>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h3>🗣️ Fonética Crítica para el Oral DELF B1</h3>
            <div class="stack mt-12">
              ${pronTraps
                .map(
                  ([w, note]) => `
                <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                  <div><strong>${w}</strong><div class="small muted">${note}</div></div>
                  <button class="icon-btn-xs" data-sayfr="${w.replace(/\//g, ',')}" title="Escuchar">🔊</button>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-sayfr]').forEach((b) => {
      b.addEventListener('click', () => speakText(b.dataset.sayfr, 'fr-FR', { settings: app.settings }));
    });
  }

  render();
}
