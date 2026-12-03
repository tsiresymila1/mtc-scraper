// Browser layer: load pages with the chosen engine, pull raw strings out of the DOM.
import { setTimeout as sleep } from "node:timers/promises";
import type { Page } from "playwright-core";
import { ENGINES, type Engine, type EngineOptions } from "./engines.ts";
import { racecardUrl } from "./lib.ts";
import type { RawPage } from "./parse.ts";

const DELAY_MS = 3_000; // pause between pages
const ROWS = ".race-result-table tbody tr"; // one per runner

export type PageResult =
  { url: string; raw: RawPage } | { url: string; error: string };

// One browser for all urls, sequential; a failing url does not stop the others.
export async function fetchRawPages(
  urls: string[],
  engine: Engine,
  options: EngineOptions = {},
): Promise<PageResult[]> {
  const browser = await ENGINES[engine](options);
  try {
    const page = await browser.newPage();
    const results: PageResult[] = [];
    for (const [i, url] of urls.entries()) {
      if (i > 0) await sleep(DELAY_MS);
      try {
        console.log(`Fetching ${url} ...`);
        await page.goto(racecardUrl(url), { waitUntil: "networkidle", timeout: 60_000 });
        // a Cloudflare challenge may resolve by itself: wait for the real content
        try {
          await page.waitForSelector(ROWS, { timeout: 30_000 });
        } catch {
          throw new Error(
            `no runner rows (blocked? page title: "${await page.title()}")`,
          );
        }
        console.log(`Fetched ${url} !!`);
        results.push({ url, raw: await extract(page) });
      } catch (error) {
        console.log(`ERROR Fetching ${url}: ${error}`);
        results.push({ url, error: String(error) });
      }
    }
    return results;
  } finally {
    await browser.close();
  }
}

// runs in the browser: keep the callback self-contained
// textContent, not innerText: the result must not depend on viewport or CSS
function extract(page: Page): Promise<RawPage> {
  return page.evaluate((rowSelector): RawPage => {
    const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";
    const all = (sel: string) => Array.from(document.querySelectorAll(sel));
    const headers = all(".race-result-table thead th").map((th) => text(th).toUpperCase());
    const runnerRows = all(rowSelector).map((tr) => {
      const link = tr.querySelector<HTMLAnchorElement>("a.race-runner-link");
      const jockey = tr.querySelector(".runner-jockey");
      return {
        scratched: tr.classList.contains("scratched-runner"),
        url: link?.href ?? null,
        horse: text(link),
        trainer: text(jockey?.parentElement?.querySelector("strong")),
        jockey: text(jockey),
        cells: Object.fromEntries(Array.from(tr.querySelectorAll(":scope > td")).map((td, i) => [headers[i] ?? i, text(td)])),
      };
    });
    return {
      text: document.body.innerText,
      title: text(document.querySelector("#race-fixture-title > span:last-child")),
      date: text(document.querySelector(".race-meeting-context time")),
      details: Object.fromEntries(all(".race-facts > div, .race-meeting-conditions > div").map((div) => [text(div.querySelector("dt")), text(div.querySelector("dd"))])),
      prizes: all(".race-prize-list > span").map(text),
      runnerRows,
    };
  }, ROWS);
}
