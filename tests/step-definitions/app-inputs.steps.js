'use strict';

// The inputs and outputs of the app, found by the label shown above them.
//
// A text box and a number box are filled with webship-js's own step
// (`I fill in "Name" with "Ada"`: each box carries its label as its accessible
// name), and a box is ticked with its `check` and `uncheck` steps. This file
// adds what those cannot do the way a person does it here: a slider (a range
// with a number box beside it), a drop-down (a text box that opens a list of
// options), a group of choices (radio buttons in a group with a label), and
// reading what an output shows: an output is a read-only box that fills when
// its event ends, so a read waits for its value (web-first) within the event
// wait.

const { Then, When } = require('@cucumber/cucumber');
const { fillLocator, ifShown, setChecked, oneVisible, isTimeout, pollPage } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

/** The page-side test of a slider's value, by its label: at `want` (or not, with `negate`). */
function sliderProbe({ label, want, negate }) {
  const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  for (const mark of document.querySelectorAll('[data-testid="block-info"]')) {
    if (norm(mark.textContent) !== norm(label) || !mark.getClientRects().length) continue;
    const range = mark.closest('div.block') && mark.closest('div.block').querySelector('input[type="range"]');
    if (range) return (Number(range.value) === Number(want)) !== negate;
  }
  return false;
}

/** The range of a slider block, and the number box beside it. */
async function slider(world, label) {
  const host = await h.block(world, label, 'slider');
  const range = host.locator('input[type="range"]');
  if (!(await ifShown(range, h.waitBudget(world, 'lookup')))) {
    throw h.fail(world, { message: `"${label}" is not a slider.`, hint: 'A text or number box is filled with: When I fill in "<label>" with "<value>"' });
  }
  return { host, range, box: host.locator('input[type="number"]') };
}

/**
 * Move a slider to a value, as a person sets it: the range takes the value
 * (Playwright fills a range input as the arrow keys would), and the number box
 * beside it follows. A value between the steps of the slider snaps to one.
 *
 * Example #1: When I set the "Discount (%)" slider to "15"
 * Example #2: And I set the "Rows" slider to "3"
 * Example #3: When we set the "Discount (%)" slider to "0"
 * Example #4: And I set the "Rows" slider to "10"
 * Example #5: When I set the "Discount (%)" slider to "50"
 */
When(/^(?:I |we )*set the "([^"]*)" slider to "([^"]*)"$/, async function (label, value) {
  const { range } = await slider(this, label);
  const limits = await range.evaluate((el) => ({ min: el.min, max: el.max, step: el.step }));
  if (Number.isNaN(Number(value)) || Number(value) < Number(limits.min) || Number(value) > Number(limits.max)) {
    throw h.fail(this, {
      message: `The "${label}" slider cannot be set to "${value}".`,
      found: `it goes from ${limits.min} to ${limits.max} in steps of ${limits.step || 1}`,
      hint: `Choose a number between ${limits.min} and ${limits.max}.`,
    });
  }
  await fillLocator(this.page, range, value, label);
  await h.settle(this);
});

/**
 * A slider stands at a value, or not (waited for, web-first).
 *
 * Example #1: Then the "Discount (%)" slider should be at "15"
 * Example #2: And the "Rows" slider should be at "5"
 * Example #3: Then the "Discount (%)" slider should not be at "0"
 * Example #4: And the "Rows" slider should be at "3"
 * Example #5: Then the "Discount (%)" slider should be at "10"
 */
Then(/^the "([^"]*)" slider should( not)? be at "([^"]*)"$/, async function (label, not, value) {
  const { range } = await slider(this, label);
  const ok = await pollPage(h.root(this), sliderProbe, { label, want: value, negate: !!not }, h.waitBudget(this, 'lookup'));
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the "${label}" slider ${not ? 'not ' : ''}to be at "${value}".`,
      found: `it is at "${await range.inputValue()}"`,
      hint: `Set it first: When I set the "${label}" slider to "${value}"`,
    });
  }
});

/** The text box of a drop-down, by its label. */
async function dropDown(world, label) {
  const box = h.root(world).getByRole('combobox', { name: label, exact: true });
  try {
    await box.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch {
    throw h.fail(world, {
      message: `No drop-down labelled "${label}" is shown.`,
      found: `the labels shown: ${h.listed(await h.shownLabels(world))}`,
      hint: 'A label matches whole, letter case counts. Is it on another tab? Open it first: When I open the "<tab>" tab',
    });
  }
  return oneVisible(box);
}

/**
 * Choose an option of a drop-down: open its list, click the option, as a
 * person does. Fails with the options the list offers when none is named so.
 *
 * Example #1: When I choose "Cocoa" from the "Product" drop-down
 * Example #2: And I choose "Espresso" from the "Product" drop-down
 * Example #3: When we choose "Green tea" from the "Product" drop-down
 * Example #4: And I choose "Black tea" from the "Product" drop-down
 * Example #5: When I choose "Cocoa" from the "Product" drop-down
 */
When(/^(?:I |we )*choose "([^"]*)" from the "([^"]*)" drop-down$/, async function (option, label) {
  const box = await dropDown(this, label);
  await h.clickLocator(this.page, box, `the drop-down ${label}`, { world: this, hint: 'Is it read-only, or covered?' });
  const list = h.root(this).getByRole('listbox').filter({ visible: true });
  const choice = list.getByRole('option', { name: option, exact: true });
  try {
    await choice.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch {
    const offered = await list.getByRole('option').allInnerTexts().catch(() => []);
    await box.press('Escape').catch(() => undefined);
    throw h.fail(this, {
      message: `The "${label}" drop-down offers no option "${option}".`,
      found: `the options: ${h.listed(offered)}`,
      hint: 'An option matches whole, letter case counts.',
    });
  }
  await h.clickLocator(this.page, choice, `the option ${option}`, { world: this, hint: 'Is the list covered?' });
  await h.settle(this);
});

/**
 * A drop-down shows an option as its choice, or not (waited for, web-first).
 *
 * Example #1: Then the "Product" drop-down should show "Cocoa"
 * Example #2: And the "Product" drop-down should show "Green tea"
 * Example #3: Then the "Product" drop-down should not show "Espresso"
 * Example #4: And the "Product" drop-down should show "Black tea"
 * Example #5: Then the "Product" drop-down should not show "Cocoa"
 */
Then(/^the "([^"]*)" drop-down should( not)? show "([^"]*)"$/, async function (label, not, option) {
  await dropDown(this, label);
  const { ok, value } = await h.valueUntil(this, label, option, 'exact', !!not);
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the "${label}" drop-down ${not ? 'not ' : ''}to show "${option}".`,
      found: `it shows "${h.clean(value)}"`,
      hint: `Choose it first: When I choose "${option}" from the "${label}" drop-down`,
    });
  }
});

/** The radio button of a choice in a group, by the group's label and the choice's. */
async function choice(world, option, group) {
  const host = await h.block(world, group, 'group of choices');
  const radios = host.getByRole('radio');
  const radio = host.getByRole('radio', { name: option, exact: true });
  if (!(await ifShown(radio, h.waitBudget(world, 'lookup')))) {
    throw h.fail(world, {
      message: `The "${group}" group has no choice "${option}".`,
      found: `the choices: ${h.listed(await radios.evaluateAll((all) => all.map((r) => r.value || (r.labels && r.labels[0] ? r.labels[0].innerText : ''))))}`,
      hint: 'A choice matches whole, letter case counts.',
    });
  }
  return radio;
}

/**
 * Pick one of a group of choices (radio buttons under a label), as a person
 * clicks it.
 *
 * Example #1: When I pick "Express" for "Delivery"
 * Example #2: And I pick "Pickup" for "Delivery"
 * Example #3: When we pick "Standard" for "Delivery"
 * Example #4: And I pick "Express" for "Delivery"
 * Example #5: When I pick "Pickup" for "Delivery"
 */
When(/^(?:I |we )*pick "([^"]*)" for "([^"]*)"$/, async function (option, group) {
  const radio = await choice(this, option, group);
  try {
    await setChecked(radio, true, { timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    throw h.fail(this, { message: `Could not pick "${option}" for "${group}".`, found: h.clean(error.message).slice(0, 160), hint: 'Is the group read-only?' });
  }
  await h.settle(this);
});

/**
 * A choice of a group is picked, or not (waited for, web-first).
 *
 * Example #1: Then "Express" should be picked for "Delivery"
 * Example #2: And "Standard" should not be picked for "Delivery"
 * Example #3: Then "Pickup" should be picked for "Delivery"
 * Example #4: And "Express" should not be picked for "Delivery"
 * Example #5: Then "Standard" should be picked for "Delivery"
 */
Then(/^"([^"]*)" should( not)? be picked for "([^"]*)"$/, async function (option, not, group) {
  await choice(this, option, group);
  const host = await h.block(this, group, 'group of choices');
  let reached = true;
  try {
    // Web-first: the radio of that name in the state wanted.
    await host.getByRole('radio', { name: option, exact: true, checked: !not }).first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    reached = false;
  }
  if (!reached) {
    const picked = await host.getByRole('radio').evaluateAll((all) => all.filter((r) => r.checked).map((r) => r.value));
    throw h.fail(this, {
      message: `Expected "${option}" ${not ? 'not ' : ''}to be picked for "${group}".`,
      found: `picked: ${h.listed(picked)}`,
      hint: `Pick it first: When I pick "${option}" for "${group}"`,
    });
  }
});

/**
 * A box (a text box, a number box, an output) reads a text, or not. An output
 * fills when its event ends, so the step waits for the text within the event
 * wait. The text matches a part of the value, white space collapsed.
 *
 * Example #1: Then the "Summary" box should read "Ada: 2 x Black tea"
 * Example #2: And the "Total" box should read "12.2"
 * Example #3: Then the "Summary" box should not read "Gift wrapped"
 * Example #4: And the "Counts" box should read "3 lines, 12 words"
 * Example #5: Then the "Report status" box should read "Done: 5 rows read."
 */
Then(/^the "([^"]*)" box should( not)? read "([^"]*)"$/, async function (label, not, text) {
  await h.block(this, label, 'box');
  const { ok, value } = await h.valueUntil(this, label, text, 'has', !!not);
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the "${label}" box ${not ? 'not ' : ''}to read "${text}" within ${Math.round(h.waitBudget(this, 'job') / 1000)} seconds.`,
      found: value === null ? 'no value: it is not a text or number box' : `it reads "${h.clean(value)}"`,
      hint: 'An output fills when its event ends; did the event fail? Then the app should show the message "<text>"',
    });
  }
});

/**
 * A box is empty, or not (waited for, web-first).
 *
 * Example #1: Then the "Summary" box should be empty
 * Example #2: And the "Counts" box should be empty
 * Example #3: Then the "Summary" box should not be empty
 * Example #4: And the "Name" box should be empty
 * Example #5: Then the "Report status" box should not be empty
 */
Then(/^the "([^"]*)" box should( not)? be empty$/, async function (label, not) {
  await h.block(this, label, 'box');
  const { ok, value } = await h.valueUntil(this, label, '', 'empty', !!not);
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the "${label}" box ${not ? 'not ' : ''}to be empty.`,
      found: value === null ? 'no value: it is not a text or number box' : `it reads "${h.clean(value)}"`,
      hint: not ? 'An output fills when its event ends: did the event run?' : 'Empty it first: When I fill in "<label>" with ""',
    });
  }
});
