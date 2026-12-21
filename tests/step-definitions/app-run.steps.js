'use strict';

// The run of the app: opening it, waiting for an event to finish, the
// progress and the place in the queue an output shows while it waits, an
// output that failed, and the message boxes (toasts) the app opens.
//
// What a person sees while a function runs on the server: over each output of
// the event, a status tracker with the time, "queue: 1/2" while the event
// waits for a free place, "processing", then the progress the function
// reports ("2/5 steps", its description). When the event ends the tracker
// hides; when it fails the tracker says "Error" and a toast opens with the
// message. The steps read exactly that.

const { Then, When } = require('@cucumber/cucumber');
const { gotoUrl, resolveUrl, pollPage } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

/** The page-side test "the app has mounted": its container is there and the "Loading..." text is gone. */
function mountedProbe() {
  const app = document.querySelector('.gradio-container');
  return !!app && !!app.querySelector('.main, main, [role="tablist"], .block');
}

/**
 * Open the app, at its address or at a path of it, and wait until it has
 * mounted and runs no event (an app may run events when it loads).
 *
 * Example #1: Given I open the app
 * Example #2: When I open the app at "/"
 * Example #3: Given we open the app
 * Example #4: When I open the app at "/?view=compact"
 * Example #5: Given I open the app at "http://127.0.0.1:7860/"
 */
When(/^(?:I |we )*open the app(?: at "([^"]*)")?$/, async function (where) {
  const page = this.page;
  await gotoUrl(page, resolveUrl(this.launchUrl, where || '/'));
  if (!(await pollPage(h.root(this), mountedProbe, null, h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, {
      message: 'The app did not show on the page.',
      found: `the page reads "${h.clean(await page.locator('body').innerText().catch(() => '')).slice(0, 120)}"`,
      hint: 'Is the app running at the launch URL? Set LAUNCH_URL to its address.',
    });
  }
  await h.settle(this);
});

/**
 * Wait until the app runs no event: every status tracker over its outputs is
 * hidden again (or shows an error). Use it after an action whose result is not
 * read at once. Fails, listing what still runs, after the event wait
 * (worldParameters.gradio.jobWait).
 *
 * Example #1: When I wait for the app to finish
 * Example #2: And we wait for the app to finish
 * Example #3: Then I wait for the app to finish
 * Example #4: When we wait for the app to finish
 * Example #5: And I wait for the app to finish
 */
When(/^(?:I |we )*wait for the app to finish$/, async function () {
  await h.settle(this);
});

/**
 * Wait until the event of one output has finished: its status tracker is
 * hidden again (or shows an error).
 *
 * Example #1: When I wait for the "Report status" output to finish
 * Example #2: And we wait for the "Results" output to finish
 * Example #3: When I wait for the "Summary" output to finish
 * Example #4: And I wait for the "Warm-up status" output to finish
 * Example #5: When I wait for the "Counts" output to finish
 */
When(/^(?:I |we )*wait for the "([^"]*)" output to finish$/, async function (label) {
  await h.block(this, label, 'output');
  await h.settle(this, label);
});

/** The tracker of an output, waited for until a test passes; with what it showed last. */
async function trackerUntil(world, label, test, arg) {
  const ok = await pollPage(h.root(world), ({ name, kind, want, negate }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim();
    for (const mark of document.querySelectorAll('[data-testid="block-info"], [data-testid="block-label"], .header-row .label, button.label-wrap > span')) {
      if (norm(mark.textContent) !== norm(name) || !mark.getClientRects().length) continue;
      const host = mark.closest('div.block, fieldset.block');
      const tracker = host && host.querySelector('[data-testid="status-tracker"]');
      const shown = !!tracker && !tracker.classList.contains('hide') && tracker.getClientRects().length > 0;
      const text = shown ? norm(tracker.innerText) : '';
      let hit = false;
      if (kind === 'progress') hit = shown && text.includes(norm(want));
      if (kind === 'queue') hit = shown && /queue:\s*\d+\s*\/\s*\d+/.test(text);
      if (kind === 'error') hit = shown && /^Error\b/.test(text);
      return negate ? !hit : hit;
    }
    return false;
  }, { name: label, kind: test, want: arg && arg.want, negate: !!(arg && arg.negate) }, h.waitBudget(world, 'job'));
  const shown = (await h.trackers(world)).find((t) => h.clean(t.label) === h.clean(label));
  return { ok, shown: shown ? shown.text : '' };
}

/**
 * An output shows a progress text while its event runs (the step waits for
 * it), or does not show it any more (the step waits for it to go). The text is
 * what the function reports: its description, "2/5 steps", "processing".
 *
 * Example #1: Then the "Report status" output should show the progress "Reading rows"
 * Example #2: And the "Report status" output should show the progress "steps"
 * Example #3: Then the "Report status" output should not show the progress "Reading rows"
 * Example #4: And the "Results" output should show the progress "processing"
 * Example #5: Then the "Warm-up status" output should show the progress "processing"
 */
Then(/^the "([^"]*)" output should( not)? show the progress "([^"]*)"$/, async function (label, not, text) {
  await h.block(this, label, 'output');
  const { ok, shown } = await trackerUntil(this, label, 'progress', { want: text, negate: !!not });
  if (!ok) {
    throw h.fail(this, {
      message: not
        ? `Expected the "${label}" output to stop showing the progress "${text}" within ${Math.round(h.waitBudget(this, 'job') / 1000)} seconds.`
        : `Expected the "${label}" output to show the progress "${text}" within ${Math.round(h.waitBudget(this, 'job') / 1000)} seconds.`,
      found: shown ? `it shows "${shown}"` : 'no progress: its event is not running',
      hint: not
        ? 'A slow function needs a longer wait: worldParameters.gradio.jobWait (seconds).'
        : 'The progress shows only while the event runs: check it right after the action, before: When I wait for the app to finish',
    });
  }
});

/**
 * An output waits in the queue ("queue: 1/2" over it): its event is queued
 * behind others that hold the places the function allows. Or it does not wait
 * there any more.
 *
 * Example #1: Then the "Report status" output should be waiting in the queue
 * Example #2: And the "Report status" output should not be waiting in the queue
 * Example #3: Then the "Results" output should be waiting in the queue
 * Example #4: And the "Warm-up status" output should not be waiting in the queue
 * Example #5: Then the "Summary" output should not be waiting in the queue
 */
Then(/^the "([^"]*)" output should( not)? be waiting in the queue$/, async function (label, not) {
  await h.block(this, label, 'output');
  const { ok, shown } = await trackerUntil(this, label, 'queue', { negate: !!not });
  if (!ok) {
    throw h.fail(this, {
      message: not
        ? `Expected the "${label}" output to leave the queue within ${Math.round(h.waitBudget(this, 'job') / 1000)} seconds.`
        : `Expected the "${label}" output to wait in the queue.`,
      found: shown ? `it shows "${shown}"` : 'no status: its event is not running',
      hint: not
        ? 'The events ahead of it take longer: set worldParameters.gradio.jobWait (seconds).'
        : 'An event waits only while others hold every place it may use; start them first, then this one.',
    });
  }
});

/**
 * An output shows that its event failed ("Error" over it), or not.
 *
 * Example #1: Then the "Summary" output should show an error
 * Example #2: And the "Total" output should show an error
 * Example #3: Then the "Summary" output should not show an error
 * Example #4: And the "Counts" output should show an error
 * Example #5: Then the "Report status" output should not show an error
 */
Then(/^the "([^"]*)" output should( not)? show an error$/, async function (label, not) {
  await h.block(this, label, 'output');
  const { ok, shown } = await trackerUntil(this, label, 'error', { negate: !!not });
  if (!ok) {
    throw h.fail(this, {
      message: not ? `Expected the "${label}" output to show no error.` : `Expected the "${label}" output to show an error.`,
      found: shown ? `it shows "${shown}"` : 'no status over it',
      hint: not ? 'Read the message the app shows: Then the app should show the message "<text>"' : 'The event may have succeeded: read the output instead.',
    });
  }
});

/** The message boxes (toasts) shown now: kind (error, warning, info, success) and text. */
async function toasts(world) {
  return h.root(world).locator(h.MARK.toast).filter({ visible: true }).evaluateAll((all) => all.map((el) => ({
    kind: ['error', 'warning', 'info', 'success'].find((k) => el.classList.contains(k)) || '',
    text: (el.innerText || '').replace(/\s+/g, ' ').trim(),
  }))).catch(() => []);
}

/**
 * The app shows a message box (a toast) that holds a text, or none does. With
 * a kind, the box must be of that kind: an error, a warning or an info.
 *
 * Example #1: Then the app should show the message "The quantity must be at least 1."
 * Example #2: And the app should show the error message "The quantity must be at least 1."
 * Example #3: Then the app should not show the message "Please enter a name."
 * Example #4: And the app should not show the error message "The quantity must be at least 1."
 * Example #5: Then the app should show the warning message "Stock is low"
 */
Then(/^the app should( not)? show the (?:(error|warning|info) )?message "([^"]*)"$/, async function (not, kind, text) {
  let box = h.root(this).locator(h.MARK.toast).filter({ hasText: text });
  if (kind) box = box.and(h.root(this).locator(`${h.MARK.toast}.${kind}`));
  try {
    await box.first().waitFor({ state: not ? 'detached' : 'visible', timeout: not ? h.waitBudget(this, 'lookup') : h.waitBudget(this, 'job') });
  } catch (error) {
    const shown = await toasts(this);
    throw h.fail(this, {
      message: not
        ? `Expected the app not to show the ${kind ? `${kind} ` : ''}message "${text}", but it does.`
        : `Expected the app to show the ${kind ? `${kind} ` : ''}message "${text}".`,
      found: `the messages shown: ${shown.length ? shown.map((t) => `${t.kind || 'message'} "${t.text}"`).join(', ') : 'none'}`,
      hint: not ? 'Close it first: When I close the message "<text>"' : 'A message box closes by itself after a while in some apps: read it right after the action.',
    });
  }
});

/**
 * Close a message box (a toast) of the app with its close button, and wait
 * until it is gone.
 *
 * Example #1: When I close the message "The quantity must be at least 1."
 * Example #2: And we close the message "Please enter a name."
 * Example #3: When I close the message "Please upload a text file first."
 * Example #4: And I close the message "quantity"
 * Example #5: When I close the message "Please choose a product."
 */
When(/^(?:I |we )*close the message "([^"]*)"$/, async function (text) {
  const box = h.root(this).locator(h.MARK.toast).filter({ hasText: text });
  try {
    await box.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch {
    const shown = await toasts(this);
    throw h.fail(this, {
      message: `No message box reads "${text}".`,
      found: `the messages shown: ${shown.length ? shown.map((t) => `"${t.text}"`).join(', ') : 'none'}`,
      hint: 'Check it first: Then the app should show the message "<text>"',
    });
  }
  await h.clickLocator(this.page, box.first().locator(h.MARK.toastClose), `the close button of the message ${text}`, { world: this, hint: 'Is another box over it?' });
  try {
    await box.first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'lookup') });
  } catch {
    throw h.fail(this, { message: `The message "${text}" did not close.`, hint: 'Is it opened again by another event?' });
  }
});
