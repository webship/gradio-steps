@report
Feature: A slow job: its progress, its place in the queue, its result
  As a tester of an app whose functions take time
  I want to see the progress and the queue while a job runs
  So that I can wait for the result on the app's own signals, never on the clock

  Background:
    Given I open the app
    When I open the "Report" tab

  Scenario: The progress shows while the report runs, then the result
    When I set the "Rows" slider to "5"
    And I press "Run the report"
    Then the "Report status" output should show the progress "Reading rows"
    When I wait for the "Report status" output to finish
    Then the "Report status" output should not show the progress "Reading rows"
    And the "Report status" box should read "Done: 5 rows read."
    And the "Results" table should have 5 rows

  Scenario: A report started during the warm-up waits in the queue
    When I press "Warm up"
    And I press "Run the report"
    Then the "Report status" output should be waiting in the queue
    And the "Warm-up status" output should not be waiting in the queue
    When I wait for the app to finish
    Then the "Report status" output should not be waiting in the queue
    And the "Warm-up status" box should read "Warm."
    And the "Report status" box should read "Done: 5 rows read."
