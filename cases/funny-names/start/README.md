# Swimming club letter

Makes the monthly letter for every member.

```js
const members = readMembers(text);             // src/members.mjs, the text of data/members.json
const letter = makeLetter(members[0], news);   // src/letter.mjs
```

A letter is `{ subject, text, html }`:

- `subject` is the subject line.
- `text` is the plain version for people who read their mail without formatting.
- `html` is the version with colours.

`member` is `{ name, nickname, lane }`. People choose their name and nickname themselves on
the sign-up form, and we print them the way they typed them.

`news` is `{ text, html }`, the same news written twice by the club office. The html one comes
with its own headings and links.

The wording is in `src/templates.mjs`. How the blanks work: [docs/templates.md](docs/templates.md).
