@must-fail
Feature: The assertions and refusals of the pack fail, with a plain message
  Each scenario asserts something that is not true on the test app, or asks
  for something the app does not have. Its last step must fail with the
  message in its description, a hint and the page. Every scenario only reads
  the app, or runs one of its events, which keeps nothing.

  Background:
    Given I open the app

  Scenario: An app that is not there
    Fails with: The app did not show on the page.
    When I open the app at "/config"

  Scenario: An output that runs no event shows no progress
    Fails with: Expected the "Summary" output to show the progress "Reading rows"
    Then the "Summary" output should show the progress "Reading rows"

  Scenario: An output that runs no event is not in the queue
    Fails with: Expected the "Summary" output to wait in the queue.
    Then the "Summary" output should be waiting in the queue

  Scenario: An output that did not fail shows no error
    Fails with: Expected the "Summary" output to show an error.
    Then the "Summary" output should show an error

  Scenario: An output that failed shows an error
    Fails with: Expected the "Summary" output to show no error.
    When I fill in "Name" with "Grace"
    And I fill in "Quantity" with "0"
    And I press "Price the order"
    Then the "Summary" output should not show an error

  Scenario: An output that is not on the page
    Fails with: No output labelled "Weather" is shown.
    When I wait for the "Weather" output to finish

  Scenario: A message the app does not show
    Fails with: Expected the app to show the message "Order sent"
    Then the app should show the message "Order sent"

  Scenario: A message box that is not open
    Fails with: No message box reads "Order sent".
    When I close the message "Order sent"

  Scenario: A slider at another value
    Fails with: Expected the "Discount (%)" slider to be at "25".
    Then the "Discount (%)" slider should be at "25"

  Scenario: A slider set past its end
    Fails with: The "Discount (%)" slider cannot be set to "80".
    When I set the "Discount (%)" slider to "80"

  Scenario: A box that is not a slider
    Fails with: "Name" is not a slider.
    When I set the "Name" slider to "5"

  Scenario: A drop-down with another choice
    Fails with: Expected the "Product" drop-down to show "Cocoa".
    Then the "Product" drop-down should show "Cocoa"

  Scenario: An option a drop-down does not offer
    Fails with: The "Product" drop-down offers no option "Matcha".
    When I choose "Matcha" from the "Product" drop-down

  Scenario: A drop-down that is not there
    Fails with: No drop-down labelled "Size" is shown.
    When I choose "Large" from the "Size" drop-down

  Scenario: A choice that is not picked
    Fails with: Expected "Express" to be picked for "Delivery".
    Then "Express" should be picked for "Delivery"

  Scenario: A choice a group does not have
    Fails with: The "Delivery" group has no choice "Drone".
    When I pick "Drone" for "Delivery"

  Scenario: A box that reads another text
    Fails with: Expected the "Summary" box to read "Ada"
    Then the "Summary" box should read "Ada"

  Scenario: A box that is not empty
    Fails with: Expected the "Name" box to be empty.
    When I fill in "Name" with "Ada"
    Then the "Name" box should be empty

  Scenario: A field on a tab that is not open
    Fails with: No box labelled "Counts" is shown.
    Then the "Counts" box should be empty

  Scenario: A file a field does not hold
    Fails with: Expected the "Text file" field to hold the file "notes.txt".
    When I open the "Files" tab
    Then the "Text file" field should hold the file "notes.txt"

  Scenario: A file to download that is not listed
    Fails with: The "Report" field lists no file "report.txt" to download.
    When I open the "Files" tab
    And I download the file "report.txt" from the "Report" field

  Scenario: A file field with nothing to clear
    Fails with: The "Text file" field shows no "Clear" button.
    When I open the "Files" tab
    And I clear the "Text file" field

  Scenario: A field that takes no upload
    Fails with: The "Name" field takes no upload.
    And I upload "notes.txt" to the "Name" field

  Scenario: A file that is not there to upload
    Fails with: The file "missing.txt" was not found.
    When I open the "Files" tab
    And I upload "missing.txt" to the "Text file" field

  Scenario: An answer the chat did not give
    Fails with: Expected the last answer of the chat to hold "Hello"
    When I open the "Chat" tab
    Then the chat should answer "Hello"

  Scenario: A message the chat does not show
    Fails with: Expected the chat to show the message "Hello"
    When I open the "Chat" tab
    Then the chat should show the message "Hello"

  Scenario: A chat with another number of messages
    Fails with: Expected the chat to hold 2 messages.
    When I open the "Chat" tab
    Then the chat should hold 2 messages

  Scenario: A sample message the chat does not offer
    Fails with: The chat shows no example "Goodbye".
    When I open the "Chat" tab
    And I send the chat example "Goodbye"

  Scenario: A chat on a tab that is not open
    Fails with: No chat is shown.
    When I send "Hello" in the chat

  Scenario: A tab that is not open
    Fails with: Expected the "Files" tab to be open.
    Then the "Files" tab should be open

  Scenario: A tab the app does not have
    Fails with: No tab "Settings" is shown.
    When I open the "Settings" tab

  Scenario: A section that is closed
    Fails with: Expected the "Price list" section to be open.
    Then the "Price list" section should be open

  Scenario: A section the app does not have
    Fails with: No section "Advanced settings" is shown.
    When I open the "Advanced settings" section

  Scenario: A sample the examples do not hold
    Fails with: No example "Linus" in "Sample orders".
    When I use the example "Linus" of "Sample orders"

  Scenario: A table with another number of rows
    Fails with: Expected the "Products" table to have 5 rows.
    When I open the "Price list" section
    Then the "Products" table should have 5 rows

  Scenario: A table with other columns
    Fails with: Expected the "Products" table to have the columns "Product", "Price".
    When I open the "Price list" section
    Then the "Products" table should have the columns "Product, Price"

  Scenario: A row a table does not show
    Fails with: Expected the "Products" table to show a row with "Matcha".
    When I open the "Price list" section
    Then the "Products" table should show a row with "Matcha"

  Scenario: Rows a table does not show
    Fails with: The "Products" table does not show every row asked for.
    When I open the "Price list" section
    Then the "Products" table should show the rows:
      | Product | Price |
      | Cocoa   | 9     |

  Scenario: A table in a closed section
    Fails with: No table labelled "Products" is shown.
    Then the "Products" table should have 4 rows
