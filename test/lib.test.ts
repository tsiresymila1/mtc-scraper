import assert from "node:assert/strict";
import test from "node:test";
import { fixtureUrls, racecardUrl } from "../src/lib.ts";

const base = "https://www.mtcjockeyclub.com/form-guide/fixtures";

test("builds R1..Rn race card urls for a fixture", () => {
  assert.deepEqual(fixtureUrls(412, 2), [`${base}/412/R1?isResults=false`, `${base}/412/R2?isResults=false`]);
});

test("defaults to fixture 400 with 8 races", () => {
  const urls = fixtureUrls();
  assert.equal(urls.length, 8);
  assert.equal(urls[7], `${base}/400/R8?isResults=false`);
});

test("forces the race card on a results url", () => {
  const url = `${base}/mauritius/champ-de-mars-400/2026-11-28/R1`;
  assert.equal(racecardUrl(url), `${url}?isResults=false`);
  assert.equal(racecardUrl(`${url}?isResults=true`), `${url}?isResults=false`);
});
