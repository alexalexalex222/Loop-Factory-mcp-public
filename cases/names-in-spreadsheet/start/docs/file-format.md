# What finance's import accepts

- One header row, then one row per record. Rows end with `\r\n`, the last one too.
- Columns are separated by a comma.
- A value that contains a comma, a double quote or a line break is wrapped in double quotes.
  A double quote inside such a value is written twice.
- All other values are written plainly, without quotes. The import counts them.
- An empty or missing value is an empty column.
- A text value that starts with `=`, `+`, `-` or `@` runs as a formula when the file is opened.
  Put a single quote `'` in front of it. Numbers are not text and stay as they are.
