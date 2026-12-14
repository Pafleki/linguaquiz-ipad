// Modes 7, 8, 9, 10: Match (Combinar), Blast (Arcade), Blocks (8x8 Puzzle), Gravity (Classic Typing)

import { api, escapeHtml, showToast } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { gradeAnswer } from '../grading.js';
import { t } from '../i18n.js';

function formatMatchTileHtml(text) {
  const raw = String(text || '');
  // If formatted as "direct translation — explanation", show translation bold on top and explanation smaller below
  const dashIdx = raw.indexOf(' — ');
  if (dashIdx > 0 && dashIdx < 55) {
    const main = raw.slice(0, dashIdx).trim();
    const sub = raw.slice(dashIdx + 3).trim();
    return `<div><div style="font-weight:800; font-size:15.5px">${escapeHtml(main)}</div><div class="small muted" style="font-weight:500; font-size:12px; margin-top:4px; line-height:1.3">${escapeHtml(sub)}</div></div>`;
  }
  // If formatted with parenthetical explanation "translation (explanation)", show translation bold first
  const m = raw.match(/^([^()]{2,60})\s*\(([^()]+)\)\s*$/);
  if (m) {
    return `<div><div style="font-weight:800; font-size:15.5px">${escapeHtml(m[1].trim())}</div><div class="small muted" style="font-weight:500; font-size:12px; margin-top:4px; line-height:1.3">(${escapeHtml(m[2].trim())})</div></div>`;
  }
  return escapeHtml(raw);
}

// ==================== 7. MATCH (COMBINAR) ====================
export function renderMatchMode(container, app, set) {
  const allCards = (set.cards || []).slice();
  const pairCount = Math.min(8, Math.max(2, allCards.length));
  let tiles = [];
  let selected = null;
  let matchedPairs = 0;
  let penaltySec = 0;
  let startTs = 0;
  let timerId = null;

  function start() {
    const chosen = allCards.slice().sort(() => Math.random() - 0.5).slice(0, pairCount);
    tiles = [];
    chosen.forEach((c) => {
      tiles.push({ uid: `t-${c.id}`, cardId: c.id, text: c.term, matched: false });
      tiles.push({ uid: `d-${c.id}`, cardId: c.id, text: c.definition, matched: false });
    });
    tiles.sort(() => Math.random() - 0.5);
    selected = null;
    matchedPairs = 0;
    penaltySec = 0;
    startTs = performance.now();
    clearInterval(timerId);
    timerId = setInterval(() => {
      const el = container.querySelector('#matchClock');
      if (el) el.textContent = `${(((performance.now() - startTs) / 1000) + penaltySec).toFixed(1)}s`;
    }, 100);
    draw();
  }

  async function finish() {
    clearInterval(timerId);
    const totalSec = Number((((performance.now() - startTs) / 1000) + penaltySec).toFixed(1));
    await api.recordSession({
      set_id: set.id || null,
      mode: 'match',
      cards_reviewed: pairCount,
      correct_count: pairCount,
      score: totalSec,
      duration_sec: Math.round(totalSec),
    });
    const scores = set.id ? await api.getHighScores(set.id) : { match: [] };
    container.innerHTML = `
      <div class="card" style="max-width:560px; margin:32px auto; text-align:center; padding:34px">
        <div style="font-size:48px">⏱️</div>
        <h1 class="mt-12">¡Completado en ${totalSec}s!</h1>
        <p class="muted mt-12">Penalización por fallos: +${penaltySec}s</p>
        ${
          scores.match?.length
            ? `<div class="mt-12"><strong>🏆 Tus mejores tiempos:</strong> ${scores.match.slice(0, 5).map((s) => `<span class="badge">${s.score}s</span>`).join(' ')}</div>`
            : ''
        }
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="mAgain">🔄 Jugar otra vez</button>
          <button class="btn" id="mBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#mAgain').addEventListener('click', start);
    container.querySelector('#mBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
  }

  function draw() {
    container.innerHTML = `
      <div class="between row-wrap">
        <div class="row">
          <button class="btn btn-sm" id="mExit">${t('exit')}</button>
          <h3>⏱️ ${t('modeMatch')} — ${escapeHtml(set.title)}</h3>
        </div>
        <div class="row">
          <span class="badge badge-accent" id="matchClock" style="font-size:16px; padding:6px 14px">0.0s</span>
          <span class="badge">${matchedPairs}/${pairCount}</span>
          ${penaltySec > 0 ? `<span class="badge badge-danger">+${penaltySec}s</span>` : ''}
        </div>
      </div>
      <div class="match-grid">
        ${tiles
          .map(
            (tile, i) => `<div class="match-tile ${tile.matched ? 'matched' : ''} ${selected === i ? 'selected' : ''}" data-ti="${i}">${formatMatchTileHtml(tile.text)}</div>`
          )
          .join('')}
      </div>
    `;

    container.querySelector('#mExit').addEventListener('click', () => {
      clearInterval(timerId);
      app.navigate('set', { id: set.id });
    });

    container.querySelectorAll('[data-ti]').forEach((el) => {
      el.addEventListener('click', () => {
        const i = Number(el.dataset.ti);
        if (tiles[i].matched || selected === i) return;
        if (selected === null) {
          selected = i;
          el.classList.add('selected');
        } else {
          const prev = selected;
          selected = null;
          if (tiles[prev].cardId === tiles[i].cardId) {
            tiles[prev].matched = true;
            tiles[i].matched = true;
            matchedPairs++;
            if (matchedPairs >= pairCount) return finish();
            draw();
          } else {
            penaltySec += 3;
            showToast('⏱️ +3s', 'err');
            el.classList.add('wrong');
            const prevEl = container.querySelector(`[data-ti="${prev}"]`);
            prevEl?.classList.remove('selected');
            prevEl?.classList.add('wrong');
            setTimeout(() => {
              el.classList.remove('wrong');
              prevEl?.classList.remove('wrong');
            }, 350);
          }
        }
      });
    });
  }

  app.registerCleanup(() => clearInterval(timerId));
  start();
}

// ==================== 8. BLAST (ARCADE ESPACIAL) ====================
export function renderBlastMode(container, app, set) {
  const cards = (set.cards || []).slice();
  let score = 0;
  let combo = 0;
  let timeLeft = 45;
  let currentTarget = null;
  let asteroids = [];
  let rafId = null;
  let secTimer = null;
  let running = true;

  function pickWave() {
    currentTarget = cards[Math.floor(Math.random() * cards.length)];
    const distractors = cards
      .filter((c) => c.id !== currentTarget.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(5, cards.length - 1));
    const items = [currentTarget, ...distractors].sort(() => Math.random() - 0.5);
    asteroids = items.map((c, idx) => ({
      card: c,
      x: 40 + (idx % 3) * 230 + Math.random() * 60,
      y: 45 + Math.floor(idx / 3) * 160 + Math.random() * 40,
      vx: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.1),
      vy: (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.9),
    }));
    const promptEl = container.querySelector('#blastPrompt');
    if (promptEl) promptEl.textContent = currentTarget.definition;
    renderAsteroids();
  }

  function renderAsteroids() {
    const arena = container.querySelector('#blastArena');
    if (!arena) return;
    arena.innerHTML = '';
    asteroids.forEach((a) => {
      const btn = document.createElement('button');
      btn.className = 'asteroid';
      btn.textContent = a.card.term;
      btn.style.left = `${a.x}px`;
      btn.style.top = `${a.y}px`;
      btn.addEventListener('click', () => {
        if (!running) return;
        if (a.card.id === currentTarget.id) {
          combo++;
          score += 100 + combo * 20;
          updateHud();
          pickWave();
        } else {
          combo = 0;
          score = Math.max(0, score - 30);
          btn.classList.add('red');
          updateHud();
        }
      });
      a.el = btn;
      arena.appendChild(btn);
    });
  }

  function updateHud() {
    const s = container.querySelector('#blastScore');
    const c = container.querySelector('#blastCombo');
    const t = container.querySelector('#blastTime');
    if (s) s.textContent = score;
    if (c) c.textContent = `x${Math.max(1, combo)}`;
    if (t) t.textContent = `${timeLeft}s`;
  }

  function loop() {
    if (!running) return;
    const arena = container.querySelector('#blastArena');
    if (arena) {
      const w = arena.clientWidth - 150;
      const h = arena.clientHeight - 50;
      for (const a of asteroids) {
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 10 || a.x > Math.max(40, w)) a.vx *= -1;
        if (a.y < 10 || a.y > Math.max(40, h)) a.vy *= -1;
        if (a.el) {
          a.el.style.left = `${a.x}px`;
          a.el.style.top = `${a.y}px`;
        }
      }
    }
    rafId = requestAnimationFrame(loop);
  }

  async function finish() {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(secTimer);
    await api.recordSession({
      set_id: set.id || null,
      mode: 'blast',
      cards_reviewed: Math.max(1, Math.round(score / 100)),
      correct_count: Math.max(0, Math.round(score / 100)),
      score,
      duration_sec: 45,
    });
    container.innerHTML = `
      <div class="card" style="max-width:540px; margin:32px auto; text-align:center; padding:34px">
        <div style="font-size:48px">🚀</div>
        <h1 class="mt-12">¡Fin de Blast!</h1>
        <p style="font-size:28px; font-weight:800; color:var(--success)" class="mt-12">${score} puntos</p>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="blReplay">🔄 Jugar otra vez</button>
          <button class="btn" id="blBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#blReplay').addEventListener('click', () => renderBlastMode(container, app, set));
    container.querySelector('#blBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
  }

  container.innerHTML = `
    <div class="between row-wrap" style="margin-bottom:12px">
      <div class="row">
        <button class="btn btn-sm" id="blExit">← Salir</button>
        <h3>🚀 Blast — ${escapeHtml(set.title)}</h3>
      </div>
      <div class="row">
        <span class="badge badge-success">Puntos: <strong id="blastScore">0</strong></span>
        <span class="badge badge-warning">Combo: <strong id="blastCombo">x1</strong></span>
        <span class="badge badge-accent">⏱️ <strong id="blastTime">45s</strong></span>
      </div>
    </div>
    <div class="card" style="text-align:center; margin-bottom:12px; padding:14px">
      <span class="small muted">Dispara al término correcto para:</span>
      <div id="blastPrompt" style="font-size:22px; font-weight:800; margin-top:4px">...</div>
    </div>
    <div class="arena-box" id="blastArena"></div>
  `;

  container.querySelector('#blExit').addEventListener('click', () => {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(secTimer);
    app.navigate('set', { id: set.id });
  });

  app.registerCleanup(() => {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(secTimer);
  });

  pickWave();
  loop();
  secTimer = setInterval(() => {
    timeLeft--;
    updateHud();
    if (timeLeft <= 0) finish();
  }, 1000);
}

// ==================== 9. BLOCKS (8x8 PUZZLE) ====================
const PIECE_SHAPES = [
  [[1]],
  [[1, 1]],
  [[1], [1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 1], [1, 1]],
  [[1, 0], [1, 1]],
  [[0, 1], [1, 1]],
  [[1, 1, 1], [0, 1, 0]],
];

export function renderBlocksMode(container, app, set) {
  const cards = (set.cards || []).slice();
  const SIZE = 8;
  let grid = Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
  let score = 0;
  let phase = 'quiz'; // 'quiz' (answer 3 cards to earn 3 pieces) | 'place'
  let quizRemaining = 3;
  let currentCard = null;
  let quizChoices = [];
  let pieces = [];
  let activePieceIdx = 0;
  let answeredTotal = 0;

  function nextQuizCard() {
    currentCard = cards[Math.floor(Math.random() * cards.length)];
    const dist = cards.filter((c) => c.id !== currentCard.id).sort(() => Math.random() - 0.5).slice(0, 3);
    quizChoices = [currentCard, ...dist].sort(() => Math.random() - 0.5);
  }

  function spawnPieces() {
    pieces = Array.from({ length: 3 }, () => ({
      shape: PIECE_SHAPES[Math.floor(Math.random() * PIECE_SHAPES.length)],
      used: false,
    }));
    activePieceIdx = 0;
    phase = 'place';
  }

  function canPlace(shape, r0, c0) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[0].length; c++) {
        if (!shape[r][c]) continue;
        const nr = r0 + r;
        const nc = c0 + c;
        if (nr >= SIZE || nc >= SIZE || grid[nr][nc]) return false;
      }
    }
    return true;
  }

  function anyMovePossible() {
    for (const p of pieces) {
      if (p.used) continue;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (canPlace(p.shape, r, c)) return true;
        }
      }
    }
    return false;
  }

  function placePiece(r0, c0) {
    const piece = pieces[activePieceIdx];
    if (!piece || piece.used || !canPlace(piece.shape, r0, c0)) return false;
    let placedCells = 0;
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[0].length; c++) {
        if (piece.shape[r][c]) {
          grid[r0 + r][c0 + c] = 1;
          placedCells++;
        }
      }
    }
    piece.used = true;
    score += placedCells * 10;

    // Clear full rows and columns
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < SIZE; r++) if (grid[r].every((v) => v === 1)) fullRows.push(r);
    for (let c = 0; c < SIZE; c++) if (grid.every((row) => row[c] === 1)) fullCols.push(c);
    fullRows.forEach((r) => grid[r].fill(0));
    fullCols.forEach((c) => grid.forEach((row) => (row[c] = 0)));
    const cleared = fullRows.length + fullCols.length;
    if (cleared) {
      score += cleared * 100;
      showToast(`¡${cleared} línea(s) completada(s)! +${cleared * 100} pts`, 'ok');
    }

    const nextIdx = pieces.findIndex((p) => !p.used);
    if (nextIdx === -1) {
      phase = 'quiz';
      quizRemaining = 3;
      nextQuizCard();
    } else {
      activePieceIdx = nextIdx;
      if (!anyMovePossible()) return gameOver();
    }
    draw();
    return true;
  }

  async function gameOver() {
    await api.recordSession({
      set_id: set.id || null,
      mode: 'blocks',
      cards_reviewed: answeredTotal,
      correct_count: answeredTotal,
      score,
      duration_sec: 60,
    });
    container.innerHTML = `
      <div class="card" style="max-width:520px; margin:32px auto; text-align:center; padding:34px">
        <div style="font-size:48px">🧱</div>
        <h1 class="mt-12">Sin movimientos — ¡Buena partida!</h1>
        <p style="font-size:28px; font-weight:800; color:var(--success)" class="mt-12">${score} puntos</p>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="bkAgain">🔄 Jugar otra vez</button>
          <button class="btn" id="bkBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#bkAgain').addEventListener('click', () => renderBlocksMode(container, app, set));
    container.querySelector('#bkBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
  }

  function draw() {
    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="row">
          <button class="btn btn-sm" id="bkExit">← Salir</button>
          <h3>🧱 Blocks — ${escapeHtml(set.title)}</h3>
        </div>
        <div class="row">
          <span class="badge badge-success" style="font-size:15px">Puntos: ${score}</span>
          <span class="badge">${phase === 'quiz' ? `Responde ${quizRemaining} para ganar bloques` : 'Coloca tus bloques en el tablero'}</span>
        </div>
      </div>

      <div class="blocks-layout">
        <div>
          <div class="blocks-board" id="bkBoard">
            ${grid
              .map((row, r) =>
                row.map((v, c) => `<div class="block-cell ${v ? 'filled' : ''}" data-r="${r}" data-c="${c}"></div>`).join('')
              )
              .join('')}
          </div>
          ${
            phase === 'place'
              ? `<div class="piece-tray" id="bkTray">
                   ${pieces
                     .map(
                       (p, pi) => `
                     <div class="piece-card ${pi === activePieceIdx ? 'active' : ''} ${p.used ? 'used' : ''}" data-pi="${pi}">
                       <div class="piece-mini" style="grid-template-columns:repeat(${p.shape[0].length}, 16px)">
                         ${p.shape.flat().map((on) => `<div class="piece-mini-cell ${on ? 'on' : ''}"></div>`).join('')}
                       </div>
                     </div>`
                     )
                     .join('')}
                 </div>`
              : ''
          }
        </div>

        <div class="card">
          ${
            phase === 'quiz'
              ? `
            <span class="badge badge-accent">Ronda de preguntas (${4 - quizRemaining}/3)</span>
            <h2 class="mt-12">${escapeHtml(currentCard.definition)}</h2>
            <div class="stack mt-12">
              ${quizChoices
                .map(
                  (ch, i) => `<button class="choice-btn" data-q="${i}"><span class="choice-num">${i + 1}</span><span>${escapeHtml(ch.term)}</span></button>`
                )
                .join('')}
            </div>`
              : `
            <h3>🎯 ¡Coloca tus piezas!</h3>
            <p class="muted small mt-12">Selecciona una pieza debajo del tablero y haz clic en una casilla del tablero 8×8 para colocarla. Completa filas o columnas enteras para sumar +100 puntos.</p>
            <button class="btn btn-sm btn-danger mt-20" id="bkFinishNow">Terminar y guardar puntuación</button>`
          }
        </div>
      </div>
    `;

    container.querySelector('#bkExit').addEventListener('click', () => app.navigate('set', { id: set.id }));
    container.querySelector('#bkFinishNow')?.addEventListener('click', gameOver);

    container.querySelectorAll('[data-q]').forEach((b) => {
      b.addEventListener('click', () => {
        const chosen = quizChoices[Number(b.dataset.q)];
        if (chosen.id === currentCard.id) {
          answeredTotal++;
          quizRemaining--;
          if (quizRemaining <= 0) spawnPieces();
          else nextQuizCard();
          draw();
        } else {
          b.classList.add('wrong');
          showToast(`Correcta: ${currentCard.term}`, 'err');
        }
      });
    });

    container.querySelectorAll('[data-pi]').forEach((el) => {
      el.addEventListener('click', () => {
        activePieceIdx = Number(el.dataset.pi);
        draw();
      });
    });

    if (phase === 'place') {
      const cells = container.querySelectorAll('.block-cell');
      const clearPreview = () => cells.forEach((c) => c.classList.remove('preview', 'invalid'));

      cells.forEach((cell) => {
        const r0 = Number(cell.dataset.r);
        const c0 = Number(cell.dataset.c);
        cell.addEventListener('mouseenter', () => {
          clearPreview();
          const p = pieces[activePieceIdx];
          if (!p || p.used) return;
          const ok = canPlace(p.shape, r0, c0);
          for (let r = 0; r < p.shape.length; r++) {
            for (let c = 0; c < p.shape[0].length; c++) {
              if (!p.shape[r][c]) continue;
              const target = container.querySelector(`[data-r="${r0 + r}"][data-c="${c0 + c}"]`);
              target?.classList.add(ok ? 'preview' : 'invalid');
            }
          }
        });
        cell.addEventListener('click', () => placePiece(r0, c0));
      });
      container.querySelector('#bkBoard')?.addEventListener('mouseleave', clearPreview);
    }
  }

  nextQuizCard();
  draw();
}

// ==================== 10. GRAVITY (CLÁSICO RESCATADO) ====================
export function renderGravityMode(container, app, set) {
  const cards = (set.cards || []).slice();
  let score = 0;
  let lives = 3;
  let level = 1;
  let destroyed = 0;
  let falling = [];
  let running = true;
  let rafId = null;
  let spawnTimer = null;

  function spawnAsteroid() {
    if (!running || falling.length >= 4) return;
    const c = cards[Math.floor(Math.random() * cards.length)];
    const isRed = Math.random() < 0.2;
    const arena = container.querySelector('#gravArena');
    const maxW = arena ? Math.max(80, arena.clientWidth - 200) : 450;
    const item = {
      id: Math.random().toString(36).slice(2),
      card: c,
      x: 20 + Math.random() * maxW,
      y: -30,
      speed: (0.45 + level * 0.14) * (isRed ? 1.25 : 1),
      isRed,
      el: null,
    };
    const div = document.createElement('div');
    div.className = `asteroid ${isRed ? 'red' : ''}`;
    div.textContent = c.definition;
    div.style.left = `${item.x}px`;
    div.style.top = `${item.y}px`;
    item.el = div;
    arena?.appendChild(div);
    falling.push(item);
  }

  function updateHud() {
    const s = container.querySelector('#gScore');
    const l = container.querySelector('#gLives');
    const lv = container.querySelector('#gLevel');
    if (s) s.textContent = score;
    if (l) l.textContent = '❤️'.repeat(Math.max(0, lives));
    if (lv) lv.textContent = level;
  }

  async function gameOver() {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(spawnTimer);
    await api.recordSession({
      set_id: set.id || null,
      mode: 'gravity',
      cards_reviewed: destroyed,
      correct_count: destroyed,
      score,
      duration_sec: Math.max(10, destroyed * 4),
    });
    container.innerHTML = `
      <div class="card" style="max-width:540px; margin:32px auto; text-align:center; padding:34px">
        <div style="font-size:48px">☄️</div>
        <h1 class="mt-12">¡Fin de Gravity!</h1>
        <p style="font-size:28px; font-weight:800; color:var(--success)" class="mt-12">${score} puntos</p>
        <p class="muted">Nivel alcanzado: ${level} · Asteroides destruidos: ${destroyed}</p>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="grAgain">🔄 Jugar otra vez</button>
          <button class="btn" id="grBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#grAgain').addEventListener('click', () => renderGravityMode(container, app, set));
    container.querySelector('#grBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
  }

  function loop() {
    if (!running) return;
    const arena = container.querySelector('#gravArena');
    const floorY = arena ? arena.clientHeight - 46 : 390;

    for (let i = falling.length - 1; i >= 0; i--) {
      const a = falling[i];
      a.y += a.speed;
      if (a.el) a.el.style.top = `${a.y}px`;
      if (a.y >= floorY) {
        a.el?.remove();
        falling.splice(i, 1);
        lives--;
        showToast(`☄️ Impacto: "${a.card.definition}" → ${a.card.term}`, 'err');
        updateHud();
        if (lives <= 0) return gameOver();
      }
    }
    rafId = requestAnimationFrame(loop);
  }

  container.innerHTML = `
    <div class="between row-wrap" style="margin-bottom:12px">
      <div class="row">
        <button class="btn btn-sm" id="grExit">← Salir</button>
        <h3>☄️ Gravity — ${escapeHtml(set.title)}</h3>
      </div>
      <div class="row">
        <span class="badge badge-success">Puntos: <strong id="gScore">0</strong></span>
        <span class="badge">Nivel <strong id="gLevel">1</strong></span>
        <span class="badge" id="gLives">❤️❤️❤️</span>
      </div>
    </div>

    <div class="arena-box" id="gravArena" style="height:370px">
      <div class="planet-floor"></div>
    </div>

    <div class="card mt-12">
      <form id="grForm">
        <div class="row">
          <input class="input" id="grInput" autocomplete="off" autofocus placeholder="Teclea la traducción antes de que impacte el asteroide y pulsa Enter..." />
          <button class="btn btn-primary" type="submit">💥 Disparar</button>
        </div>
        <div id="grAccentSlot"></div>
      </form>
    </div>
  `;

  const inp = container.querySelector('#grInput');
  container.querySelector('#grAccentSlot').appendChild(createAccentBar(set.term_lang, inp));
  setTimeout(() => inp.focus(), 10);

  container.querySelector('#grForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = inp.value.trim();
    if (!val) return;
    inp.value = '';
    // Check against lowest (closest to floor) matching asteroid first
    const sorted = [...falling].sort((a, b) => b.y - a.y);
    for (const a of sorted) {
      const res = gradeAnswer(val, a.card.term, {
        level: app.settings.default_grading || 'moderate',
        requireOneAnswer: app.settings.require_one_answer,
        ignoreParentheses: app.settings.ignore_parentheses,
      });
      if (res.correct) {
        a.el?.remove();
        falling = falling.filter((x) => x.id !== a.id);
        destroyed++;
        score += a.isRed ? 200 : 100;
        level = 1 + Math.floor(destroyed / 5);
        updateHud();
        if (!falling.length) spawnAsteroid();
        return;
      }
    }
  });

  container.querySelector('#grExit').addEventListener('click', () => {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(spawnTimer);
    app.navigate('set', { id: set.id });
  });

  app.registerCleanup(() => {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(spawnTimer);
  });

  spawnAsteroid();
  spawnTimer = setInterval(spawnAsteroid, 3200);
  loop();
}
