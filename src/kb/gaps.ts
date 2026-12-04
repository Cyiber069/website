// The "Teach me" list: questions customers asked that the knowledge could not answer.
// Kept apart from seed.ts so the pipeline can use it without loading the seed files.
import type { Env } from '../types';
import { clip } from '../lib/db';
import { getState, setState } from '../lib/settings';
import { titleSimilarity } from './query';

export interface KbGap { question: string; why_it_matters: string; category: string }
export const MAX_GAPS = 60;

export async function getGaps(env: Env): Promise<KbGap[]> {
  return getState<KbGap[]>(env.DB, 'kb_gaps', []);
}

export async function setGaps(env: Env, gaps: KbGap[]): Promise<void> {
  await setState(env.DB, 'kb_gaps', gaps);
}

/**
 * One question the agent could not answer goes straight on Teach me: no Urgent item and no alert.
 * shortcut: two chats at the same moment can lose one of the two questions (one stored list), fine at this volume.
 */
export async function noteGap(env: Env, question: string): Promise<boolean> {
  const q = clip(question.replace(/\s+/g, ' ').trim(), 300);
  if (q.length < 8) return false;
  const gaps = await getGaps(env);
  if (gaps.some((g) => titleSimilarity(g.question, q) >= 0.8)) return false;
  await setGaps(env, [{ question: q, why_it_matters: 'A customer asked this and the agent could not answer. Answer it once and the agent knows it from then on.', category: 'faq' }, ...gaps].slice(0, MAX_GAPS));
  return true;
}
