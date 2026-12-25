import { fill, forHtml } from './fill.mjs';
import { GREETING, HTML, SUBJECT, TEXT } from './templates.mjs';

/** The letter for one member. */
export function makeLetter(member, news) {
  const greeting = fill(GREETING, member);
  const plain = { ...member, greeting };
  const safe = Object.fromEntries(Object.entries(plain).map(([key, value]) => [key, forHtml(value)]));
  return {
    subject: fill(SUBJECT, member),
    text: fill(TEXT, { ...plain, news: news.text }),
    html: fill(HTML, { ...safe, news: news.html })
  };
}
