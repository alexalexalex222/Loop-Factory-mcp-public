// Did the line do anything? All the arithmetic behind that answer.
//
// The unit is the job, not the run. Three runs of one job tell you a lot about that
// job and little about others, so each job is first boiled down to one number (how
// much better it went with the line), and only those numbers are compared.

/** What a result has to look like before the tool may use each word. Written into every plan. */
export const RULES = Object.freeze({
  confidence: 0.95,
  worthCaringAbout: 0.2,
  tooEasy: 0.9,
  tooHard: 0.1,
  fewestJobs: 6
});

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Compare one line with its two controls.
 *
 * jobs: [{ id, without: [1, 0], placebo: [0, 1], line: [1, 1] }], one entry per finished
 * run, 1 for a pass. A job counts only if every group finished at least one run of it.
 * tested: how many lines this test looked at. More lines, more chances to be lucky, so
 * each one has to clear a higher bar (the allowed error is split evenly between them).
 * parts: how many yes-or-no answers one run's number is the average of. Usually one.
 */
export function compare(jobs, { tested = 1, rules = RULES, parts = 1 } = {}) {
  const counted = jobs.filter((job) => job.without.length && job.placebo.length && job.line.length);
  const rates = {
    without: rate(counted, 'without'),
    placebo: rate(counted, 'placebo'),
    line: rate(counted, 'line')
  };
  const confidence = 1 - (1 - rules.confidence) / Math.max(1, tested);
  const againstBoth = spread(counted, confidence, (job) => ({
    value: mean(job.line) - (mean(job.without) + mean(job.placebo)) / 2,
    noise: (chance(job) / parts) * (1 / job.line.length + (1 / job.without.length + 1 / job.placebo.length) / 4)
  }));
  const pair = (a, b) => spread(counted, confidence, (job) => ({
    value: mean(job[a]) - mean(job[b]),
    noise: (chance(job) / parts) * (1 / job[a].length + 1 / job[b].length)
  }));
  const result = {
    jobs: counted.length,
    left: jobs.filter((job) => !counted.includes(job)).map((job) => job.id),
    confidence,
    rates,
    ...againstBoth,
    againstWithout: pair('line', 'without'),
    againstPlacebo: pair('line', 'placebo'),
    placeboAgainstWithout: pair('placebo', 'without')
  };
  return { ...result, ...decide(result, rules) };
}

/** The four possible answers, and why. The order of the questions is part of the rule. */
function decide(r, rules) {
  const answer = (verdict, why) => ({ verdict, why });
  if (r.jobs < rules.fewestJobs) return answer('unclear', 'too-few');
  const controls = (r.rates.without + r.rates.placebo) / 2;
  const ahead = r.againstWithout.difference > 0 && r.againstPlacebo.difference > 0;
  const behind = r.againstWithout.difference < 0 && r.againstPlacebo.difference < 0;
  if (r.low > 0 && ahead) return answer('helped', 'clear');
  if (r.high < 0 && behind) return answer('hurt', 'clear');
  if (controls >= rules.tooEasy) return answer('unclear', 'too-easy');
  if (Math.max(r.rates.line, controls) <= rules.tooHard) return answer('unclear', 'too-hard');
  if (r.low > 0 || r.high < 0) return answer('unclear', 'one-control-only');
  if (r.low >= -rules.worthCaringAbout && r.high <= rules.worthCaringAbout) return answer('same', 'ruled-out');
  return answer('unclear', 'too-wide');
}

/** Average over jobs of each job's own pass rate, so a job with more runs doesn't count for more. */
function rate(jobs, group) {
  return jobs.length ? mean(jobs.map((job) => mean(job[group]))) : 0;
}

/**
 * How much a single run of this job wobbles by luck. The half added on each side keeps a
 * job that happened to pass every time from claiming it could never have failed.
 */
function chance(job) {
  const runs = [...job.without, ...job.placebo, ...job.line];
  const p = (runs.reduce((sum, run) => sum + run, 0) + 0.5) / (runs.length + 1);
  return p * (1 - p);
}

/**
 * The middle and the likely range, from one number per job. The spread between jobs is
 * used, unless luck inside the jobs alone would already spread them further.
 */
function spread(jobs, confidence, look) {
  if (jobs.length < 2) return { difference: jobs.length ? look(jobs[0]).value : 0, low: -1, high: 1 };
  const seen = jobs.map(look);
  const middle = mean(seen.map((job) => job.value));
  const between = seen.reduce((sum, job) => sum + (job.value - middle) ** 2, 0) / (jobs.length - 1);
  const luck = mean(seen.map((job) => job.noise));
  const reach = tQuantile(1 - (1 - confidence) / 2, jobs.length - 1)
    * Math.sqrt(Math.max(between, luck) / jobs.length);
  return { difference: middle, low: Math.max(-1, middle - reach), high: Math.min(1, middle + reach) };
}

/**
 * The smallest real effect a test of this size would spot four times out of five.
 * wobble: the average of p × (1 − p) over the jobs, 0.25 at worst.
 */
export function smallestEffect({ jobs, runsPerJob, tested = 1, wobble = 0.18, rules = RULES }) {
  if (jobs < rules.fewestJobs) return 1;
  const error = Math.sqrt((wobble * 1.5) / runsPerJob / jobs);
  const bar = tQuantile(1 - (1 - rules.confidence) / Math.max(1, tested) / 2, jobs - 1);
  return Math.min(1, (bar + tQuantile(0.8, jobs - 1)) * error);
}

/** If the line really does nothing, how often a test of this size would be able to say so. */
export function chanceToRuleOut({ jobs, runsPerJob, tested = 1, wobble = 0.18, rules = RULES }) {
  if (jobs < rules.fewestJobs) return 0;
  const error = Math.sqrt((wobble * 1.5) / runsPerJob / jobs);
  const reach = tQuantile(1 - (1 - rules.confidence) / Math.max(1, tested) / 2, jobs - 1) * error;
  return reach >= rules.worthCaringAbout ? 0 : 2 * tBelow((rules.worthCaringAbout - reach) / error, jobs - 1) - 1;
}

// ---- Student's t, from the incomplete beta function (Numerical Recipes, 6.4) ----

export function tQuantile(p, df) {
  if (p === 0.5) return 0;
  if (p < 0.5) return -tQuantile(1 - p, df);
  let low = 0;
  let high = 1;
  while (tBelow(high, df) < p) high *= 2;
  for (let i = 0; i < 80; i += 1) {
    const middle = (low + high) / 2;
    if (tBelow(middle, df) < p) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function tBelow(t, df) {
  return 1 - incompleteBeta(df / (df + t * t), df / 2, 0.5) / 2;
}

function incompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2)
    ? (front * betaFraction(x, a, b)) / a
    : 1 - (front * betaFraction(1 - x, b, a)) / b;
}

function betaFraction(x, a, b) {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 / Math.max(tiny, 1 - ((a + b) * x) / (a + 1));
  let h = d;
  for (let m = 1; m <= 300; m += 1) {
    const even = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
    const odd = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
    let step = 1;
    for (const term of [even, odd]) {
      d = 1 + term * d;
      d = 1 / (Math.abs(d) < tiny ? tiny : d);
      c = 1 + term / c;
      if (Math.abs(c) < tiny) c = tiny;
      step = d * c;
      h *= step;
    }
    if (Math.abs(step - 1) < 1e-12) break;
  }
  return h;
}

function logGamma(x) {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let sum = 1.000000000190015;
  g.forEach((value, i) => { sum += value / (x + 1 + i); });
  return -t + Math.log((2.5066282746310005 * sum) / x);
}

/**
 * The same comparison for amounts (seconds, tokens, lines written), as a ratio: 1.3 means
 * 30% more with the line. Side information only. It never decides the answer.
 * jobs: [{ line: [12, 14], controls: [9, 11, 10] }]
 */
export function compareAmounts(jobs, { confidence = RULES.confidence } = {}) {
  const counted = jobs
    .map((job) => ({ line: job.line.filter((n) => n > 0), controls: job.controls.filter((n) => n > 0) }))
    .filter((job) => job.line.length && job.controls.length);
  if (counted.length < 3) return null;
  const { difference, low, high } = spreadOf(counted.map((job) => Math.log(mean(job.line) / mean(job.controls))), confidence);
  return { ratio: Math.exp(difference), low: Math.exp(low), high: Math.exp(high), clear: low > 0 || high < 0 };
}

function spreadOf(values, confidence) {
  const middle = mean(values);
  const variance = values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / (values.length - 1);
  const reach = tQuantile(1 - (1 - confidence) / 2, values.length - 1) * Math.sqrt(variance / values.length);
  return { difference: middle, low: middle - reach, high: middle + reach };
}
