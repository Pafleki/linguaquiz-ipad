// Set Detail view: Study modes launcher, mini flashcard preview, term list, export & print

import { api, escapeHtml, langLabel, showToast } from '../api.js';
import { speakText, stopAudio } from '../audio.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { renderCardRichText } from '../richtext.js';

export async function renderSetDetail(container, app, params = {}) {
  const setId = Number(params.id);
  let set = await api.getSet(setId);
  let filter = 'all'; // all | starred | learning | mastered
  let previewIdx = 0;
  let previewFlipped = false;

  function draw() {
    const cards = set.cards || [];
    const starredCount = cards.filter((c) => c.starred).length;
    const filtered = cards.filter((c) => {
      if (filter === 'starred') return !!c.starred;
      if (filter === 'mastered') return (c.learn_mastery || 0) >= 2;
      if (filter === 'learning') return (c.learn_mastery || 0) < 2;
      return true;
    });

    const cur = cards[previewIdx];

    container.innerHTML = `
      <div class="page-header no-print">
        <div>
          <div class="row-wrap">
            <button class="btn btn-sm" id="sdBack">${t('btnBack')}</button>
            <span class="badge">${langLabel(set.term_lang)} ↔ ${langLabel(set.def_lang)}</span>
            ${set.folder_name ? `<span class="badge">📁 ${escapeHtml(set.folder_name)}</span>` : ''}
            <span class="badge ${set.memory_score >= 70 ? 'badge-success' : 'badge-warning'}">🧠 Memory Score: ${set.memory_score}%</span>
          </div>
          <h1 class="page-title mt-12" style="margin-top:8px">${escapeHtml(set.title)}</h1>
          ${set.description ? `<p class="page-subtitle">${escapeHtml(set.description)}</p>` : ''}
        </div>
        <div class="row-wrap">
          <button class="btn btn-sm" id="sdEdit">${t('edit')}</button>
          <button class="btn btn-sm" id="sdDuplicate">${t('duplicate')}</button>
          <button class="btn btn-sm" id="sdExport">${t('exportBtn')}</button>
          <button class="btn btn-sm" id="sdPrint">${t('printBtn')}</button>
          <button class="btn btn-danger btn-sm" id="sdDelete">🗑️</button>
        </div>
      </div>

      <!-- All 10 Study Modes + Diagram Mode -->
      <div class="modes-grid no-print">
        <button class="mode-btn" data-mode="flashcards"><span class="kpi-icon">${icon('cards', 16)}</span><span>Flashcards</span></button>
        <button class="mode-btn" data-mode="srs"><span class="kpi-icon">${icon('brain', 16)}</span><span>${t('modeSrs')}</span></button>
        <button class="mode-btn" data-mode="learn"><span class="kpi-icon warn">${icon('zap', 16)}</span><span>${t('modeLearn')}</span></button>
        <button class="mode-btn" data-mode="write"><span class="kpi-icon">${icon('pen', 16)}</span><span>${t('modeWrite')}</span></button>
        <button class="mode-btn" data-mode="spell"><span class="kpi-icon">${icon('headphones', 16)}</span><span>${t('modeSpell')}</span></button>
        <button class="mode-btn" data-mode="test"><span class="kpi-icon ok">${icon('clipboard', 16)}</span><span>${t('modeTest')}</span></button>
        <button class="mode-btn" data-mode="match"><span class="kpi-icon warn">${icon('timer', 16)}</span><span>${t('modeMatch')}</span></button>
        <button class="mode-btn" data-mode="blast"><span class="kpi-icon hot">${icon('rocket', 16)}</span><span>Blast</span></button>
        <button class="mode-btn" data-mode="blocks"><span class="kpi-icon">${icon('grid', 16)}</span><span>Blocks</span></button>
        <button class="mode-btn" data-mode="gravity"><span class="kpi-icon">${icon('orbit', 16)}</span><span>Gravity</span></button>
        ${
          set.set_type === 'diagram' && set.diagram_image
            ? `<button class="mode-btn" data-mode="diagram" style="border-color:var(--success)"><span class="kpi-icon ok">${icon('map', 16)}</span><span>${t('modeDiagram')}</span></button>`
            : ''
        }
      </div>

      <!-- Mini Flashcard Preview -->
      ${
        cur
          ? `
        <div class="flashcard-stage no-print" style="margin-bottom:26px">
          <div class="flashcard-3d ${previewFlipped ? 'flipped' : ''}" id="miniCard" style="min-height:250px">
            <div class="flashcard-face">
              <div class="between small muted">
                <span>${langLabel(set.term_lang)}</span>
                <div class="row">
                  <button class="icon-btn" id="miniSpeakFront" title="🔊">🔊</button>
                  <button class="icon-btn" id="miniStar" title="⭐">${cur.starred ? '⭐' : '☆'}</button>
                </div>
              </div>
              <div class="flashcard-content">
                ${cur.image_path ? `<img src="${cur.image_path}" class="flashcard-img" style="max-height:110px" />` : ''}
                <div class="flashcard-text">${renderCardRichText(cur.term, cur.term_html)}</div>
              </div>
              <div class="between small muted"><span>${t('clickToFlip')}</span><span>${previewIdx + 1} / ${cards.length}</span></div>
            </div>
            <div class="flashcard-face flashcard-back">
              <div class="between small muted">
                <span>${langLabel(set.def_lang)}</span>
                <button class="icon-btn" id="miniSpeakBack" title="🔊">🔊</button>
              </div>
              <div class="flashcard-content">
                <div class="flashcard-text">${renderCardRichText(cur.definition, cur.definition_html)}</div>
                ${cur.example ? `<div class="flashcard-example">"${escapeHtml(cur.example)}"</div>` : ''}
              </div>
              <div class="between small muted"><span>${t('clickToReturn')}</span><span>${previewIdx + 1} / ${cards.length}</span></div>
            </div>
          </div>
          <div class="between mt-12">
            <button class="btn btn-sm" id="miniPrev">${t('prev')}</button>
            <div class="row small muted">
              ${Object.entries(set.high_scores || {})
                .map(([m, v]) => `<span class="badge">🏆 ${m}: ${m === 'match' ? v + 's' : v + ' pts'}</span>`)
                .join('')}
            </div>
            <button class="btn btn-sm" id="miniNext">${t('next')}</button>
          </div>
        </div>`
          : ''
      }

      <!-- Terms Header & Filter -->
      <div class="between row-wrap no-print" style="margin-bottom:12px">
        <h2>${t('termsInSet')} (${cards.length})</h2>
        <div class="pill-tabs">
          <button class="pill-tab ${filter === 'all' ? 'active' : ''}" data-filter="all">${t('filterAll')} (${cards.length})</button>
          <button class="pill-tab ${filter === 'starred' ? 'active' : ''}" data-filter="starred">${t('filterStarred')} (${starredCount})</button>
          <button class="pill-tab ${filter === 'learning' ? 'active' : ''}" data-filter="learning">${t('filterLearning')}</button>
          <button class="pill-tab ${filter === 'mastered' ? 'active' : ''}" data-filter="mastered">${t('filterMastered')}</button>
        </div>
      </div>

      <!-- Terms List -->
      <div class="stack">
        ${filtered
          .map(
            (c) => `
          <div class="term-row print-card">
            <div class="term-col">
              <div>${renderCardRichText(c.term, c.term_html)}</div>
              ${c.image_path ? `<img src="${c.image_path}" style="max-height:60px; margin-top:6px; border-radius:6px" />` : ''}
            </div>
            <div class="def-col">
              <div>${renderCardRichText(c.definition, c.definition_html)}</div>
              ${c.example ? `<div class="small muted" style="font-style:italic; margin-top:4px">"${escapeHtml(c.example)}"</div>` : ''}
            </div>
            <div class="row no-print">
              <span class="badge ${c.learn_mastery >= 2 ? 'badge-success' : c.learn_mastery === 1 ? 'badge-warning' : ''}">
                ${c.learn_mastery >= 2 ? t('statusMastered') : c.learn_mastery === 1 ? t('statusFamiliar') : t('statusNew')}
              </span>
              <button class="icon-btn" data-speak-term="${c.id}" title="🔊">🔊</button>
              <button class="icon-btn" data-star-id="${c.id}" title="⭐">${c.starred ? '⭐' : '☆'}</button>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    // Back button
    container.querySelector('#sdBack')?.addEventListener('click', () => {
      stopAudio();
      app.goBack();
    });

    // Mode buttons
    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!cards.length) return showToast('Añade al menos 1 tarjeta antes de estudiar', 'err');
        app.navigate('study', { setId, mode: btn.dataset.mode });
      });
    });

    // Mini flashcard controls
    container.querySelector('#miniCard')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      previewFlipped = !previewFlipped;
      draw();
    });
    container.querySelector('#miniPrev')?.addEventListener('click', () => {
      stopAudio();
      previewIdx = (previewIdx - 1 + cards.length) % cards.length;
      previewFlipped = false;
      draw();
    });
    container.querySelector('#miniNext')?.addEventListener('click', () => {
      stopAudio();
      previewIdx = (previewIdx + 1) % cards.length;
      previewFlipped = false;
      draw();
    });
    container.querySelector('#miniSpeakFront')?.addEventListener('click', () => {
      speakText(cur.term, set.term_lang, { customAudioUrl: cur.term_audio_path, settings: app.settings });
    });
    container.querySelector('#miniSpeakBack')?.addEventListener('click', () => {
      speakText(cur.definition, set.def_lang, { customAudioUrl: cur.def_audio_path, settings: app.settings });
    });
    container.querySelector('#miniStar')?.addEventListener('click', async () => {
      const res = await api.toggleStar(cur.id);
      cur.starred = res.starred;
      draw();
    });

    // Filter tabs
    container.querySelectorAll('[data-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        filter = b.dataset.filter;
        draw();
      });
    });

    // Row actions
    container.querySelectorAll('[data-speak-term]').forEach((b) => {
      b.addEventListener('click', () => {
        const card = cards.find((x) => x.id === Number(b.dataset.speakTerm));
        if (card) speakText(card.term, set.term_lang, { customAudioUrl: card.term_audio_path, settings: app.settings });
      });
    });
    container.querySelectorAll('[data-star-id]').forEach((b) => {
      b.addEventListener('click', async () => {
        const card = cards.find((x) => x.id === Number(b.dataset.starId));
        if (!card) return;
        const res = await api.toggleStar(card.id);
        card.starred = res.starred;
        draw();
      });
    });

    // Header actions
    container.querySelector('#sdEdit')?.addEventListener('click', () => app.navigate('edit-set', { id: setId }));
    container.querySelector('#sdDuplicate')?.addEventListener('click', async () => {
      const dup = await api.duplicateSet(setId);
      showToast('Set duplicado', 'ok');
      app.navigate('set', { id: dup.id });
    });
    container.querySelector('#sdPrint')?.addEventListener('click', () => window.print());
    container.querySelector('#sdDelete')?.addEventListener('click', async () => {
      if (!confirm(`¿Seguro que deseas eliminar "${set.title}" y todas sus tarjetas?`)) return;
      await api.deleteSet(setId);
      showToast('Set eliminado', 'ok');
      await app.refreshSidebar();
      app.navigate('library');
    });
    container.querySelector('#sdExport')?.addEventListener('click', () => {
      app.openModal(
        'Exportar Set',
        `
        <p class="muted small">Descarga este set 100 % offline en formato compatible con Quizlet, Excel o copia JSON.</p>
        <div class="stack mt-12">
          <button type="button" class="btn btn-primary" data-exp-fmt="tsv">📄 Formato Quizlet (.tsv — Tabulaciones)</button>
          <button type="button" class="btn" data-exp-fmt="csv">📊 Excel / CSV (.csv)</button>
          <button type="button" class="btn" data-exp-fmt="json">💾 LinguaQuiz JSON (.json)</button>
        </div>`
      );
      document.querySelectorAll('[data-exp-fmt]').forEach((b) => {
        b.addEventListener('click', async () => {
          await api.exportSet(setId, b.dataset.expFmt);
          app.closeModal();
          showToast('Archivo exportado', 'ok');
        });
      });
    });
  }

  draw();
}
