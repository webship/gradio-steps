@files
Feature: Files: an upload, and a result to download
  As a tester of an app that takes a file and makes one
  I want to upload a file, run the app on it and download its result
  So that I can read what the downloaded file holds

  Background:
    Given I open the app
    When I open the "Files" tab

  Scenario: Upload a text file, count its words and download the report
    When I upload "notes.txt" to the "Text file" field
    Then the "Text file" field should hold the file "notes.txt"
    When I press "Count the words"
    Then the "Counts" box should read "3 lines, 12 words"
    And the "Report" field should hold the file "report.txt"
    When I download the file "report.txt" from the "Report" field
    Then the downloaded file name should be "report.txt"
    And the downloaded file should contain:
      """
      Words: 12
      """

  Scenario: Clear an uploaded file
    When I upload "notes.txt" to the "Text file" field
    And I clear the "Text file" field
    Then the "Text file" field should not hold the file "notes.txt"

  Scenario: Counting with no file is refused
    When I press "Count the words"
    Then the app should show the error message "Please upload a text file first."
    And the "Report" field should not hold the file "report.txt"
