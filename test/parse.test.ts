import assert from "node:assert/strict";
import test from "node:test";
import { parseRace, type RawPage } from "../src/parse.ts";

const page: RawPage = {
  text: "",
  title: "The Sugar Cup",
  date: "Saturday, 28 November 2026",
  details: { Rails: "1.75m", Distance: "1450m", Class: "BM41", "Start time": "12:30", "Stake money": "MUR 221,000" },
  prizes: ["1st: MUR 129,300", "2nd: MUR 49,750"],
  runnerRows: [
    {
      scratched: false, url: "https://www.mtcjockeyclub.com/horse/van-hunks/1725622", horse: "VAN HUNKS",
      trainer: "C DABY", jockey: "L JOGAHIR (-4kg)",
      cells: { TAB: "1", HORSE: "1. VAN HUNKSCast near fore shoe", "EQUIP.": "TXA", HWT: "482 (-4)", BP: "3", WEIGHT: "61.0", RATING: "36", ODDS: "$12.50" },
    },
    {
      scratched: true, url: null, horse: "SECRET OASIS", trainer: "SHIRISH NARANG", jockey: "G AUCHARUZ",
      cells: { TAB: "SCR", HORSE: "3. SECRET OASIS", "EQUIP.": "—", HWT: "505", BP: "2", WEIGHT: "60.0", RATING: "49", ODDS: "—" },
    },
  ],
};

test("parses race header", () => {
  const { runners, ...race } = parseRace(page);
  assert.deepEqual(race, {
    name: "The Sugar Cup", date: "SATURDAY, 28 NOVEMBER 2026", rails: "1.75m", distanceM: 1450,
    raceClass: "BM41", startTime: "12:30", stakeMoney: 221000, prizeMoney: [129300, 49750],
  });
});

test("parses runners", () => {
  const [a, b] = parseRace(page).runners;
  assert.deepEqual(a, {
    tab: 1, horse: "VAN HUNKS", horseUrl: "https://www.mtcjockeyclub.com/horse/van-hunks/1725622",
    scratched: false, trainer: "C DABY", jockey: "L JOGAHIR (-4kg)", equip: "TXA",
    hwt: 482, hwtChange: -4, bp: 3, weight: 61, rating: 36, odds: 12.5,
  });
  assert.equal(b.tab, 3);
  assert.equal(b.scratched, true);
  assert.equal(b.equip, null);
  assert.equal(b.hwt, 505);
  assert.equal(b.hwtChange, null);
  assert.equal(b.odds, null);
});

test("orders runners by tab number", () => {
  const reversed = { ...page, runnerRows: [...page.runnerRows].reverse() };
  assert.deepEqual(parseRace(reversed).runners.map((r) => r.tab), [1, 3]);
});

test("throws when no runners", () => {
  assert.throws(() => parseRace({ ...page, runnerRows: [] }));
});
