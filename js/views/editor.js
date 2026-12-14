// Full Set Editor & Interactive Diagram Editor (Rich Text, Images, Paste Ctrl+V, Voice Recording)

import { api, escapeHtml, LANG_OPTIONS, showToast } from '../api.js';
import { speakText, VoiceRecorder } from '../audio.js';
import { createRichToolbar, sanitizeRichHtml } from '../richtext.js';

export async function renderEditor(container, app, params = {}) {
  const isEdit = Boolean(params.id);
  const { folders } = await api.listFolders();

  let state = {
    title: '',
    description: '',
    folder_id: '',
    term_lang: 'en-GB',
    def_lang: 'es-ES',
    set_type: params.diagram ? 'diagram' : 'standard',
    diagram_image: null,
    cards: [
      { term: '', definition: '', term_html: '', definition_html: '', example: '', image_path: null, term_audio_path: null, def_audio_path: null, starred: 0, hotspot_x: null, hotspot_y: null },
      { term: '', definition: '', term_html: '', definition_html: '', example: '', image_path: null, term_audio_path: null, def_audio_path: null, starred: 0, hotspot_x: null, hotspot_y: null },
    ],
  };

  if (isEdit) {
    const existing = await api.getSetRaw(Number(params.id));
    state = {
      id: existing.id,
      title: existing.title,
      description: existing.description || '',
      folder_id: existing.folder_id || '',
      term_lang: existing.term_lang,
      def_lang: existing.def_lang,
      set_type: existing.set_type || 'standard',
      diagram_image: existing.diagram_image || null,
      cards: (existing.cards || []).map((c) => ({ ...c })),
    };
    if (!state.cards.length) {
      state.cards.push({ term: '', definition: '', term_html: '', definition_html: '', example: '' });
    }
  }

  const recorder = new VoiceRecorder();
  let recordingIdx = -1;

  function langOptionsHtml(selected) {
    return LANG_OPTIONS.map(
      (l) => `<option value="${l.code}" ${l.code === selected ? 'selected' : ''}>${l.label}</option>`
    ).join('');
  }

  function render() {
    const isDiagram = state.set_type === 'diagram';
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${isEdit ? '✏️ Editar Set' : isDiagram ? '🗺️ Crear Diagrama Interactivo' : '➕ Crear Nuevo Set'}</h1>
          <p class="page-subtitle">Soporta texto enriquecido, imágenes (subir o pegar con Ctrl+V) y grabación de audio propio.</p>
        </div>
        <div class="row-wrap">
          <button class="btn" id="edFlipAll" title="Intercambiar términos y definiciones">⇄ Intercambiar lados</button>
          <button class="btn btn-primary btn-lg" id="edSave">💾 Guardar Set</button>
        </div>
      </div>

      <div class="card stack">
        <div class="grid-2">
          <div>
            <label class="field-label">Título del Set</label>
            <input class="input" id="edTitle" placeholder="Ej: Francés B1 — Viajes y Transporte" value="${escapeHtml(state.title)}" />
          </div>
          <div>
            <label class="field-label">Carpeta</label>
            <select class="select" id="edFolder">
              <option value="">Sin carpeta</option>
              ${folders
                .map(
                  (f) => `<option value="${f.id}" ${String(f.id) === String(state.folder_id) ? 'selected' : ''}>📁 ${escapeHtml(f.name)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>

        <div>
          <label class="field-label">Descripción (opcional)</label>
          <input class="input" id="edDesc" placeholder="Notas, tema o fuente de los apuntes..." value="${escapeHtml(state.description)}" />
        </div>

        <div class="grid-3">
          <div>
            <label class="field-label">Idioma del Término</label>
            <select class="select" id="edTermLang">${langOptionsHtml(state.term_lang)}</select>
          </div>
          <div>
            <label class="field-label">Idioma de la Definición</label>
            <select class="select" id="edDefLang">${langOptionsHtml(state.def_lang)}</select>
          </div>
          <div>
            <label class="field-label">Tipo de Set</label>
            <select class="select" id="edSetType">
              <option value="standard" ${!isDiagram ? 'selected' : ''}>Estándar (Flashcards)</option>
              <option value="diagram" ${isDiagram ? 'selected' : ''}>🗺️ Diagrama Interactivo</option>
            </select>
          </div>
        </div>
      </div>

      ${
        isDiagram
          ? `
        <div class="card mt-20">
          <div class="between row-wrap">
            <div>
              <h3>Imagen del Diagrama</h3>
              <p class="small muted">Sube una imagen y haz clic sobre ella para añadir pines numerados.</p>
            </div>
            <label class="btn btn-sm btn-primary">
              🖼️ ${state.diagram_image ? 'Cambiar imagen' : 'Subir imagen del diagrama'}
              <input type="file" accept="image/*" id="edDiagramUpload" hidden />
            </label>
          </div>
          ${
            state.diagram_image
              ? `
            <div class="mt-12" style="text-align:center">
              <div class="diagram-stage" id="edDiagramStage" style="cursor:crosshair">
                <img src="${state.diagram_image}" alt="Diagrama" />
                ${state.cards
                  .map((c, idx) =>
                    c.hotspot_x != null && c.hotspot_y != null
                      ? `<div class="diagram-pin" style="left:${c.hotspot_x}%; top:${c.hotspot_y}%" title="${escapeHtml(c.term || 'Pin ' + (idx + 1))}">${idx + 1}</div>`
                      : ''
                  )
                  .join('')}
              </div>
            </div>`
              : `<div class="muted small mt-12">Aún no has subido una imagen para el diagrama.</div>`
          }
        </div>`
          : ''
      }

      <div class="between mt-20">
        <h2>Tarjetas (${state.cards.length})</h2>
        <button class="btn btn-sm" id="edAddCardTop">➕ Añadir tarjeta</button>
      </div>

      <div class="stack mt-12" id="edCardsList"></div>

      <div class="row-wrap mt-20" style="justify-content:space-between">
        <button class="btn" id="edAddCardBottom">➕ Añadir tarjeta</button>
        <button class="btn btn-primary btn-lg" id="edSaveBottom">💾 Guardar Set</button>
      </div>
    `;

    // Bind meta inputs
    container.querySelector('#edTitle').addEventListener('input', (e) => (state.title = e.target.value));
    container.querySelector('#edDesc').addEventListener('input', (e) => (state.description = e.target.value));
    container.querySelector('#edFolder').addEventListener('change', (e) => (state.folder_id = e.target.value));
    container.querySelector('#edTermLang').addEventListener('change', (e) => (state.term_lang = e.target.value));
    container.querySelector('#edDefLang').addEventListener('change', (e) => (state.def_lang = e.target.value));
    container.querySelector('#edSetType').addEventListener('change', (e) => {
      state.set_type = e.target.value;
      render();
    });

    container.querySelector('#edFlipAll')?.addEventListener('click', () => {
      [state.term_lang, state.def_lang] = [state.def_lang, state.term_lang];
      state.cards.forEach((c) => {
        [c.term, c.definition] = [c.definition, c.term];
        [c.term_html, c.definition_html] = [c.definition_html, c.term_html];
      });
      render();
    });

    container.querySelector('#edDiagramUpload')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const up = await api.uploadMediaFile(file);
      state.diagram_image = up.path;
      showToast('Imagen del diagrama subida', 'ok');
      render();
    });

    container.querySelector('#edDiagramStage')?.addEventListener('click', (e) => {
      if (e.target.classList.contains('diagram-pin')) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2));
      const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2));
      // Assign to first card without coordinates, or add new card
      const emptyPin = state.cards.find((c) => c.hotspot_x == null);
      if (emptyPin) {
        emptyPin.hotspot_x = x;
        emptyPin.hotspot_y = y;
      } else {
        state.cards.push({ term: '', definition: '', term_html: '', definition_html: '', example: '', hotspot_x: x, hotspot_y: y });
      }
      render();
    });

    // Render cards list
    const listEl = container.querySelector('#edCardsList');
    state.cards.forEach((card, idx) => {
      const row = document.createElement('div');
      row.className = 'card';
      row.innerHTML = `
        <div class="between" style="margin-bottom:10px">
          <div class="row">
            <span class="badge">#${idx + 1}</span>
            ${card.hotspot_x != null ? `<span class="badge badge-success">📍 Pin (${Math.round(card.hotspot_x)}%, ${Math.round(card.hotspot_y)}%)</span>` : ''}
          </div>
          <div class="row">
            <button type="button" class="icon-btn" data-up title="Subir">↑</button>
            <button type="button" class="icon-btn" data-down title="Bajar">↓</button>
            <button type="button" class="icon-btn" data-del title="Eliminar tarjeta">🗑️</button>
          </div>
        </div>
        <div class="grid-2">
          <div data-term-col>
            <label class="field-label">Término</label>
          </div>
          <div data-def-col>
            <label class="field-label">Definición / Traducción</label>
          </div>
        </div>
        <div class="row-wrap mt-12">
          <input class="input" data-example placeholder="Ejemplo o pista opcional (ej: I can get by in French)" value="${escapeHtml(card.example || '')}" style="flex:1; min-width:220px" />
          <label class="btn btn-sm">
            🖼️ ${card.image_path ? 'Cambiar foto' : 'Imagen'}
            <input type="file" accept="image/*" data-img-input hidden />
          </label>
          <button type="button" class="btn btn-sm ${recordingIdx === idx ? 'btn-danger' : ''}" data-rec-btn>
            ${recordingIdx === idx ? '⏹️ Detener' : card.term_audio_path ? '🎙️ Regrabar voz' : '🎙️ Grabar voz'}
          </button>
          ${card.term_audio_path ? `<button type="button" class="btn btn-sm" data-play-rec>▶️ Oír</button>` : ''}
        </div>
        ${
          card.image_path
            ? `<div class="row mt-12"><img src="${card.image_path}" style="max-height:80px; border-radius:8px" /><button type="button" class="btn btn-sm btn-ghost" data-rm-img>Quitar imagen</button></div>`
            : ''
        }
      `;

      // Rich editable fields
      const termCol = row.querySelector('[data-term-col]');
      const termEd = document.createElement('div');
      termEd.className = 'rt-editable';
      termEd.contentEditable = 'true';
      termEd.innerHTML = card.term_html ? sanitizeRichHtml(card.term_html) : escapeHtml(card.term);
      termEd.addEventListener('input', () => {
        card.term = termEd.innerText.trim();
        card.term_html = sanitizeRichHtml(termEd.innerHTML);
      });
      termCol.appendChild(createRichToolbar(termEd));
      termCol.appendChild(termEd);

      const defCol = row.querySelector('[data-def-col]');
      const defEd = document.createElement('div');
      defEd.className = 'rt-editable';
      defEd.contentEditable = 'true';
      defEd.innerHTML = card.definition_html ? sanitizeRichHtml(card.definition_html) : escapeHtml(card.definition);
      defEd.addEventListener('input', () => {
        card.definition = defEd.innerText.trim();
        card.definition_html = sanitizeRichHtml(defEd.innerHTML);
      });
      defCol.appendChild(createRichToolbar(defEd));
      defCol.appendChild(defEd);

      // Paste image support on row
      row.addEventListener('paste', async (e) => {
        const items = e.clipboardData?.items || [];
        for (const it of items) {
          if (it.type.startsWith('image/')) {
            e.preventDefault();
            const file = it.getAsFile();
            if (file) {
              const up = await api.uploadMediaFile(file);
              card.image_path = up.path;
              showToast('Imagen pegada en la tarjeta', 'ok');
              render();
            }
            return;
          }
        }
      });

      row.querySelector('[data-example]').addEventListener('input', (e) => (card.example = e.target.value));
      row.querySelector('[data-img-input]').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const up = await api.uploadMediaFile(file);
        card.image_path = up.path;
        render();
      });
      row.querySelector('[data-rm-img]')?.addEventListener('click', () => {
        card.image_path = null;
        render();
      });
      row.querySelector('[data-play-rec]')?.addEventListener('click', () => {
        speakText(card.term, state.term_lang, { customAudioUrl: card.term_audio_path, settings: app.settings });
      });
      row.querySelector('[data-rec-btn]').addEventListener('click', async () => {
        if (recordingIdx === idx) {
          const blob = await recorder.stop();
          recordingIdx = -1;
          if (blob) {
            const file = new File([blob], `voice_${Date.now()}.webm`, { type: blob.type });
            const up = await api.uploadMediaFile(file);
            card.term_audio_path = up.path;
            showToast('Audio grabado guardado', 'ok');
          }
          render();
        } else {
          try {
            await recorder.start();
            recordingIdx = idx;
            showToast('Grabando micrófono... pulsa Detener al terminar');
            render();
          } catch (err) {
            showToast('No se pudo acceder al micrófono: ' + err.message, 'err');
          }
        }
      });

      row.querySelector('[data-up]').addEventListener('click', () => {
        if (idx === 0) return;
        [state.cards[idx - 1], state.cards[idx]] = [state.cards[idx], state.cards[idx - 1]];
        render();
      });
      row.querySelector('[data-down]').addEventListener('click', () => {
        if (idx >= state.cards.length - 1) return;
        [state.cards[idx + 1], state.cards[idx]] = [state.cards[idx], state.cards[idx + 1]];
        render();
      });
      row.querySelector('[data-del]').addEventListener('click', () => {
        if (state.cards.length <= 1) return showToast('Debe haber al menos una tarjeta', 'err');
        state.cards.splice(idx, 1);
        render();
      });

      listEl.appendChild(row);
    });

    const addCard = () => {
      state.cards.push({ term: '', definition: '', term_html: '', definition_html: '', example: '' });
      render();
    };
    container.querySelector('#edAddCardTop').addEventListener('click', addCard);
    container.querySelector('#edAddCardBottom').addEventListener('click', addCard);

    const saveSet = async () => {
      if (!state.title.trim()) return showToast('Pon un título a tu set', 'err');
      const validCards = state.cards.filter((c) => (c.term || '').trim() || (c.definition || '').trim());
      if (!validCards.length) return showToast('Añade al menos una tarjeta con contenido', 'err');

      const payload = {
        ...state,
        folder_id: state.folder_id ? Number(state.folder_id) : null,
        cards: validCards,
      };
      const saved = isEdit ? await api.updateSet(state.id, payload) : await api.createSet(payload);
      showToast(isEdit ? 'Set actualizado' : 'Set creado correctamente', 'ok');
      await app.refreshSidebar();
      app.navigate('set', { id: saved.id });
    };
    container.querySelector('#edSave').addEventListener('click', saveSet);
    container.querySelector('#edSaveBottom').addEventListener('click', saveSet);
  }

  render();
}
