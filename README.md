<p align="center"><img src="https://raw.githubusercontent.com/webship/gradio-steps/2.0.x/assets/logo.svg" alt="Gradio logo" width="160"></p>

# gradio-steps

[![Test](https://github.com/webship/gradio-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/gradio-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/gradio-steps) · [GitHub](https://github.com/webship/gradio-steps) · [Issues](https://github.com/webship/gradio-steps/issues) · [Changelog](https://github.com/webship/gradio-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing apps built with [Gradio](https://www.gradio.app), the Python library behind
most machine-learning and AI demos, with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser
automation harness built on Playwright and Cucumber-js. Every app of this kind is made of the same parts, so the pack
covers what every such app has:

- **the run of the app**: opening it, waiting until an event has finished, the **progress** an output shows while its
  function runs, its **place in the queue**, an output that failed, and the message boxes the app opens;
- **inputs**: a slider, a drop-down, a group of choices, and reading what a box shows (text boxes, number boxes and
  outputs); text and number boxes are filled, and boxes ticked, with webship-js's own steps;
- **files**: an upload, the files a field holds, clearing it, and downloading a file the app made;
- **the chat**: a turn (send a message, read the answer), the messages it holds, its sample messages, clearing it;
- **the layout**: tabs, closed sections (accordions) and an examples block that fills the inputs with a sample;
- **tables**: rows counted, columns, a row with a text, rows cell by cell.

Every step waits on the app's own signals, never on the clock. While a function runs on the server, each of its
outputs shows a status tracker (the time, "queue: 1/2", "processing", the progress the function reports); when it
ends the tracker hides. A step that acts waits for the World's settle (webship-js's `smartSettle()`), then until no
tracker runs; a step that reads waits web-first for what it expects. The waits are webship-js's own (`pollPage`,
`smartSettle()`, `setChecked`, `fillLocator`), with two lengths from configuration (see [Settings](#settings)). No
step sleeps and none has a time written in its code. A failure says what was looked for, what the app shows instead,
the page and a hint.

No step phrase names the library: a scenario reads `When I set the "Discount (%)" slider to "10"`, `Then the "Report
status" output should show the progress "Reading rows"` and `When I send "Hello" in the chat`.

Gradio is under the Apache License 2.0. The pack's test app (in [`app/`](app)) is our own: a small "Tea shop desk"
with made-up data and plain Python functions behind its components: **no model and no network call**. CI builds it
with [DDEV](https://ddev.com) on the runner, on Node.js 24 and 26; it runs the whole suite twice and checks that the
app is the same after each run, then runs the assertions that must fail. See [The test app](#the-test-app) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## The first page

An app of this kind needs no sign-in of its own. A scenario opens it and waits until it has mounted:

| Step | What it does |
| --- | --- |
| `Given I open the app` | Opens the launch URL, waits until the app has mounted and runs no event |
| `Given I open the app at "/?view=compact"` | The same at a path (or an address) |

```gherkin
Scenario: Price an order
  Given I open the app
  When I fill in "Name" with "Ada"
  And I choose "Black tea" from the "Product" drop-down
  And I press "Price the order"
  Then the "Summary" box should read "Ada: 1 x Black tea"
```

## From nothing to a green run

What the machine needs: git and Node.js 24 or later with npm; for the container way, Docker and
[DDEV](https://ddev.com) too; for the way without containers, Python 3.10 or later (with [uv](https://docs.astral.sh/uv/)
if it is on the PATH). The app runs in one DDEV project (one web container, capped at 1 GB; the app needs about 200 MB),
or on this machine's Python.

**1. The app.** Each way makes the same app: the test app of the pack on Gradio 6.34.0. There are no accounts.

The pack's own build script (the one CI runs) makes it in a DDEV project. The container brings its own Python: uv,
put in the project folder, fetches it, so no image is built:

```bash
git clone https://github.com/webship/gradio-steps.git
SITE_DIR="$PWD/app" gradio-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://gradiosteps.ddev.site`. Without containers, the same script runs it with this machine's
Python (the app keeps running; its process id is in `app/app.pid`):

```bash
SITE_DIR="$PWD/app" SERVE=host PORT=8670 gradio-steps/.github/scripts/build-ddev-site.sh
```

That app answers at `http://127.0.0.1:8670`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
this framework builds the same app in a sites folder and wires this pack into the testing setup of the site. A new
workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-gradio --with-needs
bash core/scripts/plugins.sh --activate gradio --with-needs
bash core/scripts/plugins.sh --install gradio
bash dev/cmd-gradio-project.sh gradiosite --install
bash dev/cmd-tools-testing.sh gradiosite --run
```

That app answers at `https://gradiosite.ddev.site`. It has no accounts either.

**2. A test project.**

```bash
mkdir demo-tests && cd demo-tests
npm init -y
npm install --save-dev webship-js @webship-js/gradio-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its address and the
pack's two wait lengths:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/gradio-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://gradiosteps.ddev.site',
  // The test app has no accounts.
  users: {},
  // Seconds: one lookup, and an event of the app to finish (its time in the queue included).
  gradio: { wait: 10, jobWait: 30 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

Browser console noise: none. The test app logs no error, so its suite runs with `javascript.mode` `'fail'`. This
repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/gradio-steps/tests/features/`) into your `tests/features/`, or write one. A feature that
uploads a file reads it from your `tests/assets/` first, then from the pack's own (`notes.txt` ships with it):

```gherkin
@report
Feature: The report
  Scenario: The progress shows, then the result
    Given I open the app
    When I open the "Report" tab
    And I set the "Rows" slider to "5"
    And I press "Run the report"
    Then the "Report status" output should show the progress "Reading rows"
    When I wait for the "Report status" output to finish
    Then the "Report status" box should read "Done: 5 rows read."
    And the "Results" table should have 5 rows
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://gradiosteps.ddev.site npx cucumber-js
LAUNCH_URL=http://127.0.0.1:8670 npx cucumber-js                 # the app run without containers
LAUNCH_URL=https://gradiosite.ddev.site npx cucumber-js           # the Workspace's app
npx cucumber-js tests/features/chat.feature                      # one feature
CUCUMBER_TAGS=@report npx cucumber-js                            # one tag
```

The pack's features are written for its test app (its labels, buttons and data). For your own app, write the same
steps with your labels.

## Install

```bash
npm install --save-dev webship-js @webship-js/gradio-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-gradio`](https://github.com/webship/workspace-gradio) plugin builds the test app and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-gradio#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails. A part of the app is named by the label shown above it, whole, letter case counted. Every assertion
takes `not` too.

### The run of the app

| Step | What it checks or does |
| --- | --- |
| `Given I open the app` / `… at "/path"` | Opens it; waits until it has mounted and runs no event |
| `When I wait for the app to finish` | No status tracker runs (an error one is done); lists what still runs on a miss |
| `When I wait for the "Report status" output to finish` | The same for one output |
| `Then the "Report status" output should show the progress "Reading rows"` / `should not show …` | The text its tracker shows while it runs: the function's description, "2/5 steps", "processing" |
| `Then the "Report status" output should be waiting in the queue` / `should not be …` | "queue: 1/2" over it: its event waits for a free place |
| `Then the "Summary" output should show an error` / `should not show …` | "Error" over it after its event failed |
| `Then the app should show the message "…"` / `the error message "…"` / `the warning message "…"` / `the info message "…"` | A message box (toast) of that kind with that text |
| `When I close the message "…"` | Its close button, then it is gone |

### Inputs and outputs

| Step | What it checks or does |
| --- | --- |
| `When I fill in "Name" with "Ada"` | webship-js's own step: a text box or a number box by its label |
| `When I check "Gift wrap"` / `uncheck …`, `Then the "Gift wrap" checkbox should be checked` | webship-js's own steps |
| `When I set the "Discount (%)" slider to "10"` | The range takes the value, the number box beside it follows; a value past its ends fails with them |
| `Then the "Discount (%)" slider should be at "10"` | Its value |
| `When I choose "Cocoa" from the "Product" drop-down` | Opens its list, clicks the option; a miss lists the options |
| `Then the "Product" drop-down should show "Cocoa"` | Its choice |
| `When I pick "Express" for "Delivery"` | A choice of a group of radio buttons |
| `Then "Express" should be picked for "Delivery"` | The choice picked |
| `Then the "Summary" box should read "…"` / `should be empty` | A text box, number box or output; waits for its event to fill it |
| `When I press "Price the order"` | webship-js's own step: a button by its text |

### Files

| Step | What it checks or does |
| --- | --- |
| `When I upload "notes.txt" to the "Text file" field` | The file goes to the field; waits until the field lists it and the app has finished |
| `Then the "Report" field should hold the file "report.txt"` | A file listed by name, uploaded or made by the app |
| `When I clear the "Text file" field` | Its "Clear" button, then no file |
| `When I download the file "report.txt" from the "Report" field` | Its download link; then webship-js's `Then the downloaded file should contain:` and `the downloaded file name should be "…"` |

### The chat

| Step | What it checks or does |
| --- | --- |
| `When I send "Hello" in the chat` / `in the "Echo chat" chat` | Types in its message box, presses Enter, waits for the answer and for the app to finish |
| `Then the chat should answer "You said: Hello"` | The last answer of the assistant |
| `Then the chat should show the message "Hello"` | A message of either side |
| `Then the chat should hold 2 messages` | Both sides counted |
| `When I send the chat example "How are you?"` | One of its sample messages (shown while it is empty) |
| `When I clear the chat` | Its "Clear" button, then no message |

`the chat` is the only chat shown; `the "Echo chat" chat` is the one with that label.

### Layout and examples

| Step | What it checks or does |
| --- | --- |
| `When I open the "Files" tab` | Clicks it; waits until it is selected and the app has finished |
| `Then the "Files" tab should be open` | `aria-selected` |
| `When I open the "Price list" section` / `close …` | A closed section (accordion) |
| `Then the "Price list" section should be open` / `closed` | Its content shown or not |
| `When I use the example "Grace"` / `… of "Sample orders"` | A row of an examples block (found by a whole cell); waits until the inputs are filled |

### Tables

| Step | What it checks or does |
| --- | --- |
| `Then the "Products" table should have 4 rows` | The count the table states (`aria-rowcount`), so a long table counts whole |
| `Then the "Products" table should have the columns "Product, Kind, Price"` | Its headers, in order |
| `Then the "Products" table should show a row with "Espresso"` | A whole cell |
| `Then the "Products" table should show the rows:` | A table: each row matches one row of the app's, cell by cell, by column header |

## Settings

In `worldParameters.gradio` of `cucumber.js` (seconds); the environment wins:

| Setting | Environment | Default | What it is for |
| --- | --- | --- | --- |
| `wait` | `WEBSHIP_GRADIO_WAIT` | webship-js's length of the kind (lookup 5, step 10) | One lookup: a field, a tab, a row, a message |
| `jobWait` | `WEBSHIP_GRADIO_JOB_WAIT` | webship-js's `page` length, 30 | An event of the app to finish, its time in the queue included |

Keep both under webship-js's step timeout (45 s), so the plain failure reaches the tester. A function that takes
longer (a real model) gets its own run of steps: start it, check its progress, then wait for its output to finish.

The pack's waits and clicks use webship-js's helpers (2.0.22 or later): its `waitBudget(world, kind)` adds the kind
`job` and the two settings above, which win when set; otherwise the lengths are webship-js's own (`WEBSHIP_WAIT_LOOKUP`,
`_STEP`, `_PAGE`, or `worldParameters.timeouts`, and the `page` length for `job`). Clicks go through webship-js's
`clickLocator`.

An app shown inside a frame (a hosted demo page) is tested by switching into the frame first with webship-js's
`When I switch to the iframe "…"`: the pack's steps act in the frame the World is in.

## What an app of this kind does that a suite meets

- An action starts an event on the server: an output does not change at once. Read it with a step that waits (`the
  "…" box should read …`), or wait first: `When I wait for the app to finish`.
- The progress and the queue show only while the event runs; check them right after the action.
- An event that fails leaves "Error" over its outputs (until the next run) and opens a message box.
- A click on an example asks the server for the sample first (a short request), then fills the inputs.
- Uploads go to the server's temporary folder; a field lists a file once it is there.
- The download link of a file is named by the file's size ("35.0 B"); the steps find it by the file name in its row.
- A closed section's button carries no `aria-expanded`; its state is read from its content.

## The test app

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the app in a DDEV
project of type `generic`, with no database container, the web container capped at 1 GB; or, with `SERVE=host`, on
this machine's Python:

1. the test app of [`app/`](app) (`app.py`), with Gradio pinned to one release (`GRADIO_VERSION`, 6.34.0 by default).
   Its four tabs:
   - **Order**: Name, Quantity, a "Discount (%)" slider, a "Product" drop-down, a "Gift wrap" box, a "Delivery" group
     of choices, the button "Price the order" and the outputs "Summary" and "Total"; a quantity under 1 is refused with
     an error. A "Sample orders" examples block, and a closed "Price list" section with a "Products" table.
   - **Files**: a "Text file" upload, the button "Count the words", the outputs "Counts" and "Report" (a file to
     download).
   - **Chat**: an "Echo chat" that answers "You said: …", with two sample messages.
   - **Report**: a "Rows" slider, "Warm up" (a four-second job) and "Run the report" (about three seconds, with its
     progress), which share one place, so a report started during the warm-up waits in the queue; the outputs
     "Warm-up status", "Report status" and a "Results" table.
2. run by its own Python (uv fetches Python 3.12 into the project), as a daemon of the web container on port 7860 (the
   router sends the project's address to it). Analytics are off; uploads and made files go to `/tmp/gradio`, outside
   the project. It keeps nothing.

The test app ships in the npm package too (`app/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `GRADIO_VERSION`, `PYTHON_VERSION`, `SERVE`, `PORT`, `MEMORY_LIMIT`,
`START_LOCK`; `COUNTS_ONLY=1` prints what the app holds.

## Not covered

- Image, audio and video inputs and outputs, the image editor, the gallery, plots, maps, 3D models.
- Editing a table's cells, sorting and searching it; reading a table longer than its view row by row.
- The multimodal chat box (files in a message), streamed answers checked piece by piece, retry, undo and editing a
  message.
- Cancelling an event, the stop button of a stream, and events that run on a timer.
- Sign-in (an app's own login page or a hosted sign-in), the API page and the hosted share links.
- Apps rendered on the server (`ssr_mode`), multipage apps and custom components.

## Licence

MIT, see [LICENSE](LICENSE). The test app is our own code under the same licence; Gradio is Apache-2.0.

---

Logo: the Gradio icon from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the
set lists (#F97316).
