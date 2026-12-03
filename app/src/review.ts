/**
 * Polite App Store review prompt without accounts.
 *
 * State lives only in AsyncStorage on this device. Apple's StoreKit prompt is itself capped
 * (max 3 per 365 days per Apple ID and never after the person has rated), so this layer just
 * makes sure we ask at a good moment and never on every launch.
 */
export const REVIEW_KEY = "suomisaa.review.v1";

export const REVIEW_RULES = {
  minOpens: 5,
  minDaysSinceFirstSeen: 7,
  minDaysBetweenPrompts: 60,
  maxPromptsPerYear: 3,
} as const;

const DAY = 24 * 60 * 60 * 1000;

export interface ReviewState {
  firstSeenAt: number;
  openCount: number;
  lastPromptedAt: number | null;
  /** Timestamps (ms) of local prompt attempts; only the last 365 days are kept. */
  prompts: number[];
  /** Total local attempts ever. */
  promptCount: number;
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface StoreReviewApi {
  isAvailableAsync(): Promise<boolean>;
  hasAction(): Promise<boolean>;
  requestReview(): Promise<void>;
}

export function initialReviewState(now: number): ReviewState {
  return { firstSeenAt: now, openCount: 0, lastPromptedAt: null, prompts: [], promptCount: 0 };
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Parses stored JSON defensively; corrupted state starts over instead of crashing. */
export function parseReviewState(raw: string | null, now: number): ReviewState {
  if (!raw) return initialReviewState(now);
  try {
    const data = JSON.parse(raw) as Partial<ReviewState>;
    const prompts = Array.isArray(data.prompts) ? data.prompts.filter((item): item is number => typeof item === "number") : [];
    return {
      firstSeenAt: Math.min(num(data.firstSeenAt, now), now),
      openCount: Math.max(0, num(data.openCount, 0)),
      lastPromptedAt: typeof data.lastPromptedAt === "number" ? data.lastPromptedAt : null,
      prompts,
      promptCount: Math.max(prompts.length, num(data.promptCount, prompts.length)),
    };
  } catch {
    return initialReviewState(now);
  }
}

export function recordOpen(state: ReviewState): ReviewState {
  return { ...state, openCount: state.openCount + 1 };
}

export function recordPrompt(state: ReviewState, now: number): ReviewState {
  const prompts = [...state.prompts.filter((time) => now - time < 365 * DAY), now];
  return { ...state, lastPromptedAt: now, prompts, promptCount: state.promptCount + 1 };
}

/** Pure decision: is this a good moment to ask for a rating? */
export function shouldAskForReview(state: ReviewState, now: number): boolean {
  if (state.openCount < REVIEW_RULES.minOpens) return false;
  if (now - state.firstSeenAt < REVIEW_RULES.minDaysSinceFirstSeen * DAY) return false;
  if (state.lastPromptedAt !== null && now - state.lastPromptedAt < REVIEW_RULES.minDaysBetweenPrompts * DAY) return false;
  const lastYear = state.prompts.filter((time) => now - time < 365 * DAY).length;
  return lastYear < REVIEW_RULES.maxPromptsPerYear;
}

async function load(storage: KeyValueStorage, now: number): Promise<ReviewState> {
  return parseReviewState(await storage.getItem(REVIEW_KEY), now);
}

/** Call once per app launch. */
export async function registerAppOpen(storage: KeyValueStorage, now = Date.now()): Promise<ReviewState> {
  const next = recordOpen(await load(storage, now));
  await storage.setItem(REVIEW_KEY, JSON.stringify(next));
  return next;
}

/**
 * Call only after weather loaded cleanly. Returns true when the native prompt was requested.
 * Never throws: a review prompt must not break the weather app.
 */
export async function maybeRequestReview(storage: KeyValueStorage, storeReview: StoreReviewApi, now = Date.now()): Promise<boolean> {
  try {
    const state = await load(storage, now);
    if (!shouldAskForReview(state, now)) return false;
    if (!(await storeReview.isAvailableAsync())) return false;
    if (!(await storeReview.hasAction())) return false;
    await storage.setItem(REVIEW_KEY, JSON.stringify(recordPrompt(state, now)));
    await storeReview.requestReview();
    return true;
  } catch {
    return false;
  }
}
