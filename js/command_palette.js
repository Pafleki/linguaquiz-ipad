// Command Palette (Ctrl+K / Cmd+K) following laptop-desktop-ui 2026 standard:
// 1) Grouped results (Navigation, Quick Actions, Official Exams, Study Sets)
// 2) Clear shortcut hints per row
// 3) Instant keyboard navigation (ArrowUp / ArrowDown / Enter / Esc)
// 4) Informative empty state with immediate fallback actions

import { api, escapeHtml, langLabel } from './api.js';
import { getUiLang, t } from './i18n.js';
import { icon } from './icons.js';

function cmdCopy() {
  const ui = getUiLang();
  if (ui === 'fr') {
    return {
      placeholder: 'Tapez une commande, un examen ou le nom d’une liste...',
      gNav: 'Navigation',
      gActions: 'Actions rapides',
      gExams: 'Examens officiels',
      gSets: 'Listes d’étude',
      emptyTitle: 'Aucun résultat trouvé',
      emptySub: 'Essayez un autre mot-clé ou lancez une action rapide :',
      searchLib: 'Rechercher dans la bibliothèque',
      createSet: 'Créer une nouvelle liste',
      toggleSidebar: 'Réduire / agrandir la barre latérale',
      toggleTheme: 'Changer le thème (Sombre / Clair)',
      chooseLangs: 'Choisir les langues à apprendre',
      diagTest: 'Test de niveau précédent',
      shortcuts: 'Raccourcis clavier',
      goBack: 'Revenir à la page précédente',
    };
  }
  if (ui === 'en') {
    return {
      placeholder: 'Type a command, exam, or study set name...',
      gNav: 'Navigation',
      gActions: 'Quick Actions',
      gExams: 'Official Exams',
      gSets: 'Study Sets',
      emptyTitle: 'No matching commands or sets',
      emptySub: 'Try another keyword or run a fallback action:',
      searchLib: 'Search in Library',
      createSet: 'Create new study set',
      toggleSidebar: 'Toggle compact sidebar',
      toggleTheme: 'Toggle Dark / Light theme',
      chooseLangs: 'Choose languages to learn',
      diagTest: 'Previous-level diagnostic test',
      shortcuts: 'Keyboard shortcuts',
      goBack: 'Go back to previous view',
    };
  }
  if (ui === 'nl') {
    return {
      placeholder: 'Typ een commando, examen of setnaam...',
      gNav: 'Navigatie',
      gActions: 'Snelle acties',
      gExams: 'Officiële examens',
      gSets: 'Studiesets',
      emptyTitle: 'Geen resultaten gevonden',
      emptySub: 'Probeer een ander trefwoord of kies een actie:',
      searchLib: 'Zoek in bibliotheek',
      createSet: 'Nieuwe set maken',
      toggleSidebar: 'Zijbalk in-/uitklappen',
      toggleTheme: 'Donker / licht thema wisselen',
      chooseLangs: 'Kies talen om te leren',
      diagTest: 'Diagnostische niveautest',
      shortcuts: 'Sneltoetsen',
      goBack: 'Ga terug naar vorige pagina',
    };
  }
  return {
    placeholder: 'Escribe un comando, examen o nombre de set...',
    gNav: 'Navegación',
    gActions: 'Acciones rápidas',
    gExams: 'Exámenes oficiales',
    gSets: 'Tus sets de estudio',
    emptyTitle: 'Sin resultados para tu búsqueda',
    emptySub: 'Prueba con otra palabra o elige una acción rápida:',
    searchLib: 'Buscar en la Biblioteca',
    createSet: 'Crear nuevo set',
    toggleSidebar: 'Colapsar / expandir barra lateral',
    toggleTheme: 'Cambiar tema Oscuro / Claro',
    chooseLangs: 'Elegir idiomas que quiero aprender',
    diagTest: 'Test de Nivel Previo (Diagnóstico)',
    shortcuts: 'Ver atajos de teclado',
    goBack: 'Volver a la página anterior',
  };
}

export function initCommandPalette(app, helpers) {
  const backdrop = document.getElementById('cmdkBackdrop');
  const input = document.getElementById('cmdkInput');
  const listEl = document.getElementById('cmdkList');
  if (!backdrop || !input || !listEl) return { open: () => {}, close: () => {}, isOpen: () => false };

  let cachedSets = [];
  let flatItems = [];
  let activeIdx = 0;
  let lastFocused = null;

  function isOpen() {
    return !backdrop.hidden;
  }

  function buildCommands(query) {
    const c = cmdCopy();
    const q = (query || '').trim().toLowerCase();
    const learning = new Set(
      (app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase())
    );

    const groups = [];

    const navItems = [
      { icon: icon('home', 15), label: t('navHome'), sub: 'Dashboard', hint: '', run: () => app.navigate('dashboard') },
      { icon: icon('brain', 15), label: t('navSrs'), sub: 'SRS SM-2', hint: '', run: () => app.navigate('srs') },
      { icon: icon('library', 15), label: t('navLibrary'), sub: '', hint: '', run: () => app.navigate('library') },
      { icon: icon('headphones', 15), label: 'Listening Examen (2 voces)', sub: 'EN / FR / ES / NL', hint: '', run: () => app.navigate('listening') },
      { icon: icon('import', 15), label: t('navImport'), sub: 'Quizlet / PDF / Word / Anki', hint: '', run: () => app.navigate('importer') },
      { icon: icon('settings', 15), label: t('navSettings'), sub: 'TTS / Backup', hint: '', run: () => app.navigate('settings') },
    ];

    const examItems = [
      learning.has('en') && { icon: icon('grad', 15), label: 'Cambridge B2 First', sub: 'English B2', hint: 'EN', run: () => app.navigate('b2') },
      learning.has('fr') && { icon: icon('grad', 15), label: 'DELF B1', sub: 'Français B1', hint: 'FR', run: () => app.navigate('delf') },
      learning.has('es') && { icon: icon('grad', 15), label: 'DELE C1', sub: 'Español C1', hint: 'ES', run: () => app.navigate('dele') },
      learning.has('nl') && { icon: icon('grad', 15), label: 'CNaVT C1 (EDUP)', sub: 'Nederlands C1', hint: 'NL', run: () => app.navigate('cnavt') },
    ].filter(Boolean);

    const actionItems = [
      { icon: icon('flask', 15), label: c.diagTest, sub: 'Planning SRS', hint: '', run: () => app.navigate('diagnostic') },
      { icon: icon('plus', 15), label: c.createSet, sub: '', hint: '', run: () => app.navigate('create-set') },
      { icon: icon('map', 15), label: t('navNewDiagram'), sub: '', hint: '', run: () => app.navigate('create-diagram') },
      { icon: icon('globe', 15), label: c.chooseLangs, sub: '', hint: '', run: () => helpers.openLearningLangsModal() },
      { icon: icon('panelLeft', 15), label: c.toggleSidebar, sub: '', hint: 'Ctrl+B', run: () => helpers.toggleSidebarCollapse() },
      { icon: icon('sun', 15), label: c.toggleTheme, sub: '', hint: '', run: () => helpers.toggleTheme() },
      { icon: icon('arrowLeft', 15), label: c.goBack, sub: '', hint: 'Alt+←', run: () => app.goBack() },
      { icon: icon('keyboard', 15), label: c.shortcuts, sub: '', hint: '?', run: () => helpers.openShortcutsModal() },
    ];

    const setItems = cachedSets
      .filter((s) => {
        const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
        return !['en', 'fr', 'es', 'nl'].includes(code) || learning.has(code);
      })
      .map((s) => ({
        icon: s.set_type === 'diagram' ? icon('map', 15) : icon('cards', 15),
        label: s.title,
        sub: `${langLabel(s.term_lang)} · ${s.card_count} cards`,
        hint: `${s.memory_score}%`,
        run: () => app.navigate('set', { id: s.id }),
      }));

    const matches = (item) => {
      if (!q) return true;
      const hay = `${item.label} ${item.sub || ''} ${item.hint || ''}`.toLowerCase();
      return hay.includes(q);
    };

    const filteredNav = navItems.filter(matches);
    const filteredExams = examItems.filter(matches);
    const filteredActions = actionItems.filter(matches);
    const filteredSets = setItems.filter(matches).slice(0, q ? 12 : 6);

    if (filteredNav.length) groups.push({ title: c.gNav, items: filteredNav });
    if (filteredExams.length) groups.push({ title: c.gExams, items: filteredExams });
    if (filteredActions.length) groups.push({ title: c.gActions, items: filteredActions });
    if (filteredSets.length) groups.push({ title: c.gSets, items: filteredSets });

    return groups;
  }

  function render() {
    const c = cmdCopy();
    input.placeholder = c.placeholder;
    const query = input.value;
    const groups = buildCommands(query);
    flatItems = [];

    if (!groups.length) {
      listEl.innerHTML = `
        <div class="cmdk-empty">
          <div style="font-size:26px; margin-bottom:6px">🔎</div>
          <div style="font-weight:700; color:var(--text)">${escapeHtml(c.emptyTitle)}</div>
          <div class="small muted" style="margin-top:4px">${escapeHtml(c.emptySub)}</div>
          <div class="row-wrap mt-12" style="justify-content:center">
            <button type="button" class="btn btn-sm btn-primary" id="cmdkFallbackSearch">📚 ${escapeHtml(c.searchLib)}</button>
            <button type="button" class="btn btn-sm" id="cmdkFallbackCreate">➕ ${escapeHtml(c.createSet)}</button>
          </div>
        </div>
      `;
      listEl.querySelector('#cmdkFallbackSearch')?.addEventListener('click', () => {
        const q = input.value.trim();
        close();
        app.navigate('library', { q });
      });
      listEl.querySelector('#cmdkFallbackCreate')?.addEventListener('click', () => {
        close();
        app.navigate('create-set');
      });
      return;
    }

    let html = '';
    groups.forEach((g) => {
      html += `<div class="cmdk-group-title">${escapeHtml(g.title)}</div>`;
      g.items.forEach((item) => {
        const idx = flatItems.length;
        flatItems.push(item);
        const active = idx === activeIdx;
        html += `
          <button type="button" class="cmdk-item ${active ? 'active' : ''}" role="option" aria-selected="${active}" data-cmdk-idx="${idx}">
            <span aria-hidden="true">${item.icon}</span>
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(item.label)}</span>
            ${item.sub ? `<span class="cmdk-item-sub">${escapeHtml(item.sub)}</span>` : ''}
            <span class="cmdk-item-right">
              ${item.hint ? `<span class="kbd-hint">${escapeHtml(item.hint)}</span>` : ''}
            </span>
          </button>`;
      });
    });

    listEl.innerHTML = html;
    listEl.querySelectorAll('[data-cmdk-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cmdkIdx);
        execute(idx);
      });
    });

    const activeEl = listEl.querySelector('.cmdk-item.active');
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function execute(idx) {
    const item = flatItems[idx];
    if (!item) return;
    close();
    item.run();
  }

  async function open() {
    lastFocused = document.activeElement;
    backdrop.hidden = false;
    input.value = '';
    activeIdx = 0;
    render();
    setTimeout(() => input.focus(), 10);
    try {
      const res = await api.listSets();
      cachedSets = res.sets || [];
      if (isOpen()) render();
    } catch (_) {}
  }

  function close() {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus(); } catch (_) {}
    }
  }

  input.addEventListener('input', () => {
    activeIdx = 0;
    render();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length) {
        activeIdx = (activeIdx + 1) % flatItems.length;
        render();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length) {
        activeIdx = (activeIdx - 1 + flatItems.length) % flatItems.length;
        render();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(activeIdx);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  return { open, close, isOpen };
}
