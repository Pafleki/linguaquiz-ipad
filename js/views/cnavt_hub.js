// CNaVT C1 (Educatief Professioneel — EDUP) Dutch Exam Prep Hub
// Tabs: 1) Guide & 8 Curated Sets, 2) Grammar & Academic Trainer, 3) Deel A & B Writing Studio (with Dutch Lecture Audio!), 4) Deel C Presentatie & Discussie Simulator

import { api, escapeHtml, showToast } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { speakText, stopAudio, VoiceRecorder } from '../audio.js';

export async function renderCnavtHub(container, app) {
  let hub = await api.cnavtHub();
  await app.refreshSidebar();

  let activeTab = 'guide';

  // Trainer state
  let exMod = 'er';
  let exIdx = 0;
  let exScore = 0;
  let exFeedback = null;

  // Writing state
  let selectedPromptId = hub.writing_prompts[0]?.id || 'cnavt_deela_1';
  let draftId = null;
  let draftTitle = '';
  let draftContent = '';

  // Oral state
  let orPart = 'presentatie';
  let orIdx = 0;
  let timerLeft = 300;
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
            <span class="badge badge-accent">🌷 CNaVT C1 · Educatief Professioneel (EDUP)</span>
            <span class="badge badge-success">Nederlands (NL & Vlaams BE) · Nivel C1 Académico/Profesional</span>
          </div>
          <h1 class="page-title" style="margin-top:8px">Centro de Preparación CNaVT C1 (Holandés)</h1>
          <p class="page-subtitle">8 sets oficiales (~160 tarjetas) con voz neuronal neerlandesa/flamenca, entrenador de ER/Inversie/Passief, Deel A & B Writing Studio (con lezing en audio) y Deel C Presentatie.</p>
        </div>
      </div>

      <div class="pill-tabs" style="margin-bottom:20px">
        <button class="pill-tab ${activeTab === 'guide' ? 'active' : ''}" data-cntab="guide">🎯 Guía y 8 Sets CNaVT</button>
        <button class="pill-tab ${activeTab === 'grammar' ? 'active' : ''}" data-cntab="grammar">📝 Gramática & Léxico C1</button>
        <button class="pill-tab ${activeTab === 'writing' ? 'active' : ''}" data-cntab="writing">✍️ Deel A & B Writing</button>
        <button class="pill-tab ${activeTab === 'oral' ? 'active' : ''}" data-cntab="oral">🗣️ Deel C Presentatie & Discussie</button>
      </div>

      <div id="cnavtTabContent"></div>
    `;

    container.querySelectorAll('[data-cntab]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        stopAudio();
        activeTab = b.dataset.cntab;
        render();
      });
    });

    const slot = container.querySelector('#cnavtTabContent');
    if (activeTab === 'guide') renderGuideTab(slot);
    else if (activeTab === 'grammar') renderGrammarTab(slot);
    else if (activeTab === 'writing') renderWritingTab(slot);
    else if (activeTab === 'oral') renderOralTab(slot);
  }

  function renderGuideTab(slot) {
    const g = hub.guide;
    const sets = hub.pack?.sets || [];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>📊 Resumen Oficial CNaVT C1 (EDUP)</h3>
          <div class="stack mt-12">
            ${g.overview
              .map(
                (o) => `
              <div class="between" style="padding:8px 10px; border-radius:8px; background:var(--bg-input)">
                <strong>${escapeHtml(o.label)}</strong>
                <span class="badge ${o.badge}">${escapeHtml(o.value)}</span>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>💡 Claves para aprobar el EDUP C1 con nota</h3>
          <ul class="stack small" style="padding-left:18px; margin-top:12px">
            ${g.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <h2 class="mt-20">Las 3 Partes Integradas (Deel A, B y C)</h2>
      <div class="grid-3 mt-12">
        ${g.parts
          .map(
            (p) => `
          <div class="card">
            <div class="between">
              <span class="badge badge-accent">${escapeHtml(p.time)}</span>
            </div>
            <h3 class="mt-12" style="font-size:16px">${escapeHtml(p.name)}</h3>
            <div class="small muted">${escapeHtml(p.focus)}</div>
            <p class="small mt-12" style="margin-bottom:0; line-height:1.45">${escapeHtml(p.strategy)}</p>
          </div>`
          )
          .join('')}
      </div>

      <div class="between row-wrap mt-20">
        <div>
          <h2>📚 Pack Oficial CNaVT C1 Holandés (${sets.length} sets listos)</h2>
          <p class="small muted">Haz clic en cualquier set para estudiarlo en los 10 modos de LinguaQuiz con voz neuronal en neerlandés.</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" id="cnStudyAll">⚡ Estudiar TODOS combinados en Learn</button>
          <button class="btn btn-sm" id="cnSync">🔄 Restaurar sets</button>
        </div>
      </div>

      <div class="grid-3 mt-12">
        ${sets
          .map(
            (s) => `
          <div class="set-card" data-cn-set="${s.id}">
            <div class="between">
              <span class="badge">🇳🇱 CNaVT C1</span>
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

    slot.querySelectorAll('[data-cn-set]').forEach((el) => {
      el.addEventListener('click', () => app.navigate('set', { id: Number(el.dataset.cnSet) }));
    });
    slot.querySelector('#cnStudyAll')?.addEventListener('click', async () => {
      if (!sets.length) return;
      const combined = await api.combineSets(sets.map((s) => s.id));
      app.navigate('study', { mode: 'learn', combinedSet: combined });
    });
    slot.querySelector('#cnSync')?.addEventListener('click', async () => {
      const res = await api.cnavtInstallPack();
      hub = await api.cnavtHub();
      await app.refreshSidebar();
      showToast(`Pack CNaVT C1 (${res.total_sets} sets)`, 'ok');
      render();
    });
  }

  function renderGrammarTab(slot) {
    const list = hub.exercises[exMod] || [];
    const ex = list[exIdx];
    const meta = {
      er: { title: 'ER & Pronominale Bijwoorden', desc: 'Elige la forma exacta (waarin, waarop, hetgeen, ervan, erop...).' },
      connectives: { title: 'Academische Verbindingswoorden', desc: 'Domina los conectores cultos de cohesión C1 (desondanks, dientengevolge, mits, teneinde).' },
      syntax: { title: 'Passief, Inversie & Scheidbare Werkwoorden', desc: 'Elige la estructura sintáctica exacta de nivel C1.' },
      vocab: { title: 'Academische Woordenschat C1', desc: 'Sustituye vocabulario cotidiano por precisión académica EDUP.' },
    };

    if (!ex) {
      const pct = list.length ? Math.round((exScore / list.length) * 100) : 0;
      slot.innerHTML = `
        <div class="card" style="max-width:600px; margin:20px auto; text-align:center; padding:34px">
          <div style="font-size:48px">${pct >= 80 ? '🏆' : '🌷'}</div>
          <h2 class="mt-12">¡${meta[exMod].title} completado!</h2>
          <p class="mt-12" style="font-size:22px; font-weight:800">${exScore} / ${list.length} (${pct}%)</p>
          <button class="btn btn-primary mt-20" id="cnRetry">🔄 Repetir módulo</button>
        </div>
      `;
      slot.querySelector('#cnRetry').addEventListener('click', () => { exIdx = 0; exScore = 0; exFeedback = null; render(); });
      return;
    }

    const fullSentence = ex.sentence.replace('___', ex.answer);

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${exMod === 'er' ? 'active' : ''}" data-cnmod="er">ER & Verwijswoorden</button>
          <button class="pill-tab ${exMod === 'connectives' ? 'active' : ''}" data-cnmod="connectives">Verbindingswoorden</button>
          <button class="pill-tab ${exMod === 'syntax' ? 'active' : ''}" data-cnmod="syntax">Passief & Inversie</button>
          <button class="pill-tab ${exMod === 'vocab' ? 'active' : ''}" data-cnmod="vocab">Academisch Léxico</button>
        </div>
        <span class="badge badge-success">Aciertos: ${exScore}/${exIdx + (exFeedback ? 1 : 0)} · ${exIdx + 1}/${list.length}</span>
      </div>

      <div class="card" style="max-width:800px; margin:0 auto; padding:28px">
        <h3>${meta[exMod].title}</h3>
        <p class="small muted mt-12">${meta[exMod].desc}</p>
        <div style="font-size:22px; font-weight:700; margin:18px 0; line-height:1.45">${escapeHtml(ex.sentence)}</div>

        <div class="choices-grid">
          ${ex.options
            .map((opt, i) => {
              let cls = '';
              if (exFeedback) {
                if (opt === ex.answer) cls = 'correct';
                else if (opt === exFeedback.user && !exFeedback.ok) cls = 'wrong';
              }
              return `<button class="choice-btn ${cls}" data-cnopt="${i}" ${exFeedback ? 'disabled' : ''}>
                        <span class="choice-num">${['A', 'B', 'C', 'D'][i]}</span>
                        <span>${escapeHtml(opt)}</span>
                      </button>`;
            })
            .join('')}
        </div>

        ${
          exFeedback
            ? `
          <div class="feedback-banner ${exFeedback.ok ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${exFeedback.ok ? '✅ Uitstekend! (Nivel C1)' : `❌ Respuesta correcta: ${escapeHtml(exFeedback.official)}`}</strong>
                <div class="small mt-12 row">
                  <span style="font-style:italic">"${escapeHtml(fullSentence)}"</span>
                  <button type="button" class="icon-btn-xs" id="cnSpeakFull" title="Escuchar en neerlandés">🔊</button>
                </div>
                <div class="small muted mt-12">💡 ${escapeHtml(ex.explanation)}</div>
              </div>
              <button class="btn btn-primary btn-sm" id="cnNext">Siguiente →</button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    slot.querySelectorAll('[data-cnmod]').forEach((b) => {
      b.addEventListener('click', () => { exMod = b.dataset.cnmod; exIdx = 0; exScore = 0; exFeedback = null; render(); });
    });
    slot.querySelector('#cnSpeakFull')?.addEventListener('click', () => speakText(fullSentence, 'nl-NL', { settings: app.settings }));
    slot.querySelector('#cnNext')?.addEventListener('click', async () => {
      exIdx++; exFeedback = null;
      if (exIdx >= list.length) {
        await api.recordSession({ set_id: null, mode: `cnavt_${exMod}`, cards_reviewed: list.length, correct_count: exScore, score: Math.round((exScore / list.length) * 100), duration_sec: list.length * 14 });
        app.refreshSidebar();
      }
      render();
    });
    slot.querySelectorAll('[data-cnopt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = ex.options[Number(btn.dataset.cnopt)];
        const ok = chosen === ex.answer;
        if (ok) exScore++;
        exFeedback = { ok, user: chosen, official: ex.answer };
        speakText(fullSentence, 'nl-NL', { settings: app.settings });
        render();
      });
    });
  }

  function renderWritingTab(slot) {
    const prompt = hub.writing_prompts.find((p) => p.id === selectedPromptId) || hub.writing_prompts[0];
    const words = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
    const minW = prompt.min_words || 180;
    const maxW = prompt.max_words || 280;
    const badgeCls = words >= minW && words <= maxW ? 'badge-success' : words < minW ? 'badge-warning' : 'badge-danger';

    slot.innerHTML = `
      <div class="grid-2" style="grid-template-columns: 1.35fr 0.85fr; align-items:start">
        <div class="card stack">
          <div class="between row-wrap">
            <select class="select" id="cnwPromptSel" style="max-width:340px">
              ${hub.writing_prompts
                .map((p) => `<option value="${p.id}" ${p.id === prompt.id ? 'selected' : ''}>${escapeHtml(p.type)} — ${escapeHtml(p.title)}</option>`)
                .join('')}
            </select>
            <span class="badge ${badgeCls}" id="cnwWordBadge" style="font-size:14px; padding:6px 12px">${words} / ${minW}–${maxW} woorden</span>
          </div>

          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:14px; line-height:1.5">
            <div class="small muted" style="margin-bottom:6px"><strong>Register:</strong> ${escapeHtml(prompt.register)}</div>
            ${escapeHtml(prompt.prompt)}
          </div>

          ${
            prompt.audio_script
              ? `<div class="card between row-wrap" style="border-color:var(--accent)">
                   <div><strong>🎧 Deel A — Lezing (Audio en Neerlandés):</strong><div class="small muted">Escucha la conferencia y redacta tu samenvatting + advies.</div></div>
                   <div class="row">
                     <button class="btn btn-primary btn-sm" id="cnwPlayAudio">🔊 Escuchar (NL)</button>
                     <button class="btn btn-sm" id="cnwPlayBe">🇧🇪 Vlaams (BE)</button>
                     <button class="btn btn-sm" id="cnwStopAudio">⏹️</button>
                   </div>
                 </div>`
              : ''
          }

          <input class="input" id="cnwTitle" placeholder="Titel van het betoog / rapport..." value="${escapeHtml(draftTitle)}" />
          <textarea class="textarea" id="cnwArea" style="min-height:260px; line-height:1.6" placeholder="Schrijf hier uw academische tekst in het Nederlands...">${escapeHtml(draftContent)}</textarea>
          <div id="cnwAccBar"></div>

          <div class="between row-wrap">
            <span class="small muted">Rango sugerido CNaVT C1: <strong>${minW}–${maxW} woorden</strong></span>
            <div class="row">
              <button class="btn btn-sm" id="cnwClear">📄 Limpiar</button>
              <button class="btn btn-primary" id="cnwSave">💾 Guardar borrador</button>
            </div>
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h4>✅ Checklist EDUP C1</h4>
            <div class="stack small mt-12">
              ${prompt.checklist.map((c) => `<label class="row"><input type="checkbox" /> <span>${escapeHtml(c)}</span></label>`).join('')}
            </div>
          </div>

          <div class="card">
            <h4>✨ Banco de Frases CNaVT C1 (clic para insertar)</h4>
            <div class="stack mt-12">
              ${Object.entries(hub.writing_phrases)
                .map(
                  ([cat, phrases]) => `
                <div>
                  <div class="field-label">${escapeHtml(cat)}</div>
                  <div class="row-wrap" style="gap:6px">
                    ${phrases.map((ph) => `<button type="button" class="btn btn-sm" style="font-size:12px; padding:4px 8px" data-cnins="${escapeHtml(ph)}">+ ${escapeHtml(ph.trim())}</button>`).join('')}
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h4>📂 Tus borradores CNaVT (${hub.drafts.length})</h4>
            <div class="stack mt-12">
              ${
                hub.drafts.length
                  ? hub.drafts
                      .map(
                        (d) => `
                    <div class="between" style="padding:8px; border-radius:8px; background:var(--bg-input)">
                      <div style="cursor:pointer" data-cnload="${d.id}">
                        <div style="font-weight:700; font-size:13px">${escapeHtml(d.title)}</div>
                        <div class="small muted">${escapeHtml(d.task_type)} · ${d.word_count} woorden</div>
                      </div>
                      <button class="icon-btn-xs" data-cndel="${d.id}" title="Borrar">✕</button>
                    </div>`
                      )
                      .join('')
                  : `<div class="small muted">Aún no has guardado borradores en neerlandés.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelector('#cnwPromptSel').addEventListener('change', (e) => { stopAudio(); selectedPromptId = e.target.value; render(); });
    slot.querySelector('#cnwPlayAudio')?.addEventListener('click', () => speakText(prompt.audio_script, 'nl-NL', { settings: app.settings }));
    slot.querySelector('#cnwPlayBe')?.addEventListener('click', () => speakText(prompt.audio_script, 'nl-BE', { settings: app.settings }));
    slot.querySelector('#cnwStopAudio')?.addEventListener('click', () => stopAudio());
    slot.querySelector('#cnwTitle').addEventListener('input', (e) => (draftTitle = e.target.value));
    const area = slot.querySelector('#cnwArea');
    slot.querySelector('#cnwAccBar').appendChild(createAccentBar('nl-NL', area));
    area.addEventListener('input', () => {
      draftContent = area.value;
      const wc = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
      const badge = slot.querySelector('#cnwWordBadge');
      if (badge) {
        badge.textContent = `${wc} / ${minW}–${maxW} woorden`;
        badge.className = `badge ${wc >= minW && wc <= maxW ? 'badge-success' : wc < minW ? 'badge-warning' : 'badge-danger'}`;
      }
    });
    slot.querySelectorAll('[data-cnins]').forEach((b) => {
      b.addEventListener('click', () => {
        const phrase = b.dataset.cnins;
        const start = area.selectionStart ?? area.value.length;
        const end = area.selectionEnd ?? area.value.length;
        area.value = area.value.slice(0, start) + phrase + area.value.slice(end);
        draftContent = area.value;
        area.focus();
        area.dispatchEvent(new Event('input'));
      });
    });
    slot.querySelector('#cnwClear').addEventListener('click', () => { draftId = null; draftTitle = ''; draftContent = ''; render(); });
    slot.querySelector('#cnwSave').addEventListener('click', async () => {
      if (!draftContent.trim()) return showToast('Escribe algo antes de guardar', 'err');
      const saved = await api.b2SaveDraft({
        id: draftId,
        prompt_id: prompt.id,
        task_type: prompt.type,
        title: draftTitle.trim() || `${prompt.type} — ${prompt.title}`,
        content: draftContent,
      });
      draftId = saved.id;
      hub = await api.cnavtHub();
      showToast(`Borrador CNaVT guardado (${saved.word_count} woorden)`, 'ok');
      render();
    });
    slot.querySelectorAll('[data-cnload]').forEach((el) => {
      el.addEventListener('click', () => {
        const d = hub.drafts.find((x) => x.id === Number(el.dataset.cnload));
        if (!d) return;
        draftId = d.id; selectedPromptId = d.prompt_id || selectedPromptId; draftTitle = d.title; draftContent = d.content;
        render();
      });
    });
    slot.querySelectorAll('[data-cndel]').forEach((el) => {
      el.addEventListener('click', async () => {
        await api.b2DeleteDraft(Number(el.dataset.cndel));
        if (draftId === Number(el.dataset.cndel)) draftId = null;
        hub = await api.cnavtHub();
        showToast('Borrador eliminado', 'ok');
        render();
      });
    });
  }

  function renderOralTab(slot) {
    const prompts = hub.oral_prompts[orPart] || [];
    const cur = prompts[orIdx % prompts.length];
    const fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${orPart === 'presentatie' ? 'active' : ''}" data-cnp="presentatie">Deel C — Presentatie (5m)</button>
          <button class="pill-tab ${orPart === 'discussie' ? 'active' : ''}" data-cnp="discussie">Deel C — Discussie & Q&A (5m)</button>
        </div>
        <button class="btn btn-sm" id="cnoNext">🔀 Otro tema (${(orIdx % prompts.length) + 1}/${prompts.length})</button>
      </div>

      <div class="grid-2">
        <div class="card stack">
          <div class="between">
            <h3>${escapeHtml(cur.title)}</h3>
            <button class="btn btn-sm btn-primary" id="cnoSpeak">🔊 Escuchar (NL)</button>
          </div>
          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:15px; line-height:1.6">
            ${escapeHtml(cur.prompt)}
          </div>

          <div class="card between row-wrap" style="background:var(--bg-elevated)">
            <div>
              <div class="small muted">Cronómetro Deel C</div>
              <div id="cnoClock" style="font-size:34px; font-weight:800; color:${timerLeft <= 15 ? 'var(--danger)' : 'var(--success)'}">${fmtSec(timerLeft)}</div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" id="cnoToggle">${timerRunning ? '⏸️ Pausar' : '▶️ Iniciar'}</button>
              <button class="btn btn-sm" id="cnoReset">↺ Reiniciar</button>
            </div>
          </div>

          <div class="row-wrap">
            <button class="btn ${isRecording ? 'btn-danger' : 'btn-success'}" id="cnoRec">
              ${isRecording ? '⏹️ Detener grabación' : '🎙️ Grabar mi presentación para escucharme'}
            </button>
            ${recordedUrl ? `<audio controls src="${recordedUrl}" style="height:36px"></audio>` : ''}
          </div>
        </div>

        <div class="card stack">
          <h3>✨ Estructuras C1 para Deel C</h3>
          <div class="stack small">
            <div><strong>Presentatie:</strong> "Goedendag, vandaag wil ik graag stilstaan bij..." · "Ik heb mijn presentatie opgebouwd rond drie kernpunten..." · "Ik wil nu overgaan tot..." · "Tot slot kan ik concluderen dat... Zijn er nog vragen?"</div>
            <div><strong>Discussie:</strong> "Daar zit zeker wat in, maar we moeten niet uit het oog verliezen dat..." · "Mag ik daar even op inhaken?" · "Dat is een uitstekende vraag; laat me daar even over nadenken..."</div>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-cnp]').forEach((b) => {
      b.addEventListener('click', () => { stopTimer(); orPart = b.dataset.cnp; orIdx = 0; timerLeft = hub.oral_prompts[orPart][0].seconds; render(); });
    });
    slot.querySelector('#cnoNext').addEventListener('click', () => { stopTimer(); orIdx++; timerLeft = prompts[orIdx % prompts.length].seconds; render(); });
    slot.querySelector('#cnoSpeak').addEventListener('click', () => speakText(cur.prompt, 'nl-NL', { settings: app.settings }));
    slot.querySelector('#cnoToggle').addEventListener('click', () => {
      if (timerRunning) { stopTimer(); render(); }
      else {
        if (timerLeft <= 0) timerLeft = cur.seconds;
        timerRunning = true; render();
        timerInterval = setInterval(() => {
          timerLeft--;
          const clk = slot.querySelector('#cnoClock');
          if (clk) { clk.textContent = fmtSec(Math.max(0, timerLeft)); clk.style.color = timerLeft <= 15 ? 'var(--danger)' : 'var(--success)'; }
          if (timerLeft <= 0) { stopTimer(); showToast('⏰ Tijd is om!', 'ok'); render(); }
        }, 1000);
      }
    });
    slot.querySelector('#cnoReset').addEventListener('click', () => { stopTimer(); timerLeft = cur.seconds; render(); });
    slot.querySelector('#cnoRec').addEventListener('click', async () => {
      if (isRecording) {
        const blob = await recorder.stop(); isRecording = false;
        if (blob) { if (recordedUrl) URL.revokeObjectURL(recordedUrl); recordedUrl = URL.createObjectURL(blob); showToast('Grabación lista', 'ok'); }
        render();
      } else {
        try { await recorder.start(); isRecording = true; showToast('Grabando micrófono...'); render(); }
        catch (err) { showToast('Error micrófono: ' + err.message, 'err'); }
      }
    });
  }

  render();
}
