'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use and that a project can require for its own steps:
// the wait budgets, the way a part of the app is found by the label a person
// reads above it, and the readers of what the app shows.
//
// How an app of this kind works, as a tester sees it: every input and output
// is a block with a label. An action (a button, a change, an upload, a chat
// message) starts an event on the server; while it runs, each output of the
// event shows a status tracker over its block: the time, the place in the
// queue ("queue: 1/2"), "processing", or the progress the function reports
// ("2/5 steps", "Reading rows"). When the event ends the tracker hides again;
// when it fails the tracker says "Error" and a message box (a toast) opens.
//
// Waits: every wait is webship-js's own. A probe of the page is polled with
// webship-js's `pollPage` within one of two budgets from configuration (below);
// an action is followed by the World's `smartSettle()`, then by a wait for the
// app's own trackers to hide; a box or a choice is set with webship-js's
// `setChecked`, a field with `fillLocator`. No step sleeps, and no step waits
// on a time written in its code.
//
// An app is often shown inside a frame (a hosted demo page): when the World is
// switched into a frame (webship-js's iframe steps), the steps act inside it.

const { failure, humanize, isTimeout, pollPage, oneVisible, resolveAssetFile } = require('webship-js/tests/step-definitions/webship');
const fs = require('fs');
const path = require('path');

/** The wait of one lookup when nothing is configured: 10 seconds. */
const DEFAULT_WAIT = 10000;

/** The wait for an event of the app to finish when nothing is configured: 30 seconds, below webship-js's 45 s step timeout. */
const DEFAULT_JOB_WAIT = 30000;

/** The marks the framework itself puts in the page (its own test ids), named once. */
const MARK = {
  tracker: '[data-testid="status-tracker"]',
  label: '[data-testid="block-info"], [data-testid="block-label"], .header-row .label, button.label-wrap > span:first-child, div.block > div.label',
  toast: '[data-testid="toast-body"]',
  toastClose: '[data-testid="toast-close"]',
  fileName: 'td.filename',
  fileInput: 'input[type="file"]',
  accordionContent: '[data-testid="accordion-content"]',
};

/** The pack's own fixtures, for a project that has not copied them into tests/assets/. */
const PACK_ASSETS = path.resolve(__dirname, '..', 'assets');

/** A number of seconds from the environment or the pack's settings, in milliseconds; 0 when not set. */
function seconds(world, env, key) {
  const value = Number(process.env[env])
    || Number(world && world.parameters && world.parameters.gradio && world.parameters.gradio[key]);
  return value > 0 ? value * 1000 : 0;
}

/**
 * The budget of one lookup (a field, a tab, a row, a message): WEBSHIP_GRADIO_WAIT
 * (seconds), then worldParameters.gradio.wait (seconds), then minWaitTime.page
 * (milliseconds), then 10 seconds.
 */
function budget(world) {
  const own = seconds(world, 'WEBSHIP_GRADIO_WAIT', 'wait');
  if (own) return own;
  const page = Number(world && world.minWaitTime && world.minWaitTime.page);
  return page > 0 ? page : DEFAULT_WAIT;
}

/**
 * The budget of an event of the app (a function that runs on the server, its
 * time in the queue included): WEBSHIP_GRADIO_JOB_WAIT (seconds), then
 * worldParameters.gradio.jobWait (seconds), then 30 seconds. Keep it under
 * webship-js's step timeout (45 s) so the plain failure reaches the tester.
 */
function jobBudget(world) {
  return seconds(world, 'WEBSHIP_GRADIO_JOB_WAIT', 'jobWait') || DEFAULT_JOB_WAIT;
}

/**
 * The configured length of a wait, shaped like webship-js's `waitBudget(world,
 * kind)` (2.0.x after 2.0.21; not on npm yet). Until a release has it, the
 * pack keeps its own two lengths:
 *   - 'lookup', 'step', 'page': one lookup or what a step waits to see
 *     (budget above: WEBSHIP_GRADIO_WAIT, gradio.wait, minWaitTime.page, 10 s);
 *   - 'job': an event of the app to finish, its time in the queue included
 *     (jobBudget above: WEBSHIP_GRADIO_JOB_WAIT, gradio.jobWait, 30 s).
 * An unknown kind fails with the kinds there are.
 */
const KINDS = { lookup: budget, step: budget, page: budget, job: jobBudget };
function waitBudget(world, kind = 'step') {
  const of = KINDS[kind];
  if (!of) throw new Error(`waitBudget: no kind "${kind}"; the kinds are ${Object.keys(KINDS).join(', ')}.`);
  return of(world);
}

/**
 * Click a located element the way a person does, shaped like webship-js's
 * `clickLocator(page, loc, name, options)` (2.0.x after 2.0.21; not on npm
 * yet): a Playwright click (visible, stable, enabled, not covered) within the
 * lookup length, and when it cannot happen, a failure that says why, with the
 * page and the hint. No in-page click, no synthetic event.
 */
async function clickLocator(page, loc, name, { world, timeout, button, modifiers, hint } = {}) {
  try {
    await loc.first().click({ timeout: timeout || waitBudget(world, 'lookup'), button, modifiers });
  } catch (error) {
    throw failure(page, `Could not click "${name}".`, { found: humanize(error), hint });
  }
}

/** Where the steps act: the frame the World switched into, else the page. */
function root(world) {
  return world.frame || world.page;
}

/** A failure with what was looked for, what was found, the page and a hint (webship-js's `failure`). */
function fail(world, { message, hint, found }) {
  return failure(world.page, message, { found, hint });
}

/**
 * An action through Playwright's actionability (it waits for the target to be
 * visible, stable, enabled and not covered), within the lookup budget; when it
 * cannot be done, a plain failure that says why. The shape of webship-js's
 * `actOrExplain`, which is not exported.
 */
async function act(world, what, target, hint, run) {
  try {
    await run(waitBudget(world, 'lookup'));
  } catch (error) {
    throw fail(world, { message: `Could not ${what} "${target}".`, found: humanize(error), hint });
  }
}

/** White space collapsed, ends trimmed. */
function clean(text) {
  return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim();
}

/** Whether a text holds a part, white space collapsed. */
function holds(text, part) {
  return clean(text).includes(clean(part));
}

/** A list of quoted names for a message. */
function listed(values) {
  const names = [...new Set(values.map(clean).filter(Boolean))];
  return names.length ? names.map((name) => `"${name}"`).join(', ') : 'none';
}

/** A RegExp that matches a whole label, white space collapsed, letter case kept. */
function whole(text) {
  const escaped = clean(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  return new RegExp(`^\\s*${escaped}\\s*$`);
}

/** The XPath of the nearest block around a label: a div or fieldset with the class "block". */
const BLOCK_OF = 'xpath=ancestor::*[self::div or self::fieldset][contains(concat(" ", normalize-space(@class), " "), " block ")][1]';

/**
 * The block of the app a label names, the way a person finds it: the label
 * shown above a field, an output, an upload, a table or a closed section. Only
 * a visible label counts (a tab that is not open keeps its blocks hidden).
 * Fails with the labels the app shows when none is named so.
 */
async function block(world, label, kind) {
  const labels = root(world).locator(MARK.label).filter({ hasText: whole(label) });
  const visible = labels.filter({ visible: true });
  try {
    await visible.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw fail(world, { message: `Could not look for the ${kind || 'part'} "${label}".`, found: humanize(error) });
    throw fail(world, {
      message: `No ${kind || 'part'} labelled "${label}" is shown.`,
      found: `the labels shown: ${listed(await shownLabels(world))}`,
      hint: 'A label matches whole, letter case counts. Is it on another tab? Open it first: When I open the "<tab>" tab',
    });
  }
  return (await oneVisible(labels)).locator(BLOCK_OF);
}

/** The labels of the blocks shown now. */
async function shownLabels(world) {
  return root(world).locator(MARK.label).filter({ visible: true }).allInnerTexts().catch(() => []);
}

/**
 * The state of the status trackers, read in the page: for each tracker that is
 * shown, the label of its block, its text, and whether it shows an error. A
 * tracker shows while an event of its block runs, and stays with "Error"
 * after one failed.
 */
function trackerProbe() {
  const out = [];
  for (const tracker of document.querySelectorAll('[data-testid="status-tracker"]')) {
    if (tracker.classList.contains('hide') || !tracker.getClientRects().length) continue;
    const host = tracker.closest('div.block, fieldset.block') || tracker.parentElement;
    const mark = host && host.querySelector('[data-testid="block-info"], [data-testid="block-label"], .header-row .label, button.label-wrap > span');
    const text = (tracker.innerText || '').replace(/\s+/g, ' ').trim();
    out.push({ label: mark ? mark.textContent.replace(/\s+/g, ' ').trim() : '', text, error: /^Error\b/.test(text) });
  }
  return out;
}

/** The trackers shown now, read once. */
async function trackers(world) {
  try {
    return await root(world).evaluate(trackerProbe);
  } catch {
    return [];
  }
}

/** The page-side test "no event runs": no tracker is shown, or only ones that show an error. With a label, only that block's. */
function idleProbe(label) {
  const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  for (const tracker of document.querySelectorAll('[data-testid="status-tracker"]')) {
    if (tracker.classList.contains('hide') || !tracker.getClientRects().length) continue;
    if (/^Error\b/.test(norm(tracker.innerText))) continue;
    if (label !== null) {
      const host = tracker.closest('div.block, fieldset.block') || tracker.parentElement;
      const mark = host && host.querySelector('[data-testid="block-info"], [data-testid="block-label"], .header-row .label, button.label-wrap > span');
      if (!mark || norm(mark.textContent) !== norm(label)) continue;
    }
    return false;
  }
  return !document.querySelector('.gradio-container') || !/^Loading/.test(norm((document.querySelector('body') || {}).innerText));
}

/**
 * Waits until no event of the app runs (with a label, no event of that
 * output), within the event budget. Returns false when the budget runs out.
 */
async function idle(world, label) {
  return pollPage(root(world), idleProbe, label === undefined ? null : label, waitBudget(world, 'job'));
}

/**
 * After an action: the World's settle (no request in flight, the page quiet),
 * then no tracker running. Fails, listing what still runs, when the app does
 * not finish within the event budget.
 */
async function settle(world, label) {
  await world.smartSettle();
  if (!(await idle(world, label))) {
    const running = (await trackers(world)).filter((t) => !t.error);
    throw fail(world, {
      message: `The app did not finish within ${Math.round(waitBudget(world, 'job') / 1000)} seconds.`,
      found: `still running: ${running.map((t) => `"${t.label || 'an output'}" (${t.text || 'pending'})`).join(', ') || 'nothing shown'}`,
      hint: 'A slow function needs a longer wait: set worldParameters.gradio.jobWait (seconds) in cucumber.js, or WEBSHIP_GRADIO_JOB_WAIT.',
    });
  }
}

/**
 * The value an output or field shows, read in the page by its label: the text
 * of a text box, the number of a number box, the choice of a drop-down. Null
 * when no such field is shown.
 */
function valueProbe(label) {
  const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  for (const mark of document.querySelectorAll('[data-testid="block-info"], [data-testid="block-label"]')) {
    if (norm(mark.textContent) !== norm(label) || !mark.getClientRects().length) continue;
    const host = mark.closest('div.block, fieldset.block');
    const field = host && host.querySelector('textarea, input:not([type="file"]):not([type="range"]):not([type="checkbox"]):not([type="radio"])');
    if (field) return field.value;
  }
  return null;
}

/**
 * The page-side test of a field's value: `mode` is "has" (the value holds
 * `want`), "exact" (it is `want`) or "empty"; `negate` turns it around. False
 * while no field of that label is shown.
 */
function valueTestProbe({ label, want, mode, negate }) {
  const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  let value = null;
  for (const mark of document.querySelectorAll('[data-testid="block-info"], [data-testid="block-label"]')) {
    if (norm(mark.textContent) !== norm(label) || !mark.getClientRects().length) continue;
    const host = mark.closest('div.block, fieldset.block');
    const field = host && host.querySelector('textarea, input:not([type="file"]):not([type="range"]):not([type="checkbox"]):not([type="radio"])');
    if (field) { value = field.value; break; }
  }
  if (value === null) return false;
  const hit = mode === 'empty' ? norm(value) === '' : mode === 'exact' ? norm(value) === norm(want) : norm(value).includes(norm(want));
  return negate ? !hit : hit;
}

/**
 * Waits (web-first) until the value of a field passes a test, within the
 * event budget, since an output fills when its event ends. Returns whether it
 * did, and the value read last (null when no such field is shown).
 */
async function valueUntil(world, label, want, mode, negate) {
  const ok = await pollPage(root(world), valueTestProbe, { label, want, mode, negate: !!negate }, waitBudget(world, 'job'));
  const value = await root(world).evaluate(valueProbe, label).catch(() => null);
  return { ok, value };
}

/** Finds a fixture: the project's tests/assets/ and root (webship-js's `resolveAssetFile`), then this pack's own. */
function assetFile(world, name) {
  try {
    return resolveAssetFile(world, name);
  } catch (error) {
    const own = path.resolve(PACK_ASSETS, String(name).trim());
    if (fs.existsSync(own)) return own;
    throw error;
  }
}

/** The folder downloads are kept in during a run. */
function downloadDir() {
  const dir = path.join(require('os').tmpdir(), 'webship-gradio-downloads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

module.exports = {
  DEFAULT_WAIT,
  DEFAULT_JOB_WAIT,
  MARK,
  BLOCK_OF,
  budget,
  jobBudget,
  waitBudget,
  clickLocator,
  root,
  fail,
  act,
  clean,
  holds,
  listed,
  whole,
  block,
  shownLabels,
  trackerProbe,
  trackers,
  idleProbe,
  idle,
  settle,
  valueProbe,
  valueTestProbe,
  valueUntil,
  assetFile,
  downloadDir,
};
