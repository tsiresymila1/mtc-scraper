// Output formats: scraped races -> the two JSON files expected downstream
// caisse.json  (toProgram): fileDT / sports / programs["Horse Racing"].Mauritius[]
// display.json (toDisplay): <progName>.<YYYYMMDD>.race[]
import type { Race, Runner } from "./parse.ts";

export type ScrapedRace = Race & { url: string };

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const NO_ODDS = 9999; // placeholder used by the format when there is no price

// The meeting's identity in the output; defaults are Champ de Mars, overridable from the CLI.
export type ProgramInfo = { code: string; name: string; longName: string };
export const DEFAULT_PROGRAM: ProgramInfo = { code: "CDM10", name: "CDM", longName: "Champ De Mars" };

// "SATURDAY 14 NOVEMBER 2026" -> { y: "2026", m: "11", d: "14" }
function parseDate(date: string | null) {
  const m = date?.match(/(\d{1,2}) ([A-Z]+) (\d{4})/);
  const month = m ? MONTHS.indexOf(m[2]) + 1 : 0;
  if (!m || !month) throw new Error(`Unreadable race date: ${date}`);
  return { y: m[3], m: String(month).padStart(2, "0"), d: m[1].padStart(2, "0") };
}

// "YYYY-MM-DD HH:mm" in Mauritius time (UTC+4, the track's clock)
function fileDT(now: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Indian/Mauritius",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

// the jockey cell may carry a weight allowance: "L JOGAHIR (-4kg)"
const ALLOWANCE = /\s*\(([+-]?\d+(?:\.\d+)?)\s*kg\)/i;
const jockeyName = (r: Runner) => (r.jockey ?? "").replace(ALLOWANCE, "");

// races of the meeting, ordered by the /R<n> url suffix
function numbered(scraped: ScrapedRace[]) {
  if (!scraped.length) throw new Error("No race to format");
  return scraped
    .map((r, i) => ({ r, num: Number(r.url.match(/\/R(\d+)\/?(?:\?|$)/)?.[1] ?? i + 1) }))
    .sort((a, b) => a.num - b.num);
}

function toRunner(r: Runner) {
  return {
    runnerIdx: String(r.tab),
    runnerName: r.horse.replaceAll("'", ""),
    runnerLane: r.bp == null ? "" : String(r.bp),
    runnerJockey: jockeyName(r),
    runnerStable: r.trainer ?? "", // the format puts the trainer here
    runnerOwner: "",
    runnerStatus: r.scratched ? "SCRATCHED" : "OPEN",
    odds: { Win: r.odds ?? NO_ODDS, Place: NO_ODDS },
  };
}

export function toProgram(scraped: ScrapedRace[], now = new Date(), program = DEFAULT_PROGRAM) {
  const ordered = numbered(scraped);
  const date = parseDate(ordered[0].r.date);
  const races = ordered.map(({ r, num }) => {
    const d = parseDate(r.date);
    const time = r.startTime ?? "";
    return {
      raceNum: String(num),
      raceTitle: r.name ?? "",
      raceDistance: String(r.distanceM ?? ""),
      raceDate: `${d.y}${d.m}${d.d}`,
      raceTime: time.replace(":", ""),
      raceDT: `${d.y}-${d.m}-${d.d} ${time}`,
      raceStatus: "OPEN",
      raceNumOfRunners: r.runners.length,
      runners: r.runners.map(toRunner),
    };
  });

  return {
    fileDT: fileDT(now),
    sports: ["Horse Racing"],
    programs: {
      "Horse Racing": {
        Mauritius: [
          {
            progCmty: "MTCJC",
            progCode: program.code,
            progNum: 1,
            progName: program.name,
            progShortName: program.name,
            progLongName: program.longName,
            progDate: `${date.d}/${date.m}`,
            progCountryCode: "MU",
            progCountryName: "MU",
            progNumRaces: races.length,
            progCurrentRace: 0,
            progMinToPost: 0,
            progSportType: "Horse Racing",
            progCurrency: "MU",
            progForex: 1,
            progMinBetLocal: 5,
            progMinBetForeign: 5,
            progStatus: "O",
            races,
          },
        ],
      },
    },
  };
}

function toDisplayRunner(r: Runner) {
  const allowance = Number(r.jockey?.match(ALLOWANCE)?.[1] ?? 0);
  return {
    programNumber: String(r.tab),
    HorseName: r.horse.replaceAll("'", " ").trim(),
    JockeyName: jockeyName(r),
    WinOdd: String(r.odds ?? NO_ODDS),
    PlaceOdd: String(NO_ODDS),
    stable: r.trainer ?? "",
    type: "--",
    weight: r.weight == null ? "" : (r.weight + allowance).toFixed(1), // weight actually carried
    runnerLane: r.bp == null ? "" : String(r.bp),
  };
}

// no status field in this format: scratched runners are listed like the others
export function toDisplay(scraped: ScrapedRace[], program = DEFAULT_PROGRAM) {
  const race = numbered(scraped).map(({ r, num }) => {
    const d = parseDate(r.date);
    return {
      RaceDate: `${d.y}${d.m}${d.d}`,
      RaceNumber: num,
      BreedType: "",
      RaceName: r.name ?? "",
      Distance: String(r.distanceM ?? ""),
      PostTime: (r.startTime ?? "").replace(":", ""),
      runners: r.runners.map(toDisplayRunner),
    };
  });
  const programDate = race[0].RaceDate;
  const highest = String(race.at(-1)!.RaceNumber);
  return {
    [program.name]: {
      [programDate]: {
        programName: program.name,
        programDate,
        programNumber: "1",
        programLongName: program.longName,
        currentRace: highest, // as in the sample: same as highestRace
        highestRace: highest,
        minutesToPost: "0",
        race,
      },
    },
  };
}
