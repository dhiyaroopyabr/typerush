import test from "node:test";
import assert from "node:assert/strict";
import {
  ENDURANCE_PASSAGES,
  GAME_MODES,
  PASSAGES,
  SPRINT_PASSAGES,
  choosePassage,
  listPassages
} from "./passages.js";

test("each language and race type offers an expanded set of passages", () => {
  for (const mode of GAME_MODES) {
    assert.ok(PASSAGES[mode].length >= 4);
    assert.ok(SPRINT_PASSAGES[mode].length >= 4);
    assert.ok(ENDURANCE_PASSAGES[mode].length >= 2);

    for (const raceType of ["classic", "accuracy", "sprint", "endurance", "time_trial"]) {
      assert.ok(listPassages(mode, raceType).length >= 2);
      assert.ok(listPassages(mode, raceType).some(
        ({ index }) => choosePassage(mode, raceType, index) !== ""
      ));
    }
  }
});

test("an unselected passage is chosen from the selected language pool", () => {
  for (const mode of GAME_MODES) {
    assert.ok(PASSAGES[mode].includes(choosePassage(mode, "classic", null)));
  }
});
