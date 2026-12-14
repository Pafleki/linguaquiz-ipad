// Library view: folders, language filters, search, and Combine Sets

import { api, escapeHtml, langLabel, showToast } from '../api.js';
import { icon } from '../icons.js';

const LANG_CIRCLE = {
  en: { short: 'EN', cls: '' },
  fr: { short: 'FR', cls: 'warn' },
  es: { short: 'ES', cls: 'hot' },
  nl: { short: 'NL', cls: 'ok' },
};

export async function renderLibrary(container, app, params = {}) {
  let activeLang = params.lang || '';
  let activeFolder = params.folder_id || '';
  let query = params.q || '';
  let combineMode = false;
  const selectedIds = new Set();

  async function draw() {
    const [{ sets: rawSets }, { folders: rawFolders }] = await Promise.all([
      api.listSets({ folder_id: activeFolder || undefined, lang: activeLang || undefined, q: query || undefined }),
      api.listFolders(),
    ]);

    const learning = new Set(
      (app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase())
    );
    const folderVisible = (f) => {
      const n = (f.name || '').toLowerCase();
      if (n.includes('cambridge b2') || n === 'inglés') return learning.has('en');
      if (n.includes('delf b1') || n === 'francés') return learning.has('fr');
      if (n.includes('dele c1')) return learning.has('es');
      if (n.includes('cnavt c1')) return learning.has('nl');
      return true;
    };
    const folders = rawFolders.filter(folderVisible);
    const sets =
      !activeLang && !activeFolder && !query
        ? rawSets.filter((s) => {
            const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
            return !['en', 'fr', 'es', 'nl'].includes(code) || learning.has(code);
          })
        : rawSets;

    const currentFolder = folders.find((f) => String(f.id) === String(activeFolder));

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${currentFolder ? `📁 ${escapeHtml(currentFolder.name)}` : '📚 Biblioteca de Sets'}</h1>
          <p class="page-subtitle">${
            currentFolder
              ? escapeHtml(currentFolder.description || 'Carpeta de estudio')
              : `${sets.length} unidades encontradas · Filtra por idioma o combina varios sets para repasar juntos.`
          }</p>
        </div>
        <div class="row-wrap">
          <button class="btn ${combineMode ? 'btn-primary' : ''}" id="libToggleCombine">
            🔗 ${combineMode ? 'Cancelar combinación' : 'Combinar sets'}
          </button>
          ${
            currentFolder
              ? `<button class="btn btn-danger btn-sm" id="libDeleteFolder">🗑️ Borrar carpeta</button>`
              : ''
          }
          <button class="btn btn-primary" id="libNewSet">➕ Nuevo Set</button>
        </div>
      </div>

      ${
        combineMode
          ? `
        <div class="card between" style="margin-bottom:16px; border-color: var(--success)">
          <div>
            <strong>Modo Combinar Sets:</strong> Haz clic en 2 o más sets para estudiarlos juntos (${selectedIds.size} seleccionados).
          </div>
          <div class="row-wrap">
            <button class="btn btn-success btn-sm" id="libLaunchCombinedLearn" ${selectedIds.size < 2 ? 'disabled' : ''}>⚡ Estudiar en Learn</button>
            <button class="btn btn-primary btn-sm" id="libLaunchCombinedFlash" ${selectedIds.size < 2 ? 'disabled' : ''}>🃏 Flashcards</button>
            <button class="btn btn-sm" id="libLaunchCombinedTest" ${selectedIds.size < 2 ? 'disabled' : ''}>📝 Examen</button>
          </div>
        </div>`
          : ''
      }

      <div class="between row-wrap" style="margin-bottom:18px">
        <div class="pill-tabs">
          <button class="pill-tab ${activeLang === '' ? 'active' : ''}" data-lang="">Todos</button>
          ${learning.has('en') ? `<button class="pill-tab ${activeLang === 'en' ? 'active' : ''}" data-lang="en">🇬🇧 English</button>` : ''}
          ${learning.has('fr') ? `<button class="pill-tab ${activeLang === 'fr' ? 'active' : ''}" data-lang="fr">🇫🇷 Français</button>` : ''}
          ${learning.has('es') ? `<button class="pill-tab ${activeLang === 'es' ? 'active' : ''}" data-lang="es">🇪🇸 Español</button>` : ''}
          ${learning.has('nl') ? `<button class="pill-tab ${activeLang === 'nl' ? 'active' : ''}" data-lang="nl">🇳🇱 Nederlands</button>` : ''}
          <button class="pill-tab ${activeLang === 'diagram' ? 'active' : ''}" data-lang="diagram">🗺️ Diagramas</button>
        </div>

        <select class="select" id="libFolderSelect" style="max-width:240px">
          <option value="">Todas las carpetas</option>
          ${folders
            .map(
              (f) => `<option value="${f.id}" ${String(f.id) === String(activeFolder) ? 'selected' : ''}>📁 ${escapeHtml(f.name)} (${f.set_count})</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="clean-list">
        ${
          sets.length
            ? sets
                .map((s) => {
                  const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
                  const meta = LANG_CIRCLE[code] || { short: code.toUpperCase(), cls: '' };
                  const isSel = selectedIds.has(s.id);
                  return `
            <div class="clean-row clickable" role="button" tabindex="0" data-set-id="${s.id}" style="${isSel ? 'background:var(--success-soft);' : ''}">
              <div class="lang-pill-circle ${isSel ? 'ok' : meta.cls}">${isSel ? icon('check', 15) : s.set_type === 'diagram' ? icon('map', 15) : meta.short}</div>
              <div style="flex:1; min-width:0">
                <div style="font-weight:700; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(s.title)}</div>
                <div class="small muted" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(s.description || '')}${s.folder_name ? ` · ${escapeHtml(s.folder_name)}` : ''}</div>
              </div>
              <span class="small muted" style="white-space:nowrap; font-variant-numeric:tabular-nums">${s.card_count} cards</span>
              <div class="mini-bar"><i class="${s.memory_score >= 70 ? 'ok' : ''}" style="width:${s.memory_score}%"></i></div>
              <span style="font-size:12.5px; font-weight:700; min-width:36px; text-align:right; font-variant-numeric:tabular-nums">${s.memory_score}%</span>
              <span style="color:var(--text-dim)">${icon('arrowRight', 15)}</span>
            </div>`;
                })
                .join('')
            : `<div class="muted" style="text-align:center; padding:42px 16px">
                 <h3 style="color:var(--text)">No hay sets con este filtro</h3>
                 <p class="muted mt-12">Crea uno nuevo o importa tus apuntes de Quizlet/PDF/Word.</p>
                 <button class="btn btn-primary mt-12" id="libEmptyImport">${icon('import', 15)} Importar Apuntes</button>
               </div>`
        }
      </div>
    `;

    container.querySelector('#libNewSet')?.addEventListener('click', () => app.navigate('create-set'));
    container.querySelector('#libEmptyImport')?.addEventListener('click', () => app.navigate('importer'));
    container.querySelector('#libToggleCombine')?.addEventListener('click', () => {
      combineMode = !combineMode;
      selectedIds.clear();
      draw();
    });

    container.querySelector('#libDeleteFolder')?.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta carpeta? (Los sets dentro NO se borran, solo quedan sin carpeta)')) return;
      await api.deleteFolder(activeFolder);
      showToast('Carpeta eliminada', 'ok');
      activeFolder = '';
      await app.refreshSidebar();
      draw();
    });

    container.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLang = btn.dataset.lang;
        draw();
      });
    });

    container.querySelector('#libFolderSelect')?.addEventListener('change', (e) => {
      activeFolder = e.target.value;
      draw();
    });

    async function launchCombined(mode) {
      const combined = await api.combineSets([...selectedIds]);
      app.navigate('study', { mode, combinedSet: combined });
    }
    container.querySelector('#libLaunchCombinedLearn')?.addEventListener('click', () => launchCombined('learn'));
    container.querySelector('#libLaunchCombinedFlash')?.addEventListener('click', () => launchCombined('flashcards'));
    container.querySelector('#libLaunchCombinedTest')?.addEventListener('click', () => launchCombined('test'));

    container.querySelectorAll('[data-set-id]').forEach((card) => {
      const activate = () => {
        const id = Number(card.dataset.setId);
        if (combineMode) {
          if (selectedIds.has(id)) selectedIds.delete(id);
          else selectedIds.add(id);
          draw();
        } else {
          app.navigate('set', { id });
        }
      };
      card.addEventListener('click', activate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  await draw();
}
