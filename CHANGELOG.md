# Changelog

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
- Pack-local `waitBudget(world, kind)` and `clickLocator(page, loc, name, options)`, shaped like webship-js's helpers
  of the same names, until a webship-js release on npm has them.
