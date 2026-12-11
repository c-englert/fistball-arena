import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUND_OPTIONS, formatMatches, roundRank, byRoundRank, buildFormat, koFor, slotOptions, byBracketOrder } from "./format.js";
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

const ov = { edits: { qf1: { b: { type: "winner", dep: "ko:x1" } } }, removed: [], added: [
  { id: "x1", round: "Intermediate Round", a: { type: "seed", rank: 5 }, b: { type: "seed", rank: 8 } },
  { id: "x2", round: "Intermediate Round", a: { type: "seed", rank: 6 }, b: { type: "seed", rank: 7 } },
  { id: "x3", round: "Round of 16", a: { type: "loser", dep: "ko:x1" }, b: { type: "seed", rank: 1 } },
] };
const ko = koFor(8, ov);
const byId = (id) => ko.find((m) => m.id === id);
const values = (id) => slotOptions(8, id, ov).map((o) => o.value);

test("added matches: numbers repeated rounds and names them in labels", () => {
  assert.equal(byId("x1").round, "Intermediate Round 1");
  assert.equal(byId("x2").round, "Intermediate Round 2");
  assert.equal(byId("x3").round, "Round of 16"); // only one: no number
  assert.equal(byId("x1").baseRound, "Intermediate Round");
  assert.equal(byId("qf1").b.label, "Winner Intermediate Round 1");
  assert.equal(byId("x3").a.label, "Loser Intermediate Round 1");
});
test("added matches: offers winners/losers of added matches, without loops or later rounds", () => {
  assert.ok(values("qf1").includes("winner:ko:x2"));
  assert.ok(values("qf1").includes("loser:ko:x1"));
  assert.ok(!values("x1").includes("winner:ko:x3")); // x3 takes the loser of x1
  assert.ok(!values("x1").includes("winner:ko:qf1")); // qf1 takes the winner of x1
  assert.ok(!values("x2").includes("winner:ko:sf1")); // later round
});

test("Placement 15-16, typed round names and dragged order", () => {
  assert.ok(ROUND_OPTIONS.includes("Placement 15-16"));
  const mkAdd = (id, round) => ({ id, round, a: { type: "seed", rank: 5 }, b: { type: "seed", rank: 6 } });
  const ov = { added: [mkAdd("x1", "Repechage"), mkAdd("x2", "Repechage"), mkAdd("x3", "Placement 15-16")] };
  const ko = formatMatches(8, ov);
  const byId = Object.fromEntries(ko.map((m) => [m.id, m]));
  assert.equal(byId.x1.round, "Repechage 1"); // typed names are numbered too
  assert.equal(byId.x2.round, "Repechage 2");
  assert.equal(byId.x3.round, "Placement 15-16");
  assert.equal(tRound("pt", "Placement 15-16"), "Colocação 15–16");

  // Drag both Repechage games right after the quarterfinals, x2 first.
  const ids = [...ko].sort(byBracketOrder).map((m) => m.id).filter((id) => id !== "x1" && id !== "x2");
  ids.splice(ids.indexOf("qf2") + 1, 0, "x2", "x1");
  const ko2 = formatMatches(8, { ...ov, order: ids });
  const list = [...ko2].sort(byBracketOrder).map((m) => m.id);
  assert.deepEqual(list.slice(list.indexOf("qf2"), list.indexOf("qf2") + 4), ["qf2", "x2", "x1", "sf1"]);
  // Not dragged yet, a typed round sits at the end.
  assert.equal([...ko].sort(byBracketOrder).at(-1).id, "x2");

  // A known round dragged above an earlier one snaps back to its round.
  const ids3 = list.filter((id) => id !== "sf1"); ids3.unshift("sf1");
  const list3 = [...formatMatches(8, { ...ov, order: ids3 })].sort(byBracketOrder).map((m) => m.id);
  assert.ok(list3.indexOf("sf1") > list3.indexOf("qf2"));

  // The schedule follows the dragged order.
  const { fixtures } = buildFormat(["A", "B", "C", "D", "E", "F", "G", "H"], { category: "M", override: { ...ov, order: ids } });
  const days = [{ date: "2026-12-10", start: "08:00", end: "23:59" }, { date: "2026-12-11", start: "08:00", end: "23:59" }];
  const { placed } = allocate(fixtures, { courts: ["1"], days, gameMinutes: 30, breakMinutes: 0 });
  const koIds = placed.filter((p) => p.fixture.phase === "ko").map((p) => p.fixture.id);
  const i = koIds.indexOf("ko:qf2");
  assert.deepEqual(koIds.slice(i, i + 3), ["ko:qf2", "ko:x2", "ko:x1"]);
});

test("President's Cup and Qualifikation P5 rounds", () => {
  for (const r of ["Quarterfinals President's Cup", "President's Cup 9-12", "President's Cup 13-16", "Qualifikation P5"]) assert.ok(ROUND_OPTIONS.includes(r), r);
  assert.equal(roundRank("Quarterfinals President's Cup"), 2);
  assert.equal(roundRank("President's Cup 9-12"), 3);
  assert.equal(roundRank("Qualifikation P5"), 3);
  const mkAdd = (id, round) => ({ id, round, a: { type: "seed", rank: 5 }, b: { type: "seed", rank: 6 } });
  const ko = formatMatches(8, { added: [
    mkAdd("q1", "Quarterfinals President's Cup"), mkAdd("q2", "Quarterfinals President's Cup"),
    mkAdd("c1", "President's Cup 9-12"), mkAdd("c2", "President's Cup 9-12"),
    mkAdd("g1", "Gold medal match"), mkAdd("g2", "Gold medal match"),
  ] });
  const r = Object.fromEntries(ko.map((m) => [m.id, m.round]));
  assert.equal(r.q1, "Quarterfinals President's Cup 1");
  assert.equal(r.q2, "Quarterfinals President's Cup 2");
  assert.equal(r.c1, "President's Cup 9-12 (1)");
  assert.equal(r.c2, "President's Cup 9-12 (2)");
  assert.equal(r.g1, "Gold medal match"); // medal matches are never numbered
  // President's Cup is not part of the medal quarterfinals.
  assert.notEqual(ko.find((m) => m.id === "q1").stage, "qf");
});
