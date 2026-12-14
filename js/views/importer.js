// Universal Notes & Quizlet Importer (Paste Quizlet, Upload PDF/DOCX/XLSX/PPTX/HTML/Anki, Public URL)

import { api, escapeHtml, LANG_OPTIONS, showToast } from '../api.js';

export async function renderImporter(container, app) {
  const { folders } = await api.listFolders();
  let tab = 'text'; // text | file | url
  let preview = null;
  let title = '';
  let folderId = '';
  let termLang = 'en-GB';
  let defLang = 'es-ES';
  let rawText = '';
  let termSep = 'auto';
  let cardSep = 'auto';
  let urlValue = '';

  function langOpts(sel) {
    return LANG_OPTIONS.map((l) => `<option value="${l.code}" ${l.code === sel ? 'selected' : ''}>${l.label}</option>`).join('');
  }

  function render() {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">📥 Importador Universal de Apuntes</h1>
          <p class="page-subtitle">Importa sets de Quizlet, apuntes de internet (PDF, Word, Excel, PowerPoint, HTML, Markdown, CSV) o mazos de Anki (.apkg).</p>
        </div>
      </div>

      <div class="pill-tabs" style="margin-bottom:18px">
        <button class="pill-tab ${tab === 'text' ? 'active' : ''}" data-tab="text">📋 Pegar desde Quizlet / Texto</button>
        <button class="pill-tab ${tab === 'file' ? 'active' : ''}" data-tab="file">📂 Subir Archivo (.pdf, .docx, .xlsx, .html, .apkg...)</button>
        <button class="pill-tab ${tab === 'url' ? 'active' : ''}" data-tab="url">🌐 Desde URL pública</button>
      </div>

      <div class="card">
        ${
          tab === 'text'
            ? `
          <div class="stack">
            <div class="small muted">
              <strong>Truco Quizlet:</strong> En cualquier set de Quizlet pulsa <em>⋯ → Exportar → Copiar texto</em> (o selecciona y copia directamente los términos) y pégalo aquí. También acepta tablas Markdown, listas <code>palabra - traducción</code>, <code>palabra : traducción</code> o bloques de 2 líneas.
            </div>
            <textarea class="textarea" id="impText" style="min-height:190px; font-family:var(--mono)" placeholder="to get by&#9;arreglárselas / salir adelante&#10;ça marche&#9;vale / de acuerdo&#10;la bibliothèque&#9;la biblioteca">${escapeHtml(rawText)}</textarea>
            <div class="grid-3">
              <div>
                <label class="field-label">Separador término / definición</label>
                <select class="select" id="impTermSep">
                  <option value="auto" ${termSep === 'auto' ? 'selected' : ''}>✨ Auto-detectar</option>
                  <option value="tab" ${termSep === 'tab' ? 'selected' : ''}>Tabulación (Quizlet por defecto)</option>
                  <option value="," ${termSep === ',' ? 'selected' : ''}>Coma (,)</option>
                  <option value=" - " ${termSep === ' - ' ? 'selected' : ''}>Guión ( - )</option>
                  <option value=" : " ${termSep === ' : ' ? 'selected' : ''}>Dos puntos ( : )</option>
                  <option value=" = " ${termSep === ' = ' ? 'selected' : ''}>Igual ( = )</option>
                  <option value=" | " ${termSep === ' | ' ? 'selected' : ''}>Barra ( | )</option>
                </select>
              </div>
              <div>
                <label class="field-label">Separador entre tarjetas</label>
                <select class="select" id="impCardSep">
                  <option value="auto" ${cardSep === 'auto' ? 'selected' : ''}>✨ Auto-detectar</option>
                  <option value="newline" ${cardSep === 'newline' ? 'selected' : ''}>Nueva línea</option>
                  <option value="blankline" ${cardSep === 'blankline' ? 'selected' : ''}>Línea en blanco</option>
                  <option value=";" ${cardSep === ';' ? 'selected' : ''}>Punto y coma (;)</option>
                </select>
              </div>
              <div style="display:flex; align-items:flex-end">
                <button class="btn btn-primary" id="impAnalyzeText" style="width:100%">🔍 Analizar y previsualizar</button>
              </div>
            </div>
          </div>`
            : tab === 'file'
            ? `
          <div class="stack">
            <p class="small muted">
              Formatos soportados: <strong>.pdf</strong>, <strong>.docx</strong> (Word), <strong>.xlsx</strong> (Excel), <strong>.pptx</strong> (PowerPoint), <strong>.html</strong> (páginas guardadas con <code>Ctrl+S</code> desde Quizlet o internet), <strong>.apkg</strong> (mazos de Anki), <strong>.csv</strong>, <strong>.tsv</strong>, <strong>.md</strong>, <strong>.txt</strong> y <strong>.json</strong>.
            </p>
            <label class="card" style="text-align:center; border-style:dashed; cursor:pointer; padding:34px">
              <div style="font-size:32px">📄</div>
              <div style="font-weight:700; margin-top:8px">Haz clic para seleccionar tu archivo de apuntes</div>
              <div class="small muted">Se analizará localmente en tu portátil sin subir nada a la nube</div>
              <input type="file" id="impFileInput" accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.tsv,.html,.htm,.json,.apkg" hidden />
            </label>
          </div>`
            : `
          <div class="stack">
            <p class="small muted">
              Pega una URL pública abierta (por ejemplo, un archivo CSV/Markdown en GitHub Raw o una tabla de vocabulario abierta en internet). Si una web usa protección anti-bot (como Cloudflare en Quizlet), guarda la página con <code>Ctrl+S</code> y súbela en la pestaña <strong>Subir Archivo</strong>.
            </p>
            <div class="row">
              <input class="input" id="impUrlInput" placeholder="https://raw.githubusercontent.com/.../vocabulario.csv" value="${escapeHtml(urlValue)}" />
              <button class="btn btn-primary" id="impFetchUrl">🌐 Extraer</button>
            </div>
          </div>`
        }
      </div>

      ${
        preview
          ? `
        <div class="card mt-20">
          <div class="between row-wrap">
            <div>
              <h2>Vista previa (${preview.cards.length} tarjetas detectadas)</h2>
              <p class="small muted">Formato: <code>${escapeHtml(preview.detected_format || 'auto')}</code></p>
            </div>
            <div class="row-wrap">
              <button class="btn btn-sm" id="impSwapCols">⇄ Invertir columnas</button>
              <button class="btn btn-primary" id="impCommitBtn" ${!preview.cards.length ? 'disabled' : ''}>✅ Crear Set ahora</button>
            </div>
          </div>

          ${
            preview.warnings?.length
              ? `<div class="feedback-banner bad mt-12">${preview.warnings.map((w) => `<div>⚠️ ${escapeHtml(w)}</div>`).join('')}</div>`
              : ''
          }
          ${
            preview.summary?.length
              ? `<div class="feedback-banner ok mt-12">${preview.summary.map((s) => `<div>✨ ${escapeHtml(s)}</div>`).join('')}</div>`
              : ''
          }

          <div class="grid-4 mt-12">
            <div>
              <label class="field-label">Título del nuevo Set</label>
              <input class="input" id="impTitle" value="${escapeHtml(title)}" placeholder="Ej: Apuntes Francés Unidad 3" />
            </div>
            <div>
              <label class="field-label">Carpeta</label>
              <select class="select" id="impFolder">
                <option value="">Sin carpeta</option>
                ${folders.map((f) => `<option value="${f.id}" ${String(f.id) === String(folderId) ? 'selected' : ''}>📁 ${escapeHtml(f.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Idioma Término</label>
              <select class="select" id="impTermLang">${langOpts(termLang)}</select>
            </div>
            <div>
              <label class="field-label">Idioma Definición</label>
              <select class="select" id="impDefLang">${langOpts(defLang)}</select>
            </div>
          </div>

          <div style="overflow-x:auto; margin-top:16px">
            <table class="import-table">
              <thead>
                <tr><th>#</th><th>Término</th><th>Definición</th><th>Ejemplo (opcional)</th><th></th></tr>
              </thead>
              <tbody id="impPreviewBody">
                ${preview.cards
                  .map(
                    (c, i) => `
                  <tr>
                    <td class="muted">${i + 1}</td>
                    <td><input class="input" data-idx="${i}" data-field="term" value="${escapeHtml(c.term)}" /></td>
                    <td><input class="input" data-idx="${i}" data-field="definition" value="${escapeHtml(c.definition)}" /></td>
                    <td><input class="input" data-idx="${i}" data-field="example" value="${escapeHtml(c.example || '')}" /></td>
                    <td><button class="icon-btn" data-rm="${i}" title="Quitar fila">✕</button></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`
          : ''
      }
    `;

    container.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.tab;
        render();
      });
    });

    container.querySelector('#impText')?.addEventListener('input', (e) => (rawText = e.target.value));
    container.querySelector('#impTermSep')?.addEventListener('change', (e) => (termSep = e.target.value));
    container.querySelector('#impCardSep')?.addEventListener('change', (e) => (cardSep = e.target.value));
    container.querySelector('#impUrlInput')?.addEventListener('input', (e) => (urlValue = e.target.value));

    const applyPreview = (res, fallbackTitle = 'Apuntes importados') => {
      preview = res;
      if (!title) title = res.suggested_title || fallbackTitle;
      termLang = res.term_lang || 'en-GB';
      defLang = res.def_lang || 'es-ES';
      render();
    };

    container.querySelector('#impAnalyzeText')?.addEventListener('click', async () => {
      if (!rawText.trim()) return showToast('Pega primero tus apuntes o texto de Quizlet', 'err');
      const res = await api.importPreviewJson({ mode: 'text', text: rawText, term_sep: termSep, card_sep: cardSep });
      applyPreview(res, 'Set importado de Quizlet');
    });

    container.querySelector('#impFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast(`Analizando ${file.name}...`);
      try {
        const res = await api.importPreviewFile(file, termSep, cardSep);
        title = res.suggested_title || file.name.replace(/\.[^.]+$/, '');
        applyPreview(res, title);
      } catch (err) {
        showToast(err.message, 'err');
      }
    });

    container.querySelector('#impFetchUrl')?.addEventListener('click', async () => {
      if (!urlValue.trim()) return showToast('Introduce una URL válida', 'err');
      showToast('Descargando y analizando URL...');
      const res = await api.importPreviewJson({ mode: 'url', url: urlValue });
      applyPreview(res, 'Apuntes desde web');
    });

    if (preview) {
      container.querySelector('#impTitle')?.addEventListener('input', (e) => (title = e.target.value));
      container.querySelector('#impFolder')?.addEventListener('change', (e) => (folderId = e.target.value));
      container.querySelector('#impTermLang')?.addEventListener('change', (e) => (termLang = e.target.value));
      container.querySelector('#impDefLang')?.addEventListener('change', (e) => (defLang = e.target.value));

      container.querySelector('#impSwapCols')?.addEventListener('click', () => {
        [termLang, defLang] = [defLang, termLang];
        preview.cards.forEach((c) => ([c.term, c.definition] = [c.definition, c.term]));
        render();
      });

      container.querySelectorAll('#impPreviewBody input').forEach((inp) => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.idx);
          preview.cards[i][inp.dataset.field] = inp.value;
        });
      });

      container.querySelectorAll('[data-rm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          preview.cards.splice(Number(btn.dataset.rm), 1);
          render();
        });
      });

      container.querySelector('#impCommitBtn')?.addEventListener('click', async () => {
        const created = await api.importCommit({
          title: title.trim() || 'Apuntes importados',
          folder_id: folderId ? Number(folderId) : null,
          term_lang: termLang,
          def_lang: defLang,
          cards: preview.cards,
        });
        showToast(`¡Set creado con ${created.card_count} tarjetas!`, 'ok');
        await app.refreshSidebar();
        app.navigate('set', { id: created.id });
      });
    }
  }

  render();
}
