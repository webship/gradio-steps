'use strict';

// Files: an upload field (a drop zone with "Click to Upload"), the files it
// holds once uploaded, and a file output a person downloads.
//
// An upload goes to the app's server first; when it is done, the field lists
// the file by its name in a row with its size and a download link. An output
// file is listed the same way. The download link's own name is the file's
// size ("35.0 B"), so a file is found by the name in its row, as a person
// reads it.
//
// A download is kept as webship-js's own download steps keep theirs, so its
// checks apply after this pack's step: Then the downloaded file should
// contain:, Then the downloaded file name should be "<name>".

const { Then, When } = require('@cucumber/cucumber');
const fs = require('fs');
const path = require('path');
const { humanize, ifShown, isTimeout } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

/** The rows of the files a block lists, by their names. */
function fileRow(world, host, name) {
  return host.locator('tr').filter({ has: h.root(world).locator(`${h.MARK.fileName}[aria-label="${String(name).replace(/"/g, '\\"')}"]`) });
}

/** The names of the files a block lists now. */
async function fileNames(host) {
  return host.locator(h.MARK.fileName).evaluateAll((all) => all.map((td) => td.getAttribute('aria-label') || td.innerText)).catch(() => []);
}

/**
 * Upload a file to an upload field, and wait until the field lists it (the
 * upload to the server is done) and the app has finished any event the upload
 * starts. The file is looked for in the project's tests/assets/, then the
 * project's root, then this pack's own fixtures.
 *
 * Example #1: When I upload "notes.txt" to the "Text file" field
 * Example #2: And I upload "tests/assets/notes.txt" to the "Text file" field
 * Example #3: When we upload "prices.csv" to the "Text file" field
 * Example #4: And I upload "notes.txt" to the "Attachment" field
 * Example #5: When I upload "readme.md" to the "Text file" field
 */
When(/^(?:I |we )*upload "([^"]*)" to the "([^"]*)" field$/, async function (file, label) {
  const found = h.assetFile(this, file);
  const host = await h.block(this, label, 'upload field');
  const input = host.locator(h.MARK.fileInput);
  // The file input itself is hidden behind the drop area a person clicks: wait for it to be in the page.
  const takesFiles = await input.first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') }).then(() => true, (error) => {
    if (isTimeout(error)) return false;
    throw h.fail(this, { message: `Could not look for the upload of "${label}".`, found: humanize(error) });
  });
  if (!takesFiles) {
    throw h.fail(this, {
      message: `The "${label}" field takes no upload.`,
      found: (await fileNames(host)).length ? `it lists ${h.listed(await fileNames(host))}` : 'no upload in it',
      hint: 'An output file is downloaded, not uploaded: When I download the file "<name>" from the "<label>" field',
    });
  }
  await h.act(this, 'upload a file to', label, 'Does the field take this kind of file?', (timeout) => input.first().setInputFiles(found, { timeout }));
  const name = path.basename(found);
  try {
    await fileRow(this, host, name).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, {
      message: `The "${label}" field did not list "${name}" after the upload.`,
      found: `it lists ${h.listed(await fileNames(host))}`,
      hint: 'A field refuses a kind of file it does not take: read the app\'s message: Then the app should show the message "<text>"',
    });
  }
  await h.settle(this);
});

/**
 * A file field (an upload field or a file output) lists a file by its name, or
 * not (waited for, web-first, within the event wait: an output file shows
 * when its event ends).
 *
 * Example #1: Then the "Text file" field should hold the file "notes.txt"
 * Example #2: And the "Report" field should hold the file "report.txt"
 * Example #3: Then the "Text file" field should not hold the file "notes.txt"
 * Example #4: And the "Report" field should not hold the file "report.txt"
 * Example #5: Then the "Attachment" field should hold the file "notes.txt"
 */
Then(/^the "([^"]*)" field should( not)? hold the file "([^"]*)"$/, async function (label, not, name) {
  const host = await h.block(this, label, 'file field');
  try {
    await fileRow(this, host, name).first().waitFor({ state: not ? 'detached' : 'visible', timeout: h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, {
      message: `Expected the "${label}" field ${not ? 'not ' : ''}to hold the file "${name}".`,
      found: `it lists ${h.listed(await fileNames(host))}`,
      hint: not ? `Clear it first: When I clear the "${label}" field` : `Upload it first: When I upload "${name}" to the "${label}" field`,
    });
  }
});

/**
 * Clear a file field with its "Clear" button, and wait until it lists no file.
 *
 * Example #1: When I clear the "Text file" field
 * Example #2: And we clear the "Text file" field
 * Example #3: When I clear the "Attachment" field
 * Example #4: And I clear the "Text file" field
 * Example #5: When I clear the "Report" field
 */
When(/^(?:I |we )*clear the "([^"]*)" field$/, async function (label) {
  const host = await h.block(this, label, 'file field');
  const clear = host.getByRole('button', { name: 'Clear', exact: true });
  if (!(await ifShown(clear, h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, {
      message: `The "${label}" field shows no "Clear" button.`,
      found: `it lists ${h.listed(await fileNames(host))}`,
      hint: 'A field with no file, or a read-only output, has nothing to clear.',
    });
  }
  await h.clickLocator(this.page, clear, `Clear of ${label}`, { world: this, hint: 'Is it read-only?' });
  try {
    await host.locator(h.MARK.fileName).first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, { message: `The "${label}" field still lists files after "Clear".`, found: `it lists ${h.listed(await fileNames(host))}` });
  }
  await h.settle(this);
});

/**
 * Download a file a field lists (an output file, or an uploaded one) by its
 * name, through its download link, as a person clicks it. The download is kept
 * for webship-js's checks: Then the downloaded file should contain:
 *
 * Example #1: When I download the file "report.txt" from the "Report" field
 * Example #2: And I download the file "notes.txt" from the "Text file" field
 * Example #3: When we download the file "report.txt" from the "Report" field
 * Example #4: And I download the file "summary.csv" from the "Export" field
 * Example #5: When I download the file "report.txt" from the "Report" field
 */
When(/^(?:I |we )*download the file "([^"]*)" from the "([^"]*)" field$/, async function (name, label) {
  const host = await h.block(this, label, 'file field');
  const row = fileRow(this, host, name);
  try {
    await row.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, {
      message: `The "${label}" field lists no file "${name}" to download.`,
      found: `it lists ${h.listed(await fileNames(host))}`,
      hint: 'An output file shows when its event ends: run it first, for example: When I press "<button>"',
    });
  }
  const [download] = await Promise.all([
    this.page.waitForEvent('download', { timeout: h.waitBudget(this, 'lookup') }).catch((error) => {
      throw h.fail(this, {
        message: `The link of "${name}" started no download.`,
        found: isTimeout(error) ? `no download within ${Math.round(h.waitBudget(this, 'lookup') / 1000)} seconds` : humanize(error),
        hint: 'Is it a link to a page rather than a file? Then follow it: When I click "<link>"',
      });
    }),
    h.clickLocator(this.page, row.first().getByRole('link'), `the download link of ${name}`, { world: this, hint: 'Is the link covered?' }),
  ]);
  const filename = download.suggestedFilename();
  const filePath = path.join(h.downloadDir(), filename);
  await download.saveAs(filePath);
  this._lastDownload = { path: filePath, filename, content: fs.readFileSync(filePath) };
});
