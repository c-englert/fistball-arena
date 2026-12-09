import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUND_OPTIONS, formatMatches } from "./format.js";
import { phaseOf } from "./scheduler.js";
import { tRound } from "../i18n.js";

const added = (round) => ({ edits: {}, removed: [], added: [{ id: "x1", round, a: { type: "seed", rank: 5 }, b: { type: "seed", rank: 6 } }] });

test("Intermediate Round and Round of 16 can be picked for an added match", () => {
  assert.ok(ROUND_OPTIONS.includes("Intermediate Round"));
  assert.ok(ROUND_OPTIONS.includes("Round of 16"));
});

test("added Intermediate Round / Round of 16 matches are scheduled before the quarterfinals", () => {
  for (const round of ["Intermediate Round", "Round of 16"]) {
    const m = formatMatches(8, added(round)).find((x) => x.id === "x1");
    assert.equal(m.stage, "pre", round);
    assert.equal(phaseOf({ round }), "qf", round);
  }
});

test("Intermediate Round and Round of 16 are translated", () => {
  assert.equal(tRound("pt", "Round of 16"), "Oitavas de final");
  assert.equal(tRound("de", "Round of 16"), "Achtelfinale");
  assert.equal(tRound("es", "Round of 16"), "Octavos de final");
  assert.equal(tRound("pt", "Intermediate Round"), "Fase intermediária");
  assert.equal(tRound("de", "Intermediate Round"), "Zwischenrunde");
  assert.equal(tRound("es", "Intermediate Round"), "Ronda intermedia");
  assert.equal(tRound("en", "Round of 16"), "Round of 16");
});
