// Smart Grading Engine for Language Learning (EN / FR / ES)

const ARTICLES_RE = /^(?:the|a|an|to|le|la|les|l'|un|une|des|du|el|los|las|unos|unas)\s+/i;

export function stripDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae');
}

export function normalizeBase(str, { ignoreParentheses = true, stripPunct = true } = {}) {
  let s = String(str || '').trim();
  if (ignoreParentheses) {
    s = s.replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '');
  }
  s = s.replace(/[’‘`´]/g, "'");
  if (stripPunct) {
    s = s.replace(/[.,!?;:¿¡«»"“”]/g, ' ');
  }
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function extractValidAnswers(expected, { requireOneAnswer = true, ignoreParentheses = true } = {}) {
  let clean = String(expected || '').trim();
  if (ignoreParentheses) {
    clean = clean.replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
  }
  if (!requireOneAnswer) return [clean];
  const parts = clean.split(/\s*[\/;,]\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.length ? [clean, ...parts] : [clean];
}

/**
 * Evaluate a user's typed answer against expected card text.
 * levels: 'strict' | 'moderate' | 'relaxed'
 */
export function gradeAnswer(userInput, expected, options = {}) {
  const level = options.level || 'moderate';
  const requireOneAnswer = options.requireOneAnswer !== false;
  const ignoreParentheses = options.ignoreParentheses !== false;

  const rawUser = String(userInput || '').trim();
  if (!rawUser) {
    return { correct: false, almost: false, matchedTarget: expected, reason: 'Respuesta vacía' };
  }

  const targets = extractValidAnswers(expected, { requireOneAnswer, ignoreParentheses });
  const uNorm = normalizeBase(rawUser, { ignoreParentheses, stripPunct: level !== 'strict' });
  const uNoAcc = stripDiacritics(uNorm);

  let bestTarget = targets[0] || expected;
  let bestDist = Infinity;

  for (const target of targets) {
    const tNorm = normalizeBase(target, { ignoreParentheses, stripPunct: level !== 'strict' });
    const tNoAcc = stripDiacritics(tNorm);

    if (uNorm === tNorm) {
      return { correct: true, almost: false, matchedTarget: target, reason: 'Exacta' };
    }

    if (level === 'strict') {
      const d = levenshtein(uNorm, tNorm);
      if (d < bestDist) { bestDist = d; bestTarget = target; }
      continue;
    }

    // Moderate: accent-insensitive match or small typo tolerance
    if (uNoAcc === tNoAcc) {
      return { correct: true, almost: true, matchedTarget: target, reason: 'Correcta (revisa tildes/acentos)' };
    }

    const maxTypos = tNoAcc.length >= 10 ? 2 : (tNoAcc.length >= 5 ? 1 : 0);
    const dist = levenshtein(uNoAcc, tNoAcc);
    if (dist <= maxTypos) {
      return { correct: true, almost: true, matchedTarget: target, reason: 'Correcta (pequeño error tipográfico)' };
    }

    if (level === 'relaxed') {
      const uNoArt = uNoAcc.replace(ARTICLES_RE, '').trim();
      const tNoArt = tNoAcc.replace(ARTICLES_RE, '').trim();
      const relaxedMax = tNoArt.length >= 8 ? 2 : (tNoArt.length >= 4 ? 1 : 0);
      if (uNoArt === tNoArt || levenshtein(uNoArt, tNoArt) <= relaxedMax) {
        return { correct: true, almost: true, matchedTarget: target, reason: 'Correcta (modo relajado)' };
      }
    }

    if (dist < bestDist) {
      bestDist = dist;
      bestTarget = target;
    }
  }

  return {
    correct: false,
    almost: false,
    matchedTarget: bestTarget,
    reason: 'No coincide',
  };
}

/** Build character-by-character HTML diff comparing user answer to expected target */
export function buildCharDiffHtml(userInput, expected) {
  const u = String(userInput || '').trim();
  const e = String(expected || '').trim();
  const maxLen = Math.max(u.length, e.length);
  let out = '';
  for (let i = 0; i < maxLen; i++) {
    const uc = u[i];
    const ec = e[i];
    if (uc === undefined) {
      out += `<span class="diff-miss">${escapeChar(ec)}</span>`;
    } else if (ec === undefined) {
      out += `<span class="diff-bad">${escapeChar(uc)}</span>`;
    } else if (uc.toLowerCase() === ec.toLowerCase()) {
      out += `<span class="diff-ok">${escapeChar(ec)}</span>`;
    } else {
      out += `<span class="diff-bad">${escapeChar(uc)}</span>`;
    }
  }
  return out;
}

function escapeChar(c) {
  return String(c).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
