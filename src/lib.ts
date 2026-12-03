export const DEFAULT_FIXTURE = 400;
export const DEFAULT_RACES = 8;

// A finished race shows its results by default; the scraper wants the race card.
export const racecardUrl = (url: string) => {
  const u = new URL(url);
  u.searchParams.set("isResults", "false");
  return u.href;
};

// All races of a fixture: .../fixtures/<fixture>/R1 ... R<races> (the site redirects to the dated url)
export const fixtureUrls = (fixture = DEFAULT_FIXTURE, races = DEFAULT_RACES) =>
  Array.from({ length: races }, (_, i) =>
    racecardUrl(`https://www.mtcjockeyclub.com/form-guide/fixtures/${fixture}/R${i + 1}`),
  );
