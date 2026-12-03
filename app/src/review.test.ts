import { describe, expect, it, vi } from "vitest";
import {
  REVIEW_KEY,
  initialReviewState,
  maybeRequestReview,
  parseReviewState,
  recordPrompt,
  registerAppOpen,
  shouldAskForReview,
  type KeyValueStorage,
  type ReviewState,
} from "./review";
import { APP_STORE_REVIEW_URL, FEEDBACK_EMAIL, feedbackMailto } from "./feedback";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse("2026-12-01T08:00:00Z");

function memory(initial?: ReviewState): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial) data.set(REVIEW_KEY, JSON.stringify(initial));
  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
  };
}

function store(available = true) {
  return {
    isAvailableAsync: vi.fn(async () => available),
    hasAction: vi.fn(async () => available),
    requestReview: vi.fn(async () => undefined),
  };
}

const ready: ReviewState = { ...initialReviewState(T0), openCount: 5 };

describe("review prompt throttling", () => {
  it("waits for 5 opens and 7 days after first launch", () => {
    expect(shouldAskForReview({ ...ready, openCount: 4 }, T0 + 30 * DAY)).toBe(false);
    expect(shouldAskForReview(ready, T0 + 6 * DAY)).toBe(false);
    expect(shouldAskForReview(ready, T0 + 7 * DAY)).toBe(true);
  });

  it("waits 60 days between prompts", () => {
    const asked = recordPrompt(ready, T0 + 7 * DAY);
    expect(shouldAskForReview(asked, T0 + 30 * DAY)).toBe(false);
    expect(shouldAskForReview(asked, T0 + 67 * DAY)).toBe(true);
  });

  it("asks at most 3 times in 365 days", () => {
    let state = ready;
    for (const day of [7, 70, 140]) state = recordPrompt(state, T0 + day * DAY);
    expect(state.promptCount).toBe(3);
    expect(shouldAskForReview(state, T0 + 210 * DAY)).toBe(false);
    // Once the first attempt is older than a year, one more is allowed.
    expect(shouldAskForReview(state, T0 + 373 * DAY)).toBe(true);
  });

  it("counts opens in storage and survives corrupted state", async () => {
    const storage = memory();
    storage.data.set(REVIEW_KEY, "{not json");
    const first = await registerAppOpen(storage, T0);
    expect(first.openCount).toBe(1);
    expect(first.firstSeenAt).toBe(T0);
    const second = await registerAppOpen(storage, T0 + DAY);
    expect(second).toMatchObject({ openCount: 2, firstSeenAt: T0, lastPromptedAt: null, promptCount: 0 });
    expect(parseReviewState(null, T0).openCount).toBe(0);
  });

  it("requests the native prompt only when allowed and records it", async () => {
    const storage = memory(ready);
    const api = store();
    expect(await maybeRequestReview(storage, api, T0 + 8 * DAY)).toBe(true);
    expect(api.requestReview).toHaveBeenCalledTimes(1);
    const saved = parseReviewState(storage.data.get(REVIEW_KEY) ?? null, T0);
    expect(saved.lastPromptedAt).toBe(T0 + 8 * DAY);
    expect(saved.promptCount).toBe(1);
    // Next launch the same day: no prompt.
    expect(await maybeRequestReview(storage, api, T0 + 8 * DAY + 1000)).toBe(false);
    expect(api.requestReview).toHaveBeenCalledTimes(1);
  });

  it("does nothing when StoreKit is unavailable, and never throws", async () => {
    const api = store(false);
    expect(await maybeRequestReview(memory(ready), api, T0 + 8 * DAY)).toBe(false);
    expect(api.requestReview).not.toHaveBeenCalled();
    const broken = { ...store(), requestReview: vi.fn(async () => Promise.reject(new Error("x"))) };
    expect(await maybeRequestReview(memory(ready), broken, T0 + 8 * DAY)).toBe(false);
  });
});

describe("feedback", () => {
  it("prefills subject, version and OS in the mailto link", () => {
    const url = feedbackMailto({ version: "1.0.4", build: "6", os: "ios", osVersion: "26.1" });
    expect(url.startsWith(`mailto:${FEEDBACK_EMAIL}?subject=Suomis%C3%A4%C3%A4%20palaute%20(v1.0.4)&body=`)).toBe(true);
    const body = decodeURIComponent(url.split("&body=")[1]);
    expect(body).toContain("Suomisää 1.0.4 (6)");
    expect(body).toContain("ios 26.1");
    expect(APP_STORE_REVIEW_URL).toContain("id6842390565");
  });
});
