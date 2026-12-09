import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUND_OPTIONS, formatMatches, roundRank, byRoundRank, buildFormat } from "./format.js";
import { phaseOf, allocate } from "./scheduler.js";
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

test("rounds are ranked Intermediate, Round of 16, QF, SF, placements, bronze, gold", () => {
  const order = ["Intermediate Round", "Round of 16", "Quarterfinal 2", "Semifinal 1", "Placement 5-6", "Placement 9-10", "Bronze medal match", "Placement 3-5", "Gold medal match"];
  const ranks = order.map(roundRank);
  assert.deepEqual(ranks, [0, 1, 2, 3, 4, 4, 5, 5, 6]);
  const shuffled = ["Gold medal match", "Placement 5-6", "Round of 16", "Bronze medal match", "Semifinal 1", "Intermediate Round", "Quarterfinal 1"];
  assert.deepEqual([...shuffled].map((round) => ({ round })).sort(byRoundRank).map((m) => m.round),
    ["Intermediate Round", "Round of 16", "Quarterfinal 1", "Semifinal 1", "Placement 5-6", "Bronze medal match", "Gold medal match"]);
});

test("the schedule follows the round order, added rounds included", () => {
  const teams = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const ov = { edits: {}, removed: [], added: [
    { id: "x1", round: "Round of 16", a: { type: "seed", rank: 7 }, b: { type: "seed", rank: 8 } },
    { id: "x2", round: "Intermediate Round", a: { type: "seed", rank: 5 }, b: { type: "seed", rank: 6 } },
  ] };
  const { fixtures } = buildFormat(teams, { category: "Men", override: ov, knockout: true });
  const ko = fixtures.filter((f) => f.phase === "ko");
  const days = [{ date: "2026-12-10", start: "08:00", end: "23:59" }, { date: "2026-12-11", start: "08:00", end: "23:59" }];
  const { placed } = allocate(fixtures, { courts: ["1"], days, gameMinutes: 30, breakMinutes: 0 });
  const rounds = placed.filter((p) => p.fixture.phase === "ko").map((p) => p.fixture.round);
  assert.equal(rounds.length, ko.length);
  const ranks = rounds.map(roundRank);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), rounds.join(" · "));
  // A game is never scheduled before a game it depends on.
  const at = new Map(placed.map((p) => [p.fixture.id, p.global]));
  for (const p of placed) for (const d of p.fixture.deps || []) if (at.has(d)) assert.ok(at.get(d) < p.global, `${p.fixture.id} after ${d}`);
});
