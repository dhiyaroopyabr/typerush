import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateMetrics,
  hasCompletedPassage,
  isCorrectKeystroke
} from "./metrics.js";

test("only complete correct words and their separators count toward net WPM", () => {
  const metrics = calculateMetrics("cta dog", "cat dog", 60_000, 7, 5);

  assert.equal(metrics.correctWordChars, 3);
  assert.equal(metrics.wpm, 0.6);
  assert.equal(metrics.accuracy, 71.4);
});

test("a correct word earns its trailing space only after it is locked", () => {
  const uncommitted = calculateMetrics("cat", "cat dog", 60_000, 3, 3);
  const committed = calculateMetrics("cat ", "cat dog", 60_000, 4, 4);

  assert.equal(uncommitted.correctWordChars, 0);
  assert.equal(committed.correctWordChars, 4);
});

test("passage completion uses word count and keystroke accuracy includes corrected errors", () => {
  assert.equal(hasCompletedPassage("cta dog", "cat dog"), true);
  assert.equal(hasCompletedPassage("cta", "cat dog"), false);
  assert.equal(isCorrectKeystroke("cta", " ", "cat dog"), true);

  const metrics = calculateMetrics("cat dog", "cat dog", 60_000, 9, 7);
  assert.equal(metrics.accuracy, 77.8);
});
