import type { ScoreBand } from './types';

export const MIN_SCORE = 0;
export const MAX_SCORE = 100;

export function isValidScore(score: number, maxScore = MAX_SCORE) {
  return Number.isFinite(score) && score >= MIN_SCORE && score <= maxScore;
}

export function bandFor(bands: ScoreBand[], score: number | null): ScoreBand | undefined {
  if (score === null) return undefined;
  return [...bands].sort((a, b) => b.minScore - a.minScore).find((band) => score >= band.minScore);
}
