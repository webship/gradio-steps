@order
Feature: An order form: inputs, a button, outputs and a refusal
  As a tester of an app with a form of inputs
  I want to fill them, choose options, move a slider and press its button
  So that I can read what the outputs show once the app has finished

  Background:
    Given I open the app
    And the "Order" tab should be open

  Scenario: Price an order from every kind of input
    When I fill in "Name" with "Ada"
    And I fill in "Quantity" with "2"
    And I set the "Discount (%)" slider to "10"
    And I choose "Black tea" from the "Product" drop-down
    And I check "Gift wrap"
    And I pick "Express" for "Delivery"
    Then the "Discount (%)" slider should be at "10"
    And the "Product" drop-down should show "Black tea"
    And the "Gift wrap" checkbox should be checked
    And "Express" should be picked for "Delivery"
    And "Standard" should not be picked for "Delivery"
    When I press "Price the order"
    Then the "Summary" box should read "Ada: 2 x Black tea, 10% off, gift wrapped, Express delivery."
    And the "Total" box should read "14.2"
    And the "Summary" output should not show an error

  Scenario: The outputs are empty before the button is pressed
    Then the "Summary" box should be empty
    And the "Name" box should be empty
    And the "Product" drop-down should show "Green tea"
    And the "Discount (%)" slider should be at "0"
    And "Standard" should be picked for "Delivery"

  Scenario: A quantity under one is refused with a message
    When I fill in "Name" with "Grace"
    And I fill in "Quantity" with "0"
    And I press "Price the order"
    Then the app should show the error message "The quantity must be at least 1."
    And the "Summary" output should show an error
    And the "Summary" box should be empty
    When I close the message "The quantity must be at least 1."
    Then the app should not show the message "The quantity must be at least 1."

  Scenario: A sample order fills the form
    When I use the example "Grace" of "Sample orders"
    Then the "Name" box should read "Grace"
    And the "Product" drop-down should show "Espresso"
    And "Pickup" should be picked for "Delivery"
    When I use the example "Ada"
    Then the "Discount (%)" slider should be at "10"
    And the "Gift wrap" checkbox should be checked
    When I press "Price the order"
    Then the "Summary" box should read "Ada: 2 x Black tea"
