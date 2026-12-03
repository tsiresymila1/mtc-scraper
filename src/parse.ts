// Pure parsing: RawPage (strings scraped from the DOM) -> Race (typed JSON).
// No browser here, so it is unit-testable.

export type RawRunnerRow = {
  scratched: boolean; // tr.scratched-runner
  url: string | null; // horse profile link
  horse: string;
  trainer: string;
  jockey: string;
  // text of each <td>, keyed by its upper-cased column header: TAB, HORSE, EQUIP., HWT, BP, WEIGHT, RATING, ODDS
  cells: Record<string, string>;
};

export type RawPage = {
  text: string; // body innerText (bot challenge detection)
  title: string; // race name
  date: string; // "Saturday, 28 November 2026"
  details: Record<string, string>; // <dt> -> <dd>: Rails, Distance, Class, Start time, Stake money
  prizes: string[]; // "1st: MUR 129,300"
  runnerRows: RawRunnerRow[];
};

export type Runner = {
  tab: number;
  horse: string;
  horseUrl: string | null;
  scratched: boolean;
  trainer: string | null;
  jockey: string | null;
  equip: string | null;
  hwt: number | null;
  hwtChange: number | null;
  bp: number | null;
  weight: number | null;
  rating: number | null;
  odds: number | null;
};

export type Race = {
  name: string | null;
  date: string | null;
  rails: string | null;
  distanceM: number | null;
  raceClass: string | null;
  startTime: string | null;
  stakeMoney: number | null;
  prizeMoney: number[];
  runners: Runner[];
};

// "$12.50", "MUR 221,000", "1450m" -> number; "—" or "" -> null
const num = (s: string | null | undefined) => {
  const n = Number.parseFloat((s ?? "").replace(/MUR|[$,\s]/g, ""));
  return Number.isNaN(n) ? null : n;
};
const dash = (s: string | undefined) => {
  const v = s?.trim();
  return !v || v === "-" || v === "—" ? null : v;
};

export function parseRace(page: RawPage): Race {
  const runners = page.runnerRows.map((row): Runner => {
    const c = row.cells;
    // the TAB cell reads "SCR" for a scratched runner: the number also prefixes the horse cell
    const tab = Number(c.HORSE?.match(/^\s*(\d+)\./)?.[1] ?? c.TAB);
    if (!tab) throw new Error(`Unreadable runner row (columns: ${Object.keys(c).join(", ")})`);
    const hwt = c.HWT?.match(/(\d+)\s*\(([+-]?\d+)\)/);
    return {
      tab,
      horse: row.horse,
      horseUrl: row.url,
      scratched: row.scratched,
      trainer: dash(row.trainer),
      jockey: dash(row.jockey),
      equip: dash(c["EQUIP."]),
      hwt: hwt ? Number(hwt[1]) : num(c.HWT),
      hwtChange: hwt ? Number(hwt[2]) : null,
      bp: num(c.BP),
      weight: num(c.WEIGHT),
      rating: num(c.RATING),
      odds: num(c.ODDS),
    };
  });
  if (!runners.length) throw new Error("No runner rows found");

  const d = page.details;
  return {
    name: dash(page.title),
    date: dash(page.date)?.toUpperCase() ?? null,
    rails: dash(d.Rails),
    distanceM: num(d.Distance),
    raceClass: dash(d.Class),
    startTime: dash(d["Start time"]),
    stakeMoney: num(d["Stake money"]),
    prizeMoney: page.prizes.map((p) => num(p.slice(p.indexOf(":") + 1))).filter((n) => n !== null),
    runners: runners.sort((a, b) => a.tab - b.tab), // the site lists scratched runners last
  };
}
