'use strict';

// The chat: a conversation (a chatbot block, named by its label, or the only
// one shown) and the message box under it. A person types a message, presses
// Enter, and reads the answer; an answer may come in pieces (streamed), so a
// turn ends when the app has finished its event.
//
// Messages are the bubbles of the conversation, the person's and the
// assistant's (the framework marks them "user" and "bot").

const { Then, When } = require('@cucumber/cucumber');
const { fillLocator, ifShown, isTimeout, oneVisible, pollPage } = require('webship-js/tests/step-definitions/webship');
const h = require('./app-helpers');

const USER = '[data-testid="user"]';
const BOT = '[data-testid="bot"]';
const LOG = '[role="log"]';

/** The conversation of a chat (by its label, or the only one shown) and its message box. */
async function chat(world, label) {
  const root = h.root(world);
  let logs = root.locator(LOG);
  if (label) logs = root.locator(h.MARK.label).filter({ hasText: h.whole(label) }).locator(h.BLOCK_OF).locator(LOG);
  try {
    await logs.filter({ visible: true }).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(world, {
      message: label ? `No chat labelled "${label}" is shown.` : 'No chat is shown.',
      found: `the labels shown: ${h.listed(await h.shownLabels(world))}`,
      hint: 'Is it on another tab? Open it first: When I open the "<tab>" tab',
    });
  }
  const visible = logs.filter({ visible: true });
  if (!label && (await visible.count()) > 1) {
    throw h.fail(world, { message: 'More than one chat is shown.', hint: 'Name it by its label: When I send "<text>" in the "<label>" chat' });
  }
  const log = visible.first();
  // The message box: the text box nearest to the conversation, in the part of the app that holds both.
  const area = log.locator('xpath=ancestor::*[.//textarea[not(@disabled)]][1]');
  return { log, box: area.locator('textarea:not([disabled])').filter({ visible: true }) };
}

/** The texts of the messages of a kind (user or bot) shown in a conversation. */
async function texts(log, kind) {
  return log.locator(kind).evaluateAll((all) => all.map((el) => (el.innerText || '').replace(/\s+/g, ' ').trim())).catch(() => []);
}

/** The page-side count of a conversation's assistant messages, read through its log element. */
function botCount(el) {
  return el.querySelectorAll('[data-testid="bot"]').length;
}

/**
 * Send a message in the chat: type it in the message box, press Enter, and
 * wait for the answer: a new message of the assistant, and the app finished.
 *
 * Example #1: When I send "Hello" in the chat
 * Example #2: And I send "How are you?" in the chat
 * Example #3: When we send "Hello there" in the "Echo chat" chat
 * Example #4: And I send "What is on the menu?" in the chat
 * Example #5: When I send "Thank you" in the "Echo chat" chat
 */
When(/^(?:I |we )*send "([^"]*)" in the (?:"([^"]*)" )?chat$/, async function (message, label) {
  const { log, box } = await chat(this, label);
  const before = await log.evaluate(botCount);
  if (!(await ifShown(box, h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, { message: `The ${label ? `"${label}" ` : ''}chat shows no message box to type in.`, hint: 'Is it busy with an answer? When I wait for the app to finish' });
  }
  const input = await oneVisible(box);
  await fillLocator(this.page, input, message, 'the message box');
  await h.act(this, 'send the message', message, 'Is the message box busy?', (timeout) => input.press('Enter', { timeout }));
  const answered = await pollPage(h.root(this), ({ count }) => {
    // Read through the page: some conversation holds more assistant messages than before.
    return [...document.querySelectorAll('[role="log"]')].some((el) => el.querySelectorAll('[data-testid="bot"]').length > count);
  }, { count: before }, h.waitBudget(this, 'job'));
  if (!answered) {
    throw h.fail(this, {
      message: `The chat did not answer "${message}" within ${Math.round(h.waitBudget(this, 'job') / 1000)} seconds.`,
      found: `the last answer: "${(await texts(log, BOT)).slice(-1)[0] || 'none'}"`,
      hint: 'A slow answer needs a longer wait: worldParameters.gradio.jobWait (seconds). Did the app show an error? Then the app should show the message "<text>"',
    });
  }
  await h.settle(this);
});

/**
 * The last answer of the chat holds a text, or not (waited for, web-first: an
 * answer may still be coming in pieces).
 *
 * Example #1: Then the chat should answer "You said: Hello"
 * Example #2: And the chat should answer "Hello"
 * Example #3: Then the chat should not answer "Sorry"
 * Example #4: And the "Echo chat" chat should answer "You said: Hello there"
 * Example #5: Then the "Echo chat" chat should not answer "Error"
 */
Then(/^the (?:"([^"]*)" )?chat should( not)? answer "([^"]*)"$/, async function (label, not, text) {
  const { log } = await chat(this, label);
  const last = log.locator(BOT).last();
  let ok = true;
  try {
    if (not) await log.locator(BOT).last().filter({ hasText: text }).waitFor({ state: 'detached', timeout: h.waitBudget(this, 'lookup') });
    else await last.filter({ hasText: text }).waitFor({ state: 'visible', timeout: h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    ok = false;
  }
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the last answer of the chat ${not ? 'not ' : ''}to hold "${text}".`,
      found: `the last answer: "${(await texts(log, BOT)).slice(-1)[0] || 'none'}"`,
      hint: 'Send a message first: When I send "<text>" in the chat',
    });
  }
});

/**
 * The chat shows a message (of the person or of the assistant) that holds a
 * text, or no such message.
 *
 * Example #1: Then the chat should show the message "Hello"
 * Example #2: And the chat should show the message "You said: Hello"
 * Example #3: Then the chat should not show the message "Goodbye"
 * Example #4: And the "Echo chat" chat should show the message "How are you?"
 * Example #5: Then the "Echo chat" chat should not show the message "Hello"
 */
Then(/^the (?:"([^"]*)" )?chat should( not)? show the message "([^"]*)"$/, async function (label, not, text) {
  const { log } = await chat(this, label);
  const message = log.locator(`${USER}, ${BOT}`).filter({ hasText: text });
  try {
    await message.first().waitFor({ state: not ? 'detached' : 'visible', timeout: not ? h.waitBudget(this, 'lookup') : h.waitBudget(this, 'job') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    const all = [...(await texts(log, USER)).map((t) => `you: "${t}"`), ...(await texts(log, BOT)).map((t) => `answer: "${t}"`)];
    throw h.fail(this, {
      message: `Expected the chat ${not ? 'not ' : ''}to show the message "${text}".`,
      found: `the messages: ${all.length ? all.join(', ') : 'none'}`,
      hint: not ? 'Clear the chat first: When I clear the chat' : 'Send it first: When I send "<text>" in the chat',
    });
  }
});

/**
 * The chat holds a number of messages: the person's and the assistant's
 * together (waited for, web-first).
 *
 * Example #1: Then the chat should hold 2 messages
 * Example #2: And the chat should hold 0 messages
 * Example #3: Then the "Echo chat" chat should hold 4 messages
 * Example #4: And the chat should hold 1 message
 * Example #5: Then the chat should not hold 0 messages
 */
Then(/^the (?:"([^"]*)" )?chat should( not)? hold (\d+) messages?$/, async function (label, not, count) {
  const { log } = await chat(this, label);
  const want = Number(count);
  const all = log.locator(`${USER}, ${BOT}`);
  const ok = await pollPage(h.root(this), ({ want: n, negate }) => {
    return [...document.querySelectorAll('[role="log"]')].filter((el) => el.getClientRects().length)
      .some((el) => (el.querySelectorAll('[data-testid="user"], [data-testid="bot"]').length === n) !== negate);
  }, { want, negate: !!not }, h.waitBudget(this, 'job'));
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the chat ${not ? 'not ' : ''}to hold ${want} message${want === 1 ? '' : 's'}.`,
      found: `it holds ${await all.count()}`,
      hint: 'Each turn adds two: the message sent and the answer.',
    });
  }
});

/**
 * Clear the conversation with the chat's own "Clear" button, and wait until no
 * message is left.
 *
 * Example #1: When I clear the chat
 * Example #2: And we clear the chat
 * Example #3: When I clear the "Echo chat" chat
 * Example #4: And I clear the chat
 * Example #5: When we clear the "Echo chat" chat
 */
When(/^(?:I |we )*clear the (?:"([^"]*)" )?chat$/, async function (label) {
  const { log } = await chat(this, label);
  const host = log.locator(h.BLOCK_OF);
  const clear = host.getByRole('button', { name: /^Clear/ });
  if (!(await ifShown(clear, h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, { message: 'The chat shows no "Clear" button.', found: `${await log.locator(`${USER}, ${BOT}`).count()} messages`, hint: 'An empty chat shows none: there is nothing to clear.' });
  }
  await h.clickLocator(this.page, clear, `Clear of the ${label || 'chat'}`, { world: this, hint: 'Is a message box over it?' });
  try {
    await log.locator(`${USER}, ${BOT}`).first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw h.fail(this, { message: 'The chat still shows messages after "Clear".', found: `${await log.locator(`${USER}, ${BOT}`).count()} messages` });
  }
  await h.settle(this);
});

/**
 * Send one of the chat's own sample messages (the examples it shows while the
 * conversation is empty), and wait for the answer.
 *
 * Example #1: When I send the chat example "Hello"
 * Example #2: And I send the chat example "How are you?"
 * Example #3: When we send the chat example "Hello"
 * Example #4: And I send the chat example "What can you do?"
 * Example #5: When I send the chat example "How are you?"
 */
When(/^(?:I |we )*send the chat example "([^"]*)"$/, async function (sample) {
  const { log } = await chat(this);
  const before = await log.evaluate(botCount);
  const buttons = h.root(this).getByRole('button').filter({ hasText: h.whole(sample) }).filter({ visible: true });
  const examplesShown = log.locator('button');
  if (!(await ifShown(buttons, h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, {
      message: `The chat shows no example "${sample}".`,
      found: `its examples: ${h.listed(await examplesShown.allInnerTexts().catch(() => []))}`,
      hint: 'The examples show only while the conversation is empty: When I clear the chat',
    });
  }
  await h.clickLocator(this.page, buttons, sample, { world: this, hint: 'Is it covered?' });
  const answered = await pollPage(h.root(this), ({ count }) => [...document.querySelectorAll('[role="log"]')]
    .some((el) => el.querySelectorAll('[data-testid="bot"]').length > count), { count: before }, h.waitBudget(this, 'job'));
  if (!answered) {
    throw h.fail(this, { message: `The chat did not answer the example "${sample}".`, hint: 'A slow answer needs a longer wait: worldParameters.gradio.jobWait (seconds).' });
  }
  await h.settle(this);
});
