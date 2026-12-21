@layout
Feature: Tabs and closed sections
  As a tester of an app laid out in tabs and sections
  I want to switch tabs and open sections
  So that I can reach what each of them holds

  Background:
    Given I open the app

  Scenario: Switch between the tabs
    Then the "Order" tab should be open
    When I open the "Report" tab
    Then the "Report" tab should be open
    And the "Order" tab should not be open
    When I open the "Order" tab
    Then the "Order" tab should be open

  Scenario: Open and close a section
    Then the "Price list" section should be closed
    When I open the "Price list" section
    Then the "Price list" section should be open
    When I close the "Price list" section
    Then the "Price list" section should be closed
