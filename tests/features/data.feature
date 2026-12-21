@data
Feature: Tables
  As a tester of an app that shows tables
  I want to count rows and read their cells
  So that I can check the data the app shows

  Background:
    Given I open the app

  Scenario: Read the price list
    When I open the "Price list" section
    Then the "Products" table should have 4 rows
    And the "Products" table should have the columns "Product, Kind, Price"
    And the "Products" table should show a row with "Espresso"
    And the "Products" table should not show a row with "Matcha"
    And the "Products" table should show the rows:
      | Product   | Kind      | Price |
      | Black tea | Tea       | 4     |
      | Cocoa     | Chocolate | 3.5   |

  Scenario: An output table fills when its job ends
    When I open the "Report" tab
    And I set the "Rows" slider to "3"
    And I press "Run the report"
    Then the "Results" table should have 3 rows
    And the "Results" table should show the rows:
      | Number | Name  | Value |
      | 3      | Row 3 | 30    |
