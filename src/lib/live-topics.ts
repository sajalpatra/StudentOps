// Which screens care about which saves. A save announces its topics, and a
// screen loads again only if it shows one of them. Used by server and browser.
//
// Adding an API? Add it here. One that is missing is treated as "anything may
// have changed", which is correct but makes every open screen ask again, so
// tests/live.test.cjs fails until it is listed.

export type Topic =
  | "academics" // departments and batches
  | "students" // accounts and profiles
  | "signups" // new accounts, not yet in any subject
  | "staff" // teachers and placement officers
  | "subjects" // subjects and who is enrolled
  | "attendance"
  | "assignments" // including submitted work and grades
  | "notices"
  | "placements" // including registrations and results
  | "tasks"
  | "alerts";

/** null means anything. */
export type Topics = readonly Topic[] | null;

type Rules = [path: RegExp, topics: Topics][];

// The first match wins, so the more specific path comes first.
const SAVES: Rules = [
  [/^\/api\/auth\/(register|verify)$/, ["signups"]],
  [/^\/api\/auth\//, []],
  [/^\/api\/admin\/\w+\/[^/]+\/password$/, []],
  [/^\/api\/admin\/(departments|batches)\b/, ["academics"]],
  [/^\/api\/admin\/students\b/, ["students"]],
  [/^\/api\/admin\/(teachers|officers|requests)\b/, ["staff"]],
  [/^\/api\/(admin|teacher|student)\/subjects\b/, ["subjects"]],
  [/^\/api\/(admin|teacher)\/notices\b/, ["notices"]],
  [/^\/api\/(admin|student)\/placements\b/, ["placements"]],
  [/^\/api\/(teacher|student)\/assignments\b/, ["assignments"]],
  [/^\/api\/teacher\/attendance\b/, ["attendance"]],
  [/^\/api\/student\/tasks\b/, ["tasks"]],
  [/^\/api\/student\/profile$/, ["students"]],
  [/^\/api\/(admin|student|cron)\/alerts$/, ["alerts"]],
];

const SCREENS: Rules = [
  [/^\/api\/meta$/, ["academics"]],
  [
    /^\/api\/admin\/academics$/,
    ["academics", "students", "signups", "staff", "notices", "placements"],
  ],
  // The preview of today's emails is built from almost everything.
  [/^\/api\/admin\/alerts$/, null],
  [/^\/api\/admin\/subjects\/[^/]+\//, ["subjects", "students", "staff"]],
  [
    /^\/api\/admin\/subjects$/,
    ["subjects", "staff", "attendance", "assignments"],
  ],
  [/^\/api\/admin\/notices$/, ["notices", "staff"]],
  [/^\/api\/admin\/placements\/[^/]+\//, ["placements", "students"]],
  [/^\/api\/admin\/placements$/, ["placements"]],
  [/^\/api\/admin\/requests$/, ["staff", "signups"]],
  [
    /^\/api\/admin\/students$/,
    ["students", "signups", "academics", "subjects"],
  ],
  [/^\/api\/admin\/teachers$/, ["staff", "academics", "subjects"]],

  [
    /^\/api\/student\/dashboard$/,
    [
      "attendance",
      "assignments",
      "subjects",
      "students",
      "staff",
      "notices",
      "placements",
      "tasks",
    ],
  ],
  [/^\/api\/student\/attendance$/, ["attendance", "subjects", "staff"]],
  [/^\/api\/student\/assignments$/, ["assignments", "subjects"]],
  [/^\/api\/student\/classmates$/, ["subjects", "students"]],
  [/^\/api\/student\/notices$/, ["notices", "students", "staff"]],
  [/^\/api\/student\/placements$/, ["placements", "students"]],
  [/^\/api\/student\/profile$/, ["students", "academics", "alerts"]],
  [/^\/api\/student\/tasks$/, ["tasks"]],

  [/^\/api\/teacher\/assignments\b/, ["assignments", "subjects", "students"]],
  [
    /^\/api\/teacher\/attendance\b/,
    ["attendance", "subjects", "students", "staff"],
  ],
  [/^\/api\/teacher\/notices$/, ["notices", "staff"]],
  [
    /^\/api\/teacher\/students$/,
    ["students", "subjects", "attendance", "assignments", "academics"],
  ],
];

// Pages whose numbers are rendered on the server. The others are only a frame
// around the APIs above, so rendering them again would show nothing new.
const PAGES: Rules = [
  [
    /^\/admin$/,
    [
      "academics",
      "students",
      "signups",
      "staff",
      "subjects",
      "attendance",
      "assignments",
      "notices",
      "placements",
    ],
  ],
  [/^\/placement$/, ["placements", "students"]],
  [
    /^\/teacher$/,
    ["subjects", "students", "staff", "attendance", "assignments"],
  ],
];

const find = (rules: Rules, path: string) =>
  rules.find(([pattern]) => pattern.test(path));

function overlaps(shown: Topics, changed: Topics): boolean {
  if (shown === null) return changed === null || changed.length > 0;
  if (changed === null) return shown.length > 0;

  return changed.some((topic) => shown.includes(topic));
}

/** What a successful save at this API path changes. */
export function savedTopics(path: string): Topics {
  return find(SAVES, path)?.[1] ?? null;
}

/** Whether a screen that loaded this API URL should load it again. */
export function screenAffected(url: string, changed: Topics): boolean {
  return overlaps(find(SCREENS, url.split("?")[0])?.[1] ?? null, changed);
}

/** Whether this page should be rendered again on the server. */
export function pageAffected(pathname: string, changed: Topics): boolean {
  return overlaps(find(PAGES, pathname)?.[1] ?? [], changed);
}

/** For the tests: is this API listed above? */
export const isListed = {
  save: (path: string) => find(SAVES, path) !== undefined,
  screen: (path: string) => find(SCREENS, path) !== undefined,
};
