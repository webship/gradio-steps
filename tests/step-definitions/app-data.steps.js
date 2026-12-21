'use strict';

// Tables (data frames): a grid named by its label (`role="grid"` with
// `aria-label`), its column headers, and its rows of cells. The grid states
// how many rows it has (`aria-rowcount`, the header row included), so a count
// holds for a long table too; reading rows reads the rows the grid has drawn.
//
// An output table fills when its event ends, so every check waits for it,
// web-first, within the event wait.

const { Then } = require('@cucumber/cucumber');
const { isTimeout, oneVisible, pollPage } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

/** The grid of a table, by its label. */
async function grid(world, label) {
  const grids = h.root(world).getByRole('grid', { name: label, exact: true });
  try {
    await grids.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    const shown = await h.root(world).getByRole('grid').filter({ visible: true }).evaluateAll((all) => all.map((g) => g.getAttribute('aria-label') || '')).catch(() => []);
    throw h.fail(world, {
      message: `No table labelled "${label}" is shown.`,
      found: `the tables shown: ${h.listed(shown)}`,
      hint: 'A label matches whole, letter case counts. Is it in a closed section, or on another tab? When I open the "<label>" section',
    });
  }
  return oneVisible(grids);
}

/** The rows of a grid as lists of cell texts (header row left out). Read in the page. */
function rowsProbe(el) {
  // Only the rows a person sees: the grid also keeps a hidden copy of a row to size its columns.
  return [...el.querySelectorAll('[role="row"]')]
    .filter((tr) => !tr.closest('[aria-hidden="true"]') && tr.querySelector('[role="gridcell"]'))
    .map((tr) => [...tr.querySelectorAll('[role="gridcell"]')].map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim()))
    .filter((cells) => cells.length && cells.some(Boolean));
}

/** The page-side count of a grid's data rows, by its label: aria-rowcount less the header row. */
function rowCountProbe({ label, want, negate }) {
  const g = [...document.querySelectorAll('[role="grid"]')].find((el) => el.getAttribute('aria-label') === label && el.getClientRects().length);
  if (!g) return false;
  const count = Math.max(0, Number(g.getAttribute('aria-rowcount') || 0) - 1);
  return (count === want) !== negate;
}

/**
 * A table has a number of rows (its header left out), or not. Read from the
 * count the table states, so it holds for a long table too.
 *
 * Example #1: Then the "Products" table should have 4 rows
 * Example #2: And the "Results" table should have 5 rows
 * Example #3: Then the "Results" table should not have 0 rows
 * Example #4: And the "Results" table should have 10 rows
 * Example #5: Then the "Products" table should have 1 row
 */
Then(/^the "([^"]*)" table should( not)? have (\d+) rows?$/, async function (label, not, count) {
  const table = await grid(this, label);
  const want = Number(count);
  if (!(await pollPage(h.root(this), rowCountProbe, { label, want, negate: !!not }, h.waitBudget(this, 'job')))) {
    const states = await table.getAttribute('aria-rowcount').catch(() => null);
    throw h.fail(this, {
      message: `Expected the "${label}" table ${not ? 'not ' : ''}to have ${want} row${want === 1 ? '' : 's'}.`,
      found: `it has ${Math.max(0, Number(states || 0) - 1)}`,
      hint: 'An output table fills when its event ends: did it run? When I wait for the app to finish',
    });
  }
});

/**
 * A table has columns with these headers, in this order (a comma-separated
 * list).
 *
 * Example #1: Then the "Products" table should have the columns "Product, Kind, Price"
 * Example #2: And the "Results" table should have the columns "Number, Name, Value"
 * Example #3: Then the "Products" table should have the columns "Product, Kind, Price"
 * Example #4: And the "Results" table should have the columns "Number, Name, Value"
 * Example #5: Then the "Sales" table should have the columns "Month, Region, Total"
 */
Then(/^the "([^"]*)" table should have the columns "([^"]*)"$/, async function (label, list) {
  const table = await grid(this, label);
  const want = list.split(',').map(h.clean).filter(Boolean);
  const headers = table.getByRole('columnheader');
  try {
    await headers.first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
  }
  const shown = (await headers.allInnerTexts().catch(() => [])).map((text) => h.clean(text.replace(/⋮/g, '')));
  if (shown.join('|') !== want.join('|')) {
    throw h.fail(this, {
      message: `Expected the "${label}" table to have the columns ${h.listed(want)}.`,
      found: `its columns: ${h.listed(shown)}`,
      hint: 'Columns are named whole and in order, letter case counts.',
    });
  }
});

/**
 * A table shows a row that holds a text in one of its cells (a whole cell), or
 * no such row (waited for, web-first).
 *
 * Example #1: Then the "Products" table should show a row with "Espresso"
 * Example #2: And the "Results" table should show a row with "Row 3"
 * Example #3: Then the "Products" table should not show a row with "Matcha"
 * Example #4: And the "Results" table should not show a row with "Row 9"
 * Example #5: Then the "Products" table should show a row with "Cocoa"
 */
Then(/^the "([^"]*)" table should( not)? show a row with "([^"]*)"$/, async function (label, not, text) {
  const table = await grid(this, label);
  const cell = table.getByRole('gridcell').filter({ hasText: h.whole(text) });
  try {
    await cell.first().waitFor({ state: not ? 'detached' : 'attached', timeout: h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    const rows = await table.evaluate(rowsProbe).catch(() => []);
    throw h.fail(this, {
      message: `Expected the "${label}" table ${not ? 'not ' : ''}to show a row with "${text}".`,
      found: `its rows: ${rows.length ? rows.slice(0, 8).map((r) => `[${r.join(' | ')}]`).join(', ') : 'none'}`,
      hint: 'A cell matches whole, letter case counts.',
    });
  }
});

/**
 * A table shows these rows: each row of the step's table matches one row of
 * the app's table, cell by cell, in the order of the columns given in its
 * first line (the headers).
 *
 * Example #1: Then the "Products" table should show the rows:
 * Example #2: And the "Results" table should show the rows:
 * Example #3: Then the "Products" table should show the rows:
 * Example #4: And the "Results" table should show the rows:
 * Example #5: Then the "Sales" table should show the rows:
 */
Then(/^the "([^"]*)" table should show the rows:$/, async function (label, dataTable) {
  const table = await grid(this, label);
  const want = dataTable.hashes();
  const headers = (await table.getByRole('columnheader').allInnerTexts()).map((text) => h.clean(text.replace(/⋮/g, '')));
  const missing = Object.keys(want[0] || {}).filter((name) => !headers.includes(h.clean(name)));
  if (missing.length) {
    throw h.fail(this, { message: `The "${label}" table has no column ${h.listed(missing)}.`, found: `its columns: ${h.listed(headers)}`, hint: 'Name the columns as the table heads them.' });
  }
  const matches = (rows) => want.every((row) => rows.some((cells) => Object.entries(row).every(([name, value]) => h.clean(cells[headers.indexOf(h.clean(name))]) === h.clean(value))));
  const first = want.map((row) => Object.values(row)[0]);
  // Web-first: wait until a cell of each wanted row is drawn, then compare the rows.
  for (const value of first) {
    await table.getByRole('gridcell').filter({ hasText: h.whole(value) }).first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'job') }).catch((error) => { if (!isTimeout(error)) throw error; });
  }
  const rows = await table.evaluate(rowsProbe);
  if (!matches(rows)) {
    throw h.fail(this, {
      message: `The "${label}" table does not show every row asked for.`,
      found: `its rows: ${rows.slice(0, 8).map((r) => `[${r.join(' | ')}]`).join(', ') || 'none'}`,
      hint: 'Each cell matches whole, white space collapsed, letter case counts.',
    });
  }
});
