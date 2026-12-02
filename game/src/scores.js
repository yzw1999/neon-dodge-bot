// The local top-5 high-score table, kept between visits in this browser only. Each entry
// remembers the score and the run it came from (coins caught, wave reached, the date), so
// the title screen can show what a good run looks like, not just one number. The list is
// seeded from the old single-best key the first time it is read, so nothing a player kept
// is lost when the table appears.

import { BEST_KEY } from './config.js';

/** Where the table is kept (this browser only). */
export const SCORES_KEY = 'neon-dodge.scores';
/** How many runs the table keeps: the best five, newest replacing the worst. */
export const SCORES_MAX = 5;

/**
 * Put a finished run in the table and keep the best five. Returns the place the run took,
 * 1-based, or 0 when it did not place (the table was full of better runs). The list is
 * best-first, each entry { score, coins, wave, date }.
 * @returns {{ list: Array<{score: number, coins: number, wave: number, date: string}>, rank: number }}
 */
export function recordScore(score, coins, wave) {
  if (!Number.isFinite(score) || score <= 0) return { list: loadScores(), rank: 0 };
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const entry = { score, coins, wave, date: `${month}-${day}` };
  const list = loadScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const kept = list.slice(0, SCORES_MAX);
  saveScores(kept);
  return { list: kept, rank: kept.indexOf(entry) + 1 };
}

/** The stored table, best first: an empty array when storage is off or holds nothing yet. */
export function loadScores() {
  try {
    const raw = window.localStorage.getItem(SCORES_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((e) => e !== null && typeof e === 'object' && typeof e.score === 'number')
          .sort((a, b) => b.score - a.score)
          .slice(0, SCORES_MAX);
      }
    }
    // First run with the table: carry the old single best over, so the list is never
    // shown empty to someone whose best score already lived under BEST_KEY.
    const legacy = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    return legacy > 0 ? [{ score: legacy, coins: 0, wave: 0, date: '' }] : [];
  } catch {
    return [];
  }
}

function saveScores(list) {
  try {
    window.localStorage.setItem(SCORES_KEY, JSON.stringify(list));
  } catch {
    // Storage can be off (private windows): the table then lasts this visit only.
  }
}

/** The best score on record: 0 when the table is empty. */
export function topScore() {
  const list = loadScores();
  return list.length > 0 ? list[0].score : 0;
}

/** One table line for the renderer, like `2. 12,480  wave 9  87 coins  12-02`. */
export function formatScoreLine(index, entry) {
  const parts = [`${index + 1}. ${entry.score.toLocaleString('en-US')}`];
  if (entry.wave > 0) parts.push(`wave ${entry.wave}`);
  if (entry.coins > 0) parts.push(`${entry.coins} coins`);
  if (entry.date !== '') parts.push(entry.date);
  return parts.join('  ');
}
