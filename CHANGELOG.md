# Changelog

## 2.0.1

- Brought up to the steps standard (#5): the phrase check looks for this framework's names (it looked for a map
  library's); "the table should show the rows" waits with webship-js's `eventually`, within the event wait; the
  download link is clicked through `clickLocator`, and a download that never starts fails with a plain message; the
  "is it there?" checks are bounded waits (`ifShown`), not snapshot counts. A must-fail scenario for a field that
  takes no upload.

## 2.0.0

- First release: steps for apps built with the Gradio library: opening the app, waiting until an event has finished
  (the status trackers over its outputs), the progress an output shows while its function runs, its place in the
  queue, an output that failed, and the message boxes (toasts) the app opens; sliders, drop-downs and groups of choices
  by their labels, and what a box shows; uploading a file, the files a field holds, clearing it and downloading a file
  the app made; a chat turn, its messages, its sample messages and clearing it; tabs, closed sections and examples
  blocks; tables (rows counted, columns, rows cell by cell). Every step waits on the app's own signals with webship-js's
  waits, never on a fixed time, with two lengths from configuration (`gradio.wait`, `gradio.jobWait`). A test app of
  our own (plain Python functions, no model and no network call), a DDEV build script (or this machine's Python),
  features, must-fail checks and CI on Node.js 24 and 26.
- Built on webship-js 2.0.22: its `waitBudget` (with the pack's `job` kind and settings on top) and `clickLocator`.
