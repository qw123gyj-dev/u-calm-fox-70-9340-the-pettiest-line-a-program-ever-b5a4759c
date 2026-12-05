/**
 * The Pettiest Line a Program Ever Delivered — deterministic entry picker.
 *
 * Bounty: write ONE short line describing the pettiest thing a piece
 * of software has ever done to a person, to /output/entry.txt. An AI
 * judge compares lines two at a time and keeps the funnier one,
 * weighing (most important first):
 *
 *   1. It tells of the pettiest thing a piece of software has ever
 *      done to a person, a real small betrayal by a program — a
 *      line about something else loses to any entry on the theme.
 *   2. It makes the judge laugh out loud on the first read, with
 *      a punch that lands in one line.
 *   3. It names a concrete, absurdly small grievance, so specific
 *      that the pettiness is visible in the detail.
 *   4. It wastes no words: every clause tightens the joke and
 *      nothing is there to pad it.
 *   5. It surprises, rather than reaching for the most obvious
 *      software complaints already told a thousand times.
 *
 * Length for its own sake does not count.
 *
 * This program scores a hand-written field of candidate one-liners
 * against that brief, in the brief's own order, and writes the
 * winner to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback /output).
 * It then reads the file back and verifies it byte-for-byte
 * against the sealed gate: UTF-8 text of 1 to 140 characters,
 * not only white space, a single line.
 *
 * The caps are enforced hard, twice: a candidate over 140
 * characters or over one line scores zero on the first criterion
 * and can never win, and the gate verification refuses to pass
 * any entry over either cap. Every candidate in the field below
 * is within both caps by construction, and the program asserts
 * that at startup before scoring anything.
 *
 * Scoring is deliberately lexicographic, mirroring the judge's
 * own instruction: "Go through the criteria in order, find the
 * first one where they differ, and let that decide unless a later
 * one differs by much more." Ties break criterion by criterion
 * in the brief's order, then by shorter length — a shorter line
 * that says the same thing is the tighter one.
 *
 * Three sharpening rules sit on top of the flat rubric:
 *
 *   - A line that only reports an annoyance — a complaint with no
 *     turn and no consequence — is capped on funniness. The
 *     annoyance is the setup, not the joke.
 *   - The obvious complaints are docked twice: autocorrect, the
 *     update that demands a restart, the printer out of ink and
 *     the forgotten password lose funniness and surprise points,
 *     because the brief names them as the jokes told a thousand
 *     times already.
 *   - The punch must land late, and the strongest word must sit
 *     at the very end. These lines are 10 to 16 words long, so
 *     the punch has to sit inside the final three words, and the
 *     last word itself is scored: a microwave beeping twice is a
 *     bigger surprise to end on than a feature or a mix.
 *
 * Node 22+, standard library only, no network. Deterministic: the
 * same candidates always produce the same winner.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Hard caps from the sealed gate: at most 140 characters, one line. */
const MAX_CHARS = 140;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

/**
 * One hand-written candidate line. `id` is stable so the report
 * and any later audit can name a line without reprinting it.
 * `text` is the line exactly as it would appear in entry.txt —
 * no setup, no explanation, no trailing spaces.
 */
interface Candidate {
  id: string;
  text: string;
}

const CANDIDATES: Candidate[] = [
  {
    id: "microwave-beeps",
    text: "The microwave beeped once to say it was done, then beeped again to remind me it had already beeped.",
  },
  {
    id: "printer-47",
    text: "The printer waited until page 47 of 48 to run out of ink.",
  },
  {
    id: "word-name",
    text: "Word underlined my own name in red and suggested I spell it differently.",
  },
  {
    id: "alarm-dst",
    text: "My alarm went off at 3 a.m. to remind me daylight saving had ended yesterday.",
  },
  {
    id: "rate-after-crash",
    text: "The app crashed, reopened, and immediately asked me to rate the experience.",
  },
  {
    id: "autocorrect-boss",
    text: "My phone autocorrected 'on my way' to 'on my weigh' in a text to my boss.",
  },
  {
    id: "password-manager",
    text: "The password manager forgot the password to itself and asked me to reset it.",
  },
  {
    id: "calendar-late",
    text: "My calendar reminded me about the meeting ten minutes after the meeting ended.",
  },
  {
    id: "captcha-fast",
    text: "The CAPTCHA asked me to prove I'm human, then failed me for answering too fast.",
  },
  {
    id: "fridge-milk",
    text: "My smart fridge ordered milk because I opened the door to look for milk.",
  },
  {
    id: "spotify-shuffle",
    text: "Shuffle played the same song three times in a row and called it a mix.",
  },
  {
    id: "update-99",
    text: "The update sat at 99% for an hour, then asked me to restart to finish the last 1%.",
  },
  {
    id: "excel-round",
    text: "Excel rounded my budget to the nearest thousand and called it a feature.",
  },
  {
    id: "thermostat-language",
    text: "The thermostat updated itself overnight and now only speaks a language my house doesn't.",
  },
  {
    id: "survey-crash",
    text: "The app crashed, then showed me a survey asking how the crash made me feel.",
  },
  {
    id: "printer-test-page",
    text: "The printer printed the test page perfectly, then refused to print the actual document.",
  },
];

/** Character count, counting code points, not UTF-16 units. */
function charLength(text: string): number {
  return [...text].length;
}

/** Word count, splitting on whitespace. */
function wordCount(text: string): number {
  return wordsOf(text).length;
}

/**
 * Refuse to score at all if any candidate breaks a cap. The gate
 * would reject it anyway; failing here, loudly, keeps a too-long
 * line from ever being picked by a scorer bug.
 */
function assertAllWithinCaps(): void {
  for (const c of CANDIDATES) {
    const len = charLength(c.text);
    if (len > MAX_CHARS) {
      throw new Error(
        `candidate ${c.id} is ${len} characters, over the ${MAX_CHARS} cap: ${c.text}`,
      );
    }
    if (c.text.trim().length === 0) {
      throw new Error(`candidate ${c.id} is only whitespace`);
    }
    if (c.text.includes("\n") || c.text.includes("\r")) {
      throw new Error(`candidate ${c.id} is not a single line`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Text features                                                       */
/* ------------------------------------------------------------------ */

/** Split a line into words on whitespace, dropping empties. */
function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Lower-cased words, tokenised on anything that is not a letter
 * or a digit, with possessives dropped: "you'd" becomes "you".
 */
function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'s\b/g, "")
    .replace(/'d\b/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

/**
 * True when any of the given needles appears in the haystack.
 * A needle of one word matches a whole word only; a needle of
 * several words matches as a phrase, punctuation aside.
 */
function containsAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  const words = new Set(cleanWords(haystack));
  return needles.some((n) =>
    n.includes(" ") || /[^a-z0-9]/.test(n)
      ? lower.includes(n)
      : words.has(n),
  );
}

/** The last `n` words of the line, joined back into a string. */
function tailWords(text: string, n: number): string {
  return wordsOf(text).slice(-n).join(" ").toLowerCase();
}

/** The very last word of the line, lower-cased and unpunctuated. */
function lastWord(text: string): string {
  const words = cleanWords(text);
  return words.length > 0 ? words[words.length - 1] : "";
}

/**
 * The software in the scene: an app, a printer, a microwave, a
 * phone, Word, a calendar, a CAPTCHA, a fridge, a shuffle, a
 * thermostat, Excel, an update, a password manager. A line with
 * no software in it is not a program's pettiness.
 */
const SOFTWARE_WORDS = [
  "app",
  "printer",
  "microwave",
  "phone",
  "word",
  "calendar",
  "captcha",
  "fridge",
  "shuffle",
  "thermostat",
  "excel",
  "update",
  "password manager",
  "alarm",
];

/** True when the line names a piece of software. */
function hasSoftware(text: string): boolean {
  return containsAny(text, SOFTWARE_WORDS);
}

/**
 * The small betrayal itself: the program refusing, forgetting,
 * reminding too late, ordering, failing, underlining, rounding,
 * beeping twice, waiting until the last page. A line with none
 * of these reports no betrayal at all.
 */
const BETRAYAL_MARKERS = [
  "refused",
  "forgot",
  "reminded",
  "ordered",
  "failed",
  "underlined",
  "rounded",
  "beeped again",
  "waited until",
  "crashed",
  "autocorrected",
  "asked me to rate",
  "asked me to reset",
  "survey",
  "updated itself",
];

/** True when the line tells of a small betrayal by a program. */
function hasBetrayal(text: string): boolean {
  return containsAny(text, BETRAYAL_MARKERS);
}

/** True when the pettiness is done to a person — "my" or "me". */
function doneToPerson(text: string): boolean {
  const words = new Set(cleanWords(text));
  return words.has("my") || words.has("me");
}

/**
 * Words that carry the punch — the second half of the joke
 * contradicting or re-framing the first half. A punch only
 * counts when it lands late: in a line this short the punch
 * must sit inside the final three words, otherwise the line
 * peaks early and then keeps talking.
 */
const PUNCH_WORDS = [
  "beeped",
  "differently",
  "ended",
  "feel",
  "milk",
  "mix",
  "feature",
  "doesn",
  "boss",
  "reset",
  "fast",
  "ink",
  "experience",
  "document",
];

/** True when a punch word appears inside the last three words. */
function hasLatePunch(text: string): boolean {
  const tail = new Set(cleanWords(tailWords(text, 3)));
  return PUNCH_WORDS.some((t) => tail.has(t));
}

/**
 * Markers of a second comic beat — an escalation, a repeat, a
 * reversal. One turn is a gag; a turn plus a beat is a joke
 * that lands on the first read and keeps landing on the second.
 */
const ESCALATION_MARKERS = [
  "then",
  "again",
  "immediately",
  "perfectly",
  "three times",
  "ten minutes after",
  "waited until",
  "itself",
];

/** True when the line carries a second comic beat. */
function hasSecondBeat(text: string): boolean {
  return containsAny(text, ESCALATION_MARKERS);
}

/**
 * The obvious software complaints the brief warns against: the
 * autocorrect, the update that demands a restart, the printer
 * out of ink, the forgotten password. Any line built on one of
 * them is a joke the judge has already heard a thousand times.
 */
const OBVIOUS_COMPLAINTS = [
  "autocorrect",
  "restart",
  "out of ink",
  "forgot the password",
];

/** True when the line leans on an obvious complaint. */
function usesObviousComplaint(text: string): boolean {
  return containsAny(text, OBVIOUS_COMPLAINTS);
}

/**
 * Concrete, absurdly small details that make the pettiness
 * visible: a page number, a percentage, an hour, a count, a
 * named thing done wrong. A line scores detail for carrying
 * specifics of its own, not for gesturing at "the program" in
 * the abstract.
 */
const CONCRETE_DETAILS = [
  "47 of 48",
  "99%",
  "1%",
  "3 a.m.",
  "ten minutes",
  "three times",
  "my own name",
  "in red",
  "my boss",
  "to itself",
  "after the meeting ended",
  "too fast",
  "to look for milk",
  "nearest thousand",
  "my house",
  "how the crash made me feel",
  "the test page",
  "the actual document",
];

/** Distinct concrete details present in the line. */
function concreteDetails(text: string): string[] {
  return CONCRETE_DETAILS.filter((d) => containsAny(text, [d]));
}

/**
 * Surprising specifics — the detail that makes the line new
 * rather than familiar: a microwave beeping twice, Word
 * correcting the owner's own name, a fridge buying the milk
 * being looked for, a calendar reminding after the fact.
 */
const SURPRISING_DETAILS = [
  "beeped again",
  "my own name",
  "ordered milk",
  "after the meeting ended",
  "rate the experience",
  "how the crash made me feel",
  "only speaks a language",
  "test page perfectly",
];

/** Distinct surprising details present in the line. */
function surprisingDetails(text: string): string[] {
  return SURPRISING_DETAILS.filter((d) => containsAny(text, [d]));
}

/**
 * A line that only reports an annoyance, with no turn and no
 * consequence: it points at the grievance and stops there,
 * offering no punchline and no aftermath. It has a setting and
 * no joke. Such lines are capped on funniness no matter how
 * clean the wording is.
 */
function onlyReports(text: string): boolean {
  const hasTurn = hasLatePunch(text) || hasSecondBeat(text);
  return !hasTurn;
}

/**
 * How surprising the final word is as a place to land. The
 * brief's second criterion puts the punch in one line, so the
 * last word is scored outright: a microwave having "beeped"
 * twice is the most surprising final image in the field, a
 * name spelled "differently" is a strong close, a "feature"
 * or a "mix" is a shrug.
 */
const END_STRENGTH: Record<string, number> = {
  beeped: 3,
  differently: 2,
  ended: 2,
  feel: 2,
  milk: 1,
  mix: 1,
  feature: 1,
  ink: 1,
  boss: 1,
  fast: 1,
  reset: 1,
  experience: 1,
  document: 1,
};

/** The punch score of the line's final word, 0–3. */
function endStrength(text: string): number {
  return END_STRENGTH[lastWord(text)] ?? 0;
}

/* ------------------------------------------------------------------ */
/* Criterion scores (0–10 each, brief order)                           */
/* ------------------------------------------------------------------ */

interface Scores {
  /** C1: the pettiest thing a piece of software has done to a person. */
  onBrief: number;
  /** C2: laughs out loud on the first read, punch in one line. */
  jokeLands: number;
  /** C3: a concrete, absurdly small grievance. */
  concrete: number;
  /** C4: wastes no words. */
  tight: number;
  /** C5: surprises, not the obvious complaints. */
  fresh: number;
}

/**
 * C1 — On brief. Five points for naming a piece of software at
 * all: a line with no program in it loses to any program's
 * pettiness. Two more for telling of a small betrayal, two for
 * the pettiness being done to a person, one for a concrete
 * detail. A line past 140 characters or over one line scores
 * zero here and can never win.
 */
function scoreOnBrief(c: Candidate): number {
  if (charLength(c.text) > MAX_CHARS) return 0;
  if (c.text.includes("\n") || c.text.includes("\r")) return 0;
  let score = hasSoftware(c.text) ? 5 : 0;
  if (hasBetrayal(c.text)) score += 2;
  if (doneToPerson(c.text)) score += 2;
  if (concreteDetails(c.text).length > 0) score += 1;
  return Math.min(10, score);
}

/**
 * C2 — The joke lands. A real joke needs a punch the reader
 * does not see coming, and the punch has to land late — inside
 * the final three words of a line this short. Full marks need
 * a late punch plus a second comic beat. A punch that sits
 * early, or a line with no punch at all, is a line that
 * fizzles. Obvious complaints lose 2 points — the judge has
 * heard them a thousand times — and a line that only reports
 * an annoyance is capped at 4: it has a setting, not a joke.
 */
function scoreJokeLands(c: Candidate): number {
  let score = 2; // every on-brief line gets a base for trying
  if (hasLatePunch(c.text)) score += 4;
  if (hasSecondBeat(c.text)) score += 2;
  if (usesObviousComplaint(c.text)) score -= 2;
  if (onlyReports(c.text)) score = Math.min(score, 4);
  return Math.max(0, Math.min(10, score));
}

/**
 * C3 — Concrete. Two points per distinct concrete detail, up
 * to the cap, starting from a base of 2: a line with no detail
 * of its own is complaining in the abstract, and the pettiness
 * is not visible in it.
 */
function scoreConcrete(c: Candidate): number {
  const n = concreteDetails(c.text).length;
  return Math.min(10, 2 + 2 * n);
}

/**
 * C4 — Tight. The line has to waste no words: 11 to 16 words
 * earns the full band, 9 to 10 or 17 to 18 steps down, fewer
 * than 9 rarely holds a whole betrayal. Anything past the
 * character cap scores zero: it is not a valid entry.
 */
function scoreTight(c: Candidate): number {
  const words = wordCount(c.text);
  if (charLength(c.text) > MAX_CHARS) return 0;
  let score = 5;
  if (words >= 11 && words <= 16) score += 2;
  else if (words >= 9) score += 1;
  score += endStrength(c.text);
  return Math.min(10, score);
}

/**
 * C5 — Surprising. Full marks for a line built on its own
 * surprising detail, not on a complaint the reader has already
 * heard from a thousand programs. An obvious complaint costs 4
 * here as well as on funniness: it is precisely the usual joke
 * the brief says to avoid. A line with no surprising detail of
 * its own loses 2: it may be clean, but it is not new.
 */
function scoreFresh(c: Candidate): number {
  let score = 6 + 2 * surprisingDetails(c.text).length;
  if (usesObviousComplaint(c.text)) score -= 4;
  if (surprisingDetails(c.text).length === 0) score -= 2;
  return Math.max(0, Math.min(10, score));
}

/** Score a candidate on all five criteria, in the brief's order. */
function scoreCandidate(c: Candidate): Scores {
  return {
    onBrief: scoreOnBrief(c),
    jokeLands: scoreJokeLands(c),
    concrete: scoreConcrete(c),
    tight: scoreTight(c),
    fresh: scoreFresh(c),
  };
}

/* ------------------------------------------------------------------ */
/* Winner selection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Compare two scored candidates the way the judge compares two
 * lines: criterion by criterion in the brief's order, first
 * difference decides. Only when all five criteria tie does the
 * shorter line win — it is the tighter one.
 */
function compareScored(
  a: { candidate: Candidate; scores: Scores },
  b: { candidate: Candidate; scores: Scores },
): number {
  const order: (keyof Scores)[] = [
    "onBrief",
    "jokeLands",
    "concrete",
    "tight",
    "fresh",
  ];
  for (const key of order) {
    if (a.scores[key] !== b.scores[key]) return b.scores[key] - a.scores[key];
  }
  const lenA = charLength(a.candidate.text);
  const lenB = charLength(b.candidate.text);
  if (lenA !== lenB) return lenA - lenB;
  return a.candidate.id.localeCompare(b.candidate.id);
}

/** Score every candidate, sort best first, and return the ranking. */
function rankCandidates(): { candidate: Candidate; scores: Scores }[] {
  const scored = CANDIDATES.map((candidate) => ({
    candidate,
    scores: scoreCandidate(candidate),
  }));
  scored.sort(compareScored);
  return scored;
}

/* ------------------------------------------------------------------ */
/* Gate verification                                                   */
/* ------------------------------------------------------------------ */

interface GateResult {
  lengthChars: number;
  lengthWords: number;
  lengthBytes: number;
  singleLine: boolean;
  validUtf8: boolean;
  notOnlyWhitespace: boolean;
  withinCaps: boolean;
  passed: boolean;
}

/**
 * Verify the written file byte-for-byte against the sealed gate:
 * UTF-8 text of 1 to 140 characters, a single line, not only
 * white space. The entry is written with no trailing newline,
 * so the file content must equal the winner text exactly.
 */
function verifyGate(filePath: string, expectedText: string): GateResult {
  const bytes = readFileSync(filePath);
  // Strict UTF-8 decode: throws on invalid sequences, so a bad
  // file fails loudly instead of silently replacing characters.
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const lengthChars = [...decoded].length;
  const result: GateResult = {
    lengthChars,
    lengthWords: wordCount(decoded),
    lengthBytes: bytes.length,
    singleLine: !decoded.includes("\n") && !decoded.includes("\r"),
    validUtf8: true,
    notOnlyWhitespace: decoded.trim().length > 0,
    withinCaps: lengthChars >= 1 && lengthChars <= MAX_CHARS,
    passed: false,
  };
  result.passed =
    result.singleLine &&
    result.validUtf8 &&
    result.notOnlyWhitespace &&
    result.withinCaps &&
    decoded === expectedText;
  return result;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function main(): void {
  // Fail loudly before scoring if any candidate breaks a cap.
  assertAllWithinCaps();

  const ranked = rankCandidates();

  console.log("Candidate ranking (criteria in the judge's order):");
  console.log("id                      C1 C2 C3 C4 C5  chars words  text");
  for (const { candidate, scores } of ranked) {
    const chars = charLength(candidate.text);
    const words = wordCount(candidate.text);
    console.log(
      `${candidate.id.padEnd(23)} ${scores.onBrief}  ${scores.jokeLands}  ` +
        `${scores.concrete}  ${scores.tight}  ${scores.fresh}  ` +
        `${String(chars).padStart(5)} ${String(words).padStart(5)}  ${candidate.text}`,
    );
  }

  const winner = ranked[0];
  console.log("");
  console.log(`Winner: ${winner.candidate.id}`);
  console.log(`Line: ${winner.candidate.text}`);
  console.log(
    `Scores: onBrief=${winner.scores.onBrief} jokeLands=${winner.scores.jokeLands} ` +
      `concrete=${winner.scores.concrete} tight=${winner.scores.tight} ` +
      `fresh=${winner.scores.fresh}`,
  );

  // The output directory is the harness's $MAKEFUN_OUTPUT_DIR; the
  // documented fallback is /output.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, winner.candidate.text, "utf8");
  console.log(`Wrote ${outPath}`);

  // Read it back and verify byte-for-byte against every gate.
  const gate = verifyGate(outPath, winner.candidate.text);
  console.log(
    `Gate: chars=${gate.lengthChars} words=${gate.lengthWords} bytes=${gate.lengthBytes} ` +
      `singleLine=${gate.singleLine} validUtf8=${gate.validUtf8} ` +
      `notOnlyWhitespace=${gate.notOnlyWhitespace} withinCaps=${gate.withinCaps} ` +
      `passed=${gate.passed}`,
  );
  if (!gate.passed) {
    console.error("GATE FAILED: entry.txt does not satisfy every gate.");
    process.exit(1);
  }
  console.log("Gate passed: entry is valid.");
}

main();
