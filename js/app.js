// Main SPA Router, Sidebar, Global Search, Theme Toggle & Keyboard Shortcuts Modal

import { api, escapeHtml, showToast } from './api.js';
import { initCommandPalette } from './command_palette.js';
import { setUiLang, t } from './i18n.js';
import { icon } from './icons.js';
import { renderDashboard } from './views/dashboard.js';
import { renderLibrary } from './views/library.js';
import { renderSetDetail } from './views/set_detail.js';
import { renderEditor } from './views/editor.js';
import { renderImporter } from './views/importer.js';
import { renderSettings } from './views/settings.js';
import { renderB2Hub } from './views/b2_hub.js';
import { renderDelfHub } from './views/delf_hub.js';
import { renderDeleHub } from './views/dele_hub.js';
import { renderCnavtHub } from './views/cnavt_hub.js';
import { renderDiagnosticView } from './views/diagnostic.js';
import { renderListeningView } from './views/listening.js';
import { renderFlashcardsMode } from './modes/flashcards.js';
import { renderLearnMode } from './modes/learn.js';
import { renderWriteSpellMode } from './modes/write_spell.js';
import { renderTestMode } from './modes/test.js';
import { renderBlastMode, renderBlocksMode, renderGravityMode, renderMatchMode } from './modes/games.js';
import { renderDiagramStudy } from './modes/diagram_study.js';

const mainEl = document.getElementById('appMain');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');

let cleanups = [];

const app = {
  settings: {},
  currentRoute: 'dashboard',
  currentParams: {},
  history: [],

  updateBackButton() {
    const btn = document.getElementById('btnNavBack');
    if (btn) btn.hidden = app.history.length === 0;
  },

  async goBack() {
    const prev = app.history.pop();
    app.updateBackButton();
    if (prev) {
      await app.navigate(prev.route, prev.params, { pushHistory: false });
    } else {
      await app.navigate('library', {}, { pushHistory: false });
    }
  },

  registerCleanup(fn) {
    cleanups.push(fn);
  },

  runCleanups() {
    cleanups.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    cleanups = [];
  },

  openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
  },

  closeModal() {
    modalBackdrop.hidden = true;
    modalBody.innerHTML = '';
  },

  async refreshSidebar() {
    try {
      const [{ folders }, dash] = await Promise.all([api.listFolders(), api.dashboard()]);
      const learning = new Set((app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase()));

      // Show only official exam buttons matching user's learning languages
      const examLangMap = { b2: 'en', delf: 'fr', dele: 'es', cnavt: 'nl' };
      Object.entries(examLangMap).forEach(([route, code]) => {
        const btn = document.querySelector(`.nav-item[data-route="${route}"]`);
        if (btn) btn.hidden = !learning.has(code);
      });

      const badge = document.getElementById('navDueBadge');
      if (dash.due_today > 0) {
        badge.textContent = dash.due_today;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }

      // Filter built-in language folders by selected learning languages
      const folderVisible = (f) => {
        const n = (f.name || '').toLowerCase();
        if (n.includes('cambridge b2') || n === 'inglés') return learning.has('en');
        if (n.includes('delf b1') || n === 'francés') return learning.has('fr');
        if (n.includes('dele c1')) return learning.has('es');
        if (n.includes('cnavt c1')) return learning.has('nl');
        return true;
      };

      const list = document.getElementById('sidebarFolders');
      list.innerHTML = folders
        .filter(folderVisible)
        .map(
          (f) => `
        <button class="nav-item" data-folder-nav="${f.id}" title="${escapeHtml(f.name)} (${f.set_count})" aria-label="${escapeHtml(f.name)}">
          <span class="folder-dot" style="background:${escapeHtml(f.color || '#4255FF')}"></span>
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(f.name)}</span>
          <span class="badge" style="margin-left:auto">${f.set_count}</span>
        </button>`
        )
        .join('');

      list.querySelectorAll('[data-folder-nav]').forEach((btn) => {
        btn.addEventListener('click', () => app.navigate('library', { folder_id: Number(btn.dataset.folderNav) }));
      });
    } catch (_) {}
  },

  async navigate(route, params = {}, { pushHistory = true } = {}) {
    if (pushHistory && app.currentRoute && (app.currentRoute !== route || JSON.stringify(app.currentParams) !== JSON.stringify(params || {}))) {
      app.history.push({ route: app.currentRoute, params: app.currentParams });
      if (app.history.length > 30) app.history.shift();
    }
    app.updateBackButton();
    app.runCleanups();
    app.currentRoute = route;
    app.currentParams = params || {};
    document.getElementById('sidebar')?.classList.remove('open');

    document.querySelectorAll('.nav-item[data-route], .btab[data-route]').forEach((b) => {
      b.classList.toggle('active', b.dataset.route === route);
    });

    mainEl.innerHTML = `<div class="skeleton-stack"><div class="skeleton" style="height:170px; border-radius:18px"></div><div class="skeleton" style="height:76px; border-radius:12px"></div></div>`;

    try {
      if (route === 'dashboard') {
        await renderDashboard(mainEl, app);
      } else if (route === 'library') {
        await renderLibrary(mainEl, app, params);
      } else if (route === 'set') {
        await renderSetDetail(mainEl, app, params);
      } else if (route === 'create-set') {
        await renderEditor(mainEl, app, { diagram: false });
      } else if (route === 'create-diagram') {
        await renderEditor(mainEl, app, { diagram: true });
      } else if (route === 'edit-set') {
        await renderEditor(mainEl, app, { id: params.id });
      } else if (route === 'importer') {
        await renderImporter(mainEl, app);
      } else if (route === 'b2') {
        await renderB2Hub(mainEl, app);
      } else if (route === 'delf') {
        await renderDelfHub(mainEl, app);
      } else if (route === 'dele') {
        await renderDeleHub(mainEl, app);
      } else if (route === 'cnavt') {
        await renderCnavtHub(mainEl, app);
      } else if (route === 'diagnostic') {
        await renderDiagnosticView(mainEl, app, params);
      } else if (route === 'listening') {
        await renderListeningView(mainEl, app, params);
      } else if (route === 'settings') {
        await renderSettings(mainEl, app);
      } else if (route === 'srs') {
        const due = await api.getDueCards(params);
        renderFlashcardsMode(mainEl, app, { id: params.set_id || 0, title: 'Repaso diario global' }, { isSrs: true, dueCards: due.cards });
      } else if (route === 'study') {
        const set = params.combinedSet || (await api.getSet(Number(params.setId)));
        const mode = params.mode || 'flashcards';
        if (mode === 'flashcards') renderFlashcardsMode(mainEl, app, set, { isSrs: false });
        else if (mode === 'srs') {
          const due = set.id ? await api.getDueCards({ set_id: set.id }) : { cards: set.cards };
          renderFlashcardsMode(mainEl, app, set, { isSrs: true, dueCards: due.cards });
        } else if (mode === 'learn') renderLearnMode(mainEl, app, set);
        else if (mode === 'write') renderWriteSpellMode(mainEl, app, set, { isSpell: false });
        else if (mode === 'spell') renderWriteSpellMode(mainEl, app, set, { isSpell: true });
        else if (mode === 'test') renderTestMode(mainEl, app, set);
        else if (mode === 'match') renderMatchMode(mainEl, app, set);
        else if (mode === 'blast') renderBlastMode(mainEl, app, set);
        else if (mode === 'blocks') renderBlocksMode(mainEl, app, set);
        else if (mode === 'gravity') renderGravityMode(mainEl, app, set);
        else if (mode === 'diagram') renderDiagramStudy(mainEl, app, set);
      }
    } catch (err) {
      mainEl.innerHTML = `<div class="card"><h3>Error cargando vista</h3><p class="muted">${escapeHtml(err.message)}</p></div>`;
    }
  },
};

// Theme helpers
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#09090d' : '#f7f8fa');
  const btn = document.getElementById('btnThemeToggle');
  if (btn) btn.innerHTML = theme === 'dark' ? icon('sun', 16) : icon('moon', 16);
}

// New Folder Modal
function openNewFolderModal() {
  app.openModal(
    'Nueva Carpeta',
    `
    <form id="nfForm" class="stack">
      <div>
        <label class="field-label">Nombre</label>
        <input class="input" id="nfName" required placeholder="Ej: Francés B1, Inglés Verbos..." />
      </div>
      <div>
        <label class="field-label">Descripción (opcional)</label>
        <input class="input" id="nfDesc" placeholder="Temario o nivel" />
      </div>
      <div>
        <label class="field-label">Color</label>
        <input type="color" id="nfColor" value="#4255FF" style="width:64px; height:36px; border:0; background:transparent" />
      </div>
      <button class="btn btn-primary" type="submit">Crear carpeta</button>
    </form>`
  );
  document.getElementById('nfForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('nfName').value.trim();
    if (!name) return;
    await api.createFolder({
      name,
      description: document.getElementById('nfDesc').value.trim(),
      color: document.getElementById('nfColor').value,
    });
    app.closeModal();
    showToast('Carpeta creada', 'ok');
    await app.refreshSidebar();
  });
}

function openShortcutsModal() {
  app.openModal(
    '⌨️ Atajos de Teclado',
    `
    <div class="stack small">
      <div class="between"><span>Voltear tarjeta (Flashcards / SRS)</span><code>Espacio / ↑ / ↓</code></div>
      <div class="between"><span>Tarjeta anterior / siguiente</span><code>← / →</code></div>
      <div class="between"><span>Calificar recuerdo en SRS</span><code>1 · 2 · 3 · 4</code></div>
      <div class="between"><span>Flashcards: Todavía aprendiendo / Lo sé</span><code>1 / 2</code></div>
      <div class="between"><span>Responder opción múltiple en Learn</span><code>1 · 2 · 3 · 4</code></div>
      <div class="between"><span>Repetir pronunciación de audio</span><code>R</code></div>
      <div class="between"><span>Marcar / quitar estrella ⭐</span><code>S</code></div>
      <div class="between"><span>Confirmar / continuar pregunta</span><code>Enter</code></div>
      <div class="between"><span>Abrir paleta de comandos</span><code>Ctrl+K / Cmd+K</code></div>
      <div class="between"><span>Colapsar / expandir barra lateral</span><code>Ctrl+B / Cmd+B</code></div>
      <div class="between"><span>Volver a la página anterior</span><code>Alt + ←</code></div>
      <div class="between"><span>Abrir esta ayuda</span><code>?</code></div>
    </div>`
  );
}

function openLearningLangsModal() {
  const curUi = app.settings.ui_lang || 'es';
  const curLearn = new Set(app.settings.learning_langs || ['en', 'fr', 'es', 'nl']);
  const fr = curUi === 'fr';
  const en = curUi === 'en';
  const nl = curUi === 'nl';

  const title = fr
    ? '🎯 Choisissez votre langue et les langues à apprendre'
    : en
    ? '🎯 Choose your language & languages to learn'
    : nl
    ? '🎯 Kies jouw taal en de talen die je wilt leren'
    : '🎯 Elige tu idioma y qué idiomas quieres aprender';

  const sub = fr
    ? 'L’application affichera uniquement les examens, dossiers et révisions SRS des langues sélectionnées.'
    : en
    ? 'The app will only show exams, folders, and SRS reviews for the languages you select.'
    : nl
    ? 'De app toont alleen examens, mappen en SRS-herhalingen voor de gekozen talen.'
    : 'La app mostrará solo los exámenes, carpetas y repasos SRS de los idiomas que selecciones.';

  const options = [
    { code: 'en', flag: '🇬🇧', label: 'English — Cambridge B2 First (FCE)' },
    { code: 'fr', flag: '🇫🇷', label: 'Français — DELF B1' },
    { code: 'es', flag: '🇪🇸', label: 'Español — DELE C1 (Cervantes)' },
    { code: 'nl', flag: '🇳🇱', label: 'Nederlands — CNaVT C1 (EDUP)' },
  ];

  app.openModal(
    title,
    `
    <form id="llForm" class="stack">
      <p class="small muted" style="margin:0">${sub}</p>
      <div>
        <label class="field-label">🌐 ${fr ? 'Votre langue de base (interface)' : en ? 'Your base language (interface)' : nl ? 'Jouw basistaal (interface)' : 'Tu idioma base (interfaz)'}</label>
        <select class="select" id="llUiLang">
          <option value="es" ${curUi === 'es' ? 'selected' : ''}>🇪🇸 Español</option>
          <option value="fr" ${curUi === 'fr' ? 'selected' : ''}>🇫🇷 Français</option>
          <option value="en" ${curUi === 'en' ? 'selected' : ''}>🇬🇧 English</option>
          <option value="nl" ${curUi === 'nl' ? 'selected' : ''}>🇳🇱 Nederlands</option>
        </select>
      </div>
      <div>
        <label class="field-label">📚 ${fr ? 'Langues que vous souhaitez apprendre' : en ? 'Languages you want to learn' : nl ? 'Talen die je wilt leren' : 'Idiomas que quieres aprender'}</label>
        <div class="stack" style="gap:8px">
          ${options
            .map(
              (o) => `
            <label class="card row" style="padding:12px 14px; cursor:pointer; box-shadow:none">
              <input type="checkbox" name="llLang" value="${o.code}" ${curLearn.has(o.code) ? 'checked' : ''} style="width:18px; height:18px" />
              <span style="font-size:18px">${o.flag}</span>
              <span style="font-weight:700">${o.label}</span>
            </label>`
            )
            .join('')}
        </div>
      </div>
      <button class="btn btn-primary btn-lg" type="submit">${fr ? '✅ Enregistrer et commencer' : en ? '✅ Save & Start' : nl ? '✅ Opslaan en starten' : '✅ Guardar y empezar'}</button>
    </form>`
  );

  document.getElementById('llForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const chosen = [...document.querySelectorAll('input[name="llLang"]:checked')].map((el) => el.value);
    if (!chosen.length) return showToast('Selecciona al menos un idioma', 'err');
    const uiLang = document.getElementById('llUiLang').value;
    setUiLang(uiLang);
    app.settings = await api.updateSettings({
      ui_lang: uiLang,
      learning_langs: chosen,
      onboarding_done: true,
    });
    app.closeModal();
    await app.refreshSidebar();
    await app.navigate('diagnostic', { fromOnboarding: true }, { pushHistory: false });
  });
}

// Sidebar collapse (248px <-> 68px icon-only) with localStorage persistence
const SIDEBAR_COLLAPSE_KEY = 'linguaquiz_sidebar_collapsed';
function applySidebarCollapsed(collapsed) {
  const sb = document.getElementById('sidebar');
  const btn = document.getElementById('btnCollapseSidebar');
  if (!sb) return;
  sb.classList.toggle('collapsed', collapsed);
  if (btn) {
    btn.innerHTML = icon('panelLeft', 16);
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.title = collapsed ? 'Expandir barra lateral (Ctrl+B)' : 'Colapsar barra lateral (Ctrl+B)';
  }
  try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, collapsed ? '1' : '0'); } catch (_) {}
}

function toggleSidebarCollapse() {
  const sb = document.getElementById('sidebar');
  if (!sb) return;
  applySidebarCollapsed(!sb.classList.contains('collapsed'));
}

async function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  app.settings = await api.updateSettings({ theme: next });
}

const cmdPalette = initCommandPalette(app, {
  openLearningLangsModal,
  openShortcutsModal,
  toggleSidebarCollapse,
  toggleTheme,
});

// Wire shell UI
const brandEl = document.getElementById('brandHome');
brandEl.addEventListener('click', () => app.navigate('dashboard'));
brandEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); app.navigate('dashboard'); }
});
document.getElementById('btnCollapseSidebar')?.addEventListener('click', toggleSidebarCollapse);
document.getElementById('btnOpenCmdK')?.addEventListener('click', () => cmdPalette.open());
document.getElementById('btnNavBack')?.addEventListener('click', () => app.goBack());
document.getElementById('btnLearningLangs')?.addEventListener('click', openLearningLangsModal);
document.querySelectorAll('.nav-item[data-route], .btab[data-route]').forEach((btn) => {
  btn.addEventListener('click', () => app.navigate(btn.dataset.route));
});

// Compact Bottom Tab "Exámenes & Más" -> opens ergonomic iPadOS Bottom Sheet
document.getElementById('btabExams')?.addEventListener('click', () => {
  const learning = new Set((app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase()));
  const exams = [
    learning.has('en') && { route: 'b2', label: 'Cambridge B2 First', badge: 'EN' },
    learning.has('fr') && { route: 'delf', label: 'DELF B1', badge: 'FR' },
    learning.has('es') && { route: 'dele', label: 'DELE C1', badge: 'ES' },
    learning.has('nl') && { route: 'cnavt', label: 'CNaVT C1 (EDUP)', badge: 'NL' },
  ].filter(Boolean);

  app.openModal(
    'Exámenes y Herramientas',
    `<div class="clean-list">
      ${exams
        .map(
          (e) => `<button type="button" class="clean-row clickable" data-sheet-nav="${e.route}" style="width:100%; border:0; background:transparent; text-align:left">
            <span class="lang-pill-circle">${e.badge}</span>
            <span style="flex:1; font-weight:700">${e.label}</span>
            <span class="badge">${e.badge}</span>
          </button>`
        )
        .join('')}
      <button type="button" class="clean-row clickable" data-sheet-nav="diagnostic" style="width:100%; border:0; background:transparent; text-align:left">
        <span class="lang-pill-circle warn">${icon('flask', 15)}</span>
        <span style="flex:1; font-weight:700">Test de Nivel Previo</span>
      </button>
      <button type="button" class="clean-row clickable" data-sheet-nav="importer" style="width:100%; border:0; background:transparent; text-align:left">
        <span class="lang-pill-circle">${icon('import', 15)}</span>
        <span style="flex:1; font-weight:700">Importar Apuntes</span>
      </button>
      <button type="button" class="clean-row clickable" id="sheetPickLangs" style="width:100%; border:0; background:transparent; text-align:left">
        <span class="lang-pill-circle ok">${icon('globe', 15)}</span>
        <span style="flex:1; font-weight:700">Idiomas que aprendo</span>
      </button>
      <button type="button" class="clean-row clickable" data-sheet-nav="settings" style="width:100%; border:0; background:transparent; text-align:left">
        <span class="lang-pill-circle">${icon('settings', 15)}</span>
        <span style="flex:1; font-weight:700">Ajustes, Voces y Backup</span>
      </button>
    </div>`
  );

  modalBody.querySelectorAll('[data-sheet-nav]').forEach((b) => {
    b.addEventListener('click', () => {
      const r = b.dataset.sheetNav;
      app.closeModal();
      app.navigate(r);
    });
  });
  modalBody.querySelector('#sheetPickLangs')?.addEventListener('click', () => {
    app.closeModal();
    openLearningLangsModal();
  });
});

// Swipe-down gesture to dismiss iPadOS Bottom Sheet
(() => {
  const card = document.getElementById('modalCard');
  if (!card) return;
  let startY = 0;
  card.addEventListener('touchstart', (e) => {
    if (card.scrollTop <= 0) startY = e.touches[0].clientY;
    else startY = 0;
  }, { passive: true });
  card.addEventListener('touchend', (e) => {
    if (!startY) return;
    const dy = e.changedTouches[0].clientY - startY;
    startY = 0;
    if (dy > 75) app.closeModal();
  }, { passive: true });
})();

// iOS/iPadOS Bottom Tab Bar shrink on scroll-down, expand on scroll-up
(() => {
  const bar = document.getElementById('bottomTabBar');
  if (!bar) return;
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > lastY + 18 && y > 80) bar.classList.add('shrunk');
    else if (y < lastY - 10 || y <= 40) bar.classList.remove('shrunk');
    lastY = y;
  }, { passive: true });
})();

document.getElementById('btnQuickImport')?.addEventListener('click', () => app.navigate('importer'));
document.getElementById('btnNewFolderSidebar')?.addEventListener('click', openNewFolderModal);
document.getElementById('btnShortcuts')?.addEventListener('click', openShortcutsModal);
document.getElementById('modalClose')?.addEventListener('click', app.closeModal);
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) app.closeModal();
});
document.getElementById('btnToggleSidebar')?.addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

document.getElementById('btnThemeToggle').addEventListener('click', toggleTheme);

document.getElementById('uiLangSelect')?.addEventListener('change', async (e) => {
  const lang = e.target.value;
  setUiLang(lang);
  app.settings = await api.updateSettings({ ui_lang: lang });
  // Re-render current route & params in the newly selected UI language (including study sets!)
  await app.navigate(app.currentRoute, app.currentParams, { pushHistory: false });
});

let searchDebounce = null;
document.getElementById('globalSearch').addEventListener('input', (e) => {
  clearTimeout(searchDebounce);
  const q = e.target.value.trim();
  searchDebounce = setTimeout(() => {
    app.navigate('library', { q });
  }, 260);
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (cmdPalette.isOpen()) cmdPalette.close();
    else cmdPalette.open();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    toggleSidebarCollapse();
    return;
  }
  if (e.altKey && e.key === 'ArrowLeft') {
    e.preventDefault();
    app.goBack();
    return;
  }
  if (e.key === '?' && !e.target.matches('input, textarea, [contenteditable="true"]') && !cmdPalette.isOpen()) {
    openShortcutsModal();
  } else if (e.key === 'Escape' && !modalBackdrop.hidden) {
    app.closeModal();
  }
});

// Boot + Offline PWA Service Worker registration
async function boot() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  try {
    if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1') {
      applySidebarCollapsed(true);
    }
  } catch (_) {}
  app.settings = await api.getSettings();
  applyTheme(app.settings.theme || 'dark');
  setUiLang(app.settings.ui_lang || 'es');
  await app.refreshSidebar();
  await app.navigate('dashboard', {}, { pushHistory: false });
  if (!app.settings.onboarding_done) {
    openLearningLangsModal();
  }
}

boot();
