'use strict';

// The layout of the app: tabs, closed sections (accordions) and the examples
// block that fills the inputs with a sample.
//
// Tabs are a tab list (role tab, `aria-selected`) over one tab panel. A closed
// section is a button with its label and an arrow; its content shows when it
// is open. Its button states nothing for assistive technology (no
// `aria-expanded`), so its state is read from what shows: the content.
// An examples block is a table under its label; a click on a row fills the
// inputs with that sample (the app may ask its server for it first).

const { Then, When } = require('@cucumber/cucumber');
const { ifShown, isTimeout, oneVisible } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

/** The tab of a name, or a failure that lists the tabs shown. */
async function tab(world, name) {
  const tabs = h.root(world).getByRole('tab');
  const wanted = h.root(world).getByRole('tab', { name, exact: true });
  try {
    await wanted.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(world, {
      message: `No tab "${name}" is shown.`,
      found: `the tabs: ${h.listed(await tabs.filter({ visible: true }).allInnerTexts().catch(() => []))}`,
      hint: 'A tab matches whole, letter case counts.',
    });
  }
  return oneVisible(wanted);
}

/**
 * Open a tab, and wait until it is selected, its panel shows and the app has
 * finished any event the switch starts.
 *
 * Example #1: When I open the "Files" tab
 * Example #2: And I open the "Chat" tab
 * Example #3: When we open the "Report" tab
 * Example #4: And I open the "Order" tab
 * Example #5: When I open the "Files" tab
 */
When(/^(?:I |we )*open the "([^"]*)" tab$/, async function (name) {
  const found = await tab(this, name);
  await h.clickLocator(this.page, found, `the tab ${name}`, { world: this, hint: 'Is a message box or a dialog over it?' });
  try {
    await h.root(this).getByRole('tab', { name, exact: true, selected: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, { message: `The "${name}" tab did not open.`, hint: 'Is it turned off (not interactive)?' });
  }
  await h.settle(this);
});

/**
 * A tab is the open one, or not (waited for, web-first).
 *
 * Example #1: Then the "Files" tab should be open
 * Example #2: And the "Order" tab should not be open
 * Example #3: Then the "Chat" tab should be open
 * Example #4: And the "Report" tab should not be open
 * Example #5: Then the "Order" tab should be open
 */
Then(/^the "([^"]*)" tab should( not)? be open$/, async function (name, not) {
  await tab(this, name);
  try {
    await h.root(this).getByRole('tab', { name, exact: true, selected: !not }).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    const open = await h.root(this).getByRole('tab', { selected: true }).filter({ visible: true }).allInnerTexts().catch(() => []);
    throw h.fail(this, {
      message: `Expected the "${name}" tab ${not ? 'not ' : ''}to be open.`,
      found: `the open tab: ${h.listed(open)}`,
      hint: `Open it first: When I open the "${not ? '<another>' : name}" tab`,
    });
  }
});

/** The button and the content of a closed section (an accordion), by its label. */
async function section(world, label) {
  const buttons = h.root(world).locator('button.label-wrap').filter({ has: h.root(world).locator('span').filter({ hasText: h.whole(label) }) });
  try {
    await buttons.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    const shown = await h.root(world).locator('button.label-wrap > span:first-child').filter({ visible: true }).allInnerTexts().catch(() => []);
    throw h.fail(world, {
      message: `No section "${label}" is shown.`,
      found: `the sections: ${h.listed(shown)}`,
      hint: 'A section matches whole, letter case counts. Is it on another tab? Open it first: When I open the "<tab>" tab',
    });
  }
  const button = await oneVisible(buttons);
  return { button, content: button.locator(h.BLOCK_OF).locator(h.MARK.accordionContent).first() };
}

/** Whether a section shows its content now, read once. */
async function isOpen(content) {
  return content.evaluate((el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0).catch(() => false);
}

/** Waits until a section is open or closed; false when the budget runs out. */
async function sectionState(world, content, open) {
  try {
    await content.waitFor({ state: open ? 'visible' : 'hidden', timeout: h.waitBudget(world, 'lookup') });
    return true;
  } catch (error) {
    if (!isTimeout(error)) throw error;
    return false;
  }
}

/**
 * Open or close a section (an accordion) with its button. A section already in
 * that state is left as it is.
 *
 * Example #1: When I open the "Price list" section
 * Example #2: And I close the "Price list" section
 * Example #3: When we open the "Price list" section
 * Example #4: And I open the "Advanced settings" section
 * Example #5: When I close the "Advanced settings" section
 */
When(/^(?:I |we )*(open|close) the "([^"]*)" section$/, async function (how, label) {
  const { button, content } = await section(this, label);
  const wanted = how === 'open';
  if ((await isOpen(content)) !== wanted) {
    await h.clickLocator(this.page, button, `the section ${label}`, { world: this, hint: 'Is a message box over it?' });
  }
  if (!(await sectionState(this, content, wanted))) {
    throw h.fail(this, { message: `The "${label}" section did not ${how}.`, hint: 'Is the app busy? When I wait for the app to finish' });
  }
  await h.settle(this);
});

/**
 * A section is open or closed (waited for, web-first).
 *
 * Example #1: Then the "Price list" section should be open
 * Example #2: And the "Price list" section should be closed
 * Example #3: Then the "Advanced settings" section should be closed
 * Example #4: And the "Price list" section should be open
 * Example #5: Then the "Advanced settings" section should be open
 */
Then(/^the "([^"]*)" section should be (open|closed)$/, async function (label, how) {
  const { content } = await section(this, label);
  if (!(await sectionState(this, content, how === 'open'))) {
    throw h.fail(this, {
      message: `Expected the "${label}" section to be ${how}.`,
      found: `it is ${how === 'open' ? 'closed' : 'open'}`,
      hint: `${how === 'open' ? 'Open' : 'Close'} it first: When I ${how === 'open' ? 'open' : 'close'} the "${label}" section`,
    });
  }
});

/** The examples block of a label (or the only one shown): its table of samples. */
async function examples(world, label) {
  const root = h.root(world);
  const blocks = label
    ? root.locator(h.MARK.label).filter({ hasText: h.whole(label) }).locator(h.BLOCK_OF).filter({ has: root.locator('[data-testid^="dataset-cell-"]') })
    : root.locator('div.block').filter({ has: root.locator('[data-testid^="dataset-cell-"]') }).filter({ visible: true });
  try {
    await blocks.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(world, {
      message: label ? `No examples labelled "${label}" are shown.` : 'No examples are shown.',
      found: `the labels shown: ${h.listed(await h.shownLabels(world))}`,
      hint: 'Is it on another tab? Open it first: When I open the "<tab>" tab',
    });
  }
  const visible = blocks.filter({ visible: true });
  if (!label && (await visible.count()) > 1) {
    throw h.fail(world, { message: 'More than one examples block is shown.', hint: 'Name it: When I use the example "<sample>" of "<label>"' });
  }
  return visible.first();
}

/**
 * Use a sample of an examples block: a click on its row (found by a text in
 * it, such as the first value), which fills the inputs with it. The step
 * waits until the app has filled them.
 *
 * Example #1: When I use the example "Grace"
 * Example #2: And I use the example "Ada" of "Sample orders"
 * Example #3: When we use the example "Alan" of "Sample orders"
 * Example #4: And I use the example "Espresso"
 * Example #5: When I use the example "Cocoa" of "Sample orders"
 */
When(/^(?:I |we )*use the example "([^"]*)"(?: of "([^"]*)")?$/, async function (sample, label) {
  const host = await examples(this, label);
  const rows = host.locator('tr').filter({ has: h.root(this).locator('[data-testid^="dataset-cell-"]') });
  const row = rows.filter({ has: h.root(this).locator('[data-testid^="dataset-cell-"]').filter({ hasText: h.whole(sample) }) });
  if (!(await ifShown(row, h.waitBudget(this, 'lookup')))) {
    const offered = await rows.evaluateAll((all) => all.map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
    throw h.fail(this, {
      message: `No example "${sample}"${label ? ` in "${label}"` : ''}.`,
      found: `the examples: ${h.listed(offered)}`,
      hint: 'A sample is found by the whole text of one of its cells, such as its first value.',
    });
  }
  await h.clickLocator(this.page, row.first().locator('[data-testid^="dataset-cell-"]').filter({ hasText: h.whole(sample) }), `the example ${sample}`, { world: this, hint: 'Is the table covered?' });
  await h.settle(this);
});
