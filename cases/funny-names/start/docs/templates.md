# Templates

A template is text with blanks: `Hello {{name}}`. `fill(template, values)` puts the values in.

- A blank that has no value stays empty.
- `{{greeting}}` is made first, from its own little template, because the letter with colours
  and the plain one both start with it.
- `{{news}}` is written by the club office. In the letter with colours it is finished html.
