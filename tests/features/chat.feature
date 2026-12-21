@chat
Feature: A chat turn
  As a tester of a chat app
  I want to send a message and read the answer
  So that I can check what the assistant says

  Background:
    Given I open the app
    When I open the "Chat" tab

  Scenario: Send a message and read the answer
    Then the chat should hold 0 messages
    When I send "Hello there" in the chat
    Then the chat should answer "You said: Hello there"
    And the chat should show the message "Hello there"
    And the chat should hold 2 messages
    When I send "How are you?" in the "Echo chat" chat
    Then the "Echo chat" chat should answer "You said: How are you?"
    And the chat should not answer "Hello there"
    And the chat should hold 4 messages

  Scenario: A sample message, then a cleared chat
    When I send the chat example "How are you?"
    Then the chat should answer "You said: How are you?"
    When I clear the chat
    Then the chat should hold 0 messages
    And the chat should not show the message "How are you?"
