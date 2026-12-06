// Assistant smoke check: every built-in suggestion chip gets a real answer,
// and questions about what to avoid, sell or buy name no stocks.
// Runs the site's own scripts in a Node vm (no browser, no packages):
// `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const load = (ctx, file) =>
  vm.runInContext(readFileSync(new URL(file, root), "utf8"), ctx, {
    filename: file,
  });

function loadAssistant() {
  const ctx = vm.createContext({ console, location: { hash: "" } });
  ctx.window = ctx;
  load(ctx, "assets/js/shared/data.js");
  load(ctx, "assets/js/shared/utils.js");
  // The app shell needs a DOM; the Assistant only needs these two from it.
  ctx.MP.registerModule = () => {};
  ctx.MP.watchlist = { list: () => ["AAPL", "NVDA"] };
  load(ctx, "assets/js/features/my-desk/assistant.js");
  return ctx.MP;
}

const MP = loadAssistant();
const { answer, SUGGESTIONS, FALLBACK } = MP.assistant;
// Arrays made inside the vm are compared as plain arrays from here.
const symbols = Array.from(MP.data.getStocks(), (s) => s.symbol);
const tickersIn = (html) =>
  symbols.filter((s) => new RegExp("<b>" + s + "</b>").test(html));

test("Assistant exposes its chips and fallback", () => {
  assert.ok(SUGGESTIONS.length >= 6);
  assert.ok(FALLBACK.length > 10);
});

for (const chip of SUGGESTIONS) {
  test(`Chip "${chip}" gets a real answer, not the fallback`, () => {
    const a = answer(chip);
    assert.ok(a && a.length > 20, "empty answer");
    assert.ok(!a.includes(FALLBACK), "fell through to the fallback");
  });
}

for (const q of [
  "Top gainer",
  "top gainers today",
  "Who are today's biggest winners?",
  "Biggest losers",
  "Any opportunity?",
  "any opportunities today",
  "What are the risks?",
  "Latest headlines",
  "Which themes are moving?",
]) {
  test(`Variant "${q}" gets a real answer`, () => {
    assert.ok(!answer(q).includes(FALLBACK));
  });
}

test("Top gainers lists today's movers by % change", () => {
  const a = answer("Top gainers");
  const top = [...MP.data.getStocks()].sort(
    (x, y) => y.changePct - x.changePct,
  );
  assert.match(a, /gainers/i);
  assert.ok(a.includes("<b>" + top[0].symbol + "</b>"));
  assert.ok(a.indexOf(top[0].symbol) < a.indexOf(top[1].symbol));
});

test("Opportunities describes the Radar's signals, names no stocks", () => {
  for (const q of ["Any opportunities?", "any opportunity today"]) {
    const a = answer(q);
    assert.deepEqual(tickersIn(a), [], q);
    assert.match(a, /#\/opportunity/);
    assert.match(a, /Momentum/);
    assert.match(a, /not investment advice/i);
  }
});

for (const q of [
  "What should I avoid?",
  "What's risky right now?",
  "Which stocks should I sell?",
  "What stocks are risky?",
  "Which names are the riskiest?",
  "Anything to stay away from?",
  "What should I dump?",
]) {
  test(`"${q}" names no stocks`, () => {
    const a = answer(q);
    assert.deepEqual(tickersIn(a), []);
    assert.ok(!a.includes(FALLBACK));
  });
}

test("Avoid answer explains the Risk Radar's signals and weights", () => {
  const a = answer("What should I avoid?");
  assert.match(a, /#\/risk/);
  assert.match(a, /Beta/);
  assert.match(a, /\+2/);
  assert.match(a, /mock data/i);
  assert.match(a, /not investment advice/i);
});

for (const q of ["Any momentum?", "What's cheap?", "Undervalued stocks"]) {
  test(`"${q}" shows the scores as data with the mock-data line`, () => {
    const a = answer(q);
    assert.match(a, /Highest Opportunity Scores/);
    assert.match(a, /momentum [+-]?\d/);
    assert.match(a, /valuation [+-]?\d/);
    assert.match(a, /sentiment [+-]?\d/);
    assert.ok(a.includes(MP.assistant.SCORES_NOTE));
    assert.equal(
      MP.assistant.SCORES_NOTE,
      "Illustrative mock data, not a pick or advice.",
    );
  });
}

test("Score parts add up to the score", () => {
  for (const o of MP.data.opportunities()) {
    const sum = o.parts.momentum + o.parts.valuation + o.parts.sentiment;
    assert.ok(Math.abs(sum - o.score) < 0.02, o.symbol);
  }
});

test("Buy questions still get the no-picks answer", () => {
  const a = answer("Should I buy NVDA?");
  assert.match(a, /doesn't give picks/);
  assert.deepEqual(tickersIn(a), []);
});

test("A named ticker still gets its facts", () => {
  assert.match(answer("Tell me about NVDA"), /NVIDIA/);
  assert.match(answer("Is TSLA risky?"), /<b>TSLA<\/b>/);
});

test("Unknown questions still get the fallback", () => {
  assert.ok(answer("qwzx plorb").includes(FALLBACK));
});
