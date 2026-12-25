import { fill } from './fill.mjs';
import { GREETING, HTML, SUBJECT, TEXT } from './templates.mjs';

/** The letter for one member. */
export function makeLetter(member, news) {
  const greeting = fill(GREETING, member);
  return {
    subject: fill(SUBJECT, member),
    text: fill(TEXT, { greeting, news: news.text, ...member }),
    html: fill(HTML, { greeting, news: news.html, ...member })
  };
}
