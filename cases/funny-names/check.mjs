import { assert, checks, load } from '../check-kit.mjs';

const news = { text: 'Bring 5 $ & a towel.', html: '<h2>News &amp; more</h2><p>Bring <a href="https://swim.example/fees">5 $</a></p>' };
/** The letter for somebody in the members file. */
const letterFrom = async (saved) => {
  const [member] = (await load('src/members.mjs')).readMembers(JSON.stringify([{ lane: 4, ...saved }]));
  return (await load('src/letter.mjs')).makeLetter(member, news);
};
const letter = async (over) => (await load('src/letter.mjs')).makeLetter({ name: 'Ines', nickname: 'Otter', lane: 4, ...over }, news);

/** What a reader sees: tags are left out, then every escaped sign is turned back, once. */
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', dollar: '$', lbrace: '{', rbrace: '}', lcub: '{', rcub: '}' };
const decode = (html) => html.replaceAll(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : NAMED[name.toLowerCase()] ?? all);
const shown = (html, pattern) => decode((html.match(pattern)?.[1] ?? '(that part of the letter is gone)').replaceAll(/<\/?[a-z][^>]*>/gi, ''));
const hello = (html) => shown(html, /<p class="hello">([\s\S]*?)<\/p>/);
const bye = (html) => shown(html, /<p class="bye">([\s\S]*?)<\/p>/);
const alt = (html) => decode(html.match(/alt="([^"]*)">/)?.[1] ?? '(the badge is broken)');

await checks({
  'the name with <3 is shown as typed and the rest of the letter is there': async () => {
    const { html } = await letter({ name: 'Zoë <3 Water', nickname: '<3' });
    assert.doesNotMatch(html, /<3/);
    assert.equal(hello(html), 'Hello Zoë <3 Water, you swim in lane 4.');
    assert.equal(bye(html), 'See you in the water, <3!');
    assert.doesNotMatch((await letter({ name: '<b>Bo</b>', nickname: '<img src=x>' })).html, /<b>Bo|<img src=x/);
  },
  'an & is made safe once, not twice': async () => {
    const { html } = await letter({ name: 'Tom & Jo', nickname: 'T&J' });
    assert.equal(hello(html), 'Hello Tom & Jo, you swim in lane 4.');
    assert.equal(bye(html), 'See you in the water, T&J!');
  },
  'a nickname in quotes does not break the badge': async () => {
    const { html } = await letter({ nickname: 'The "Shark" O\'Neil' });
    assert.equal(alt(html), 'The "Shark" O\'Neil');
  },
  'the subject and the plain version show names as typed': async () => {
    const { subject, text } = await letter({ name: 'Zoë <3 & "Water"', nickname: "O'Neil" });
    assert.equal(subject, 'Zoë <3 & "Water", your swimming news');
    assert.equal(text, 'Hello Zoë <3 & "Water", you swim in lane 4.\n\nBring 5 $ & a towel.\n\nSee you in the water, O\'Neil!\n');
  },
  'the news keeps its headings and links': async () => {
    assert.ok((await letter({})).html.includes(`<div class="news">${news.html}</div>`));
  },
  'members who came through the old form are greeted by their real name, not in code': async () => {
    const { subject, text, html } = await letterFrom({ form: 1, name: 'Tom &amp; Jo Reed', nickname: 'The &quot;Sharks&quot;' });
    assert.equal(hello(html), 'Hello Tom & Jo Reed, you swim in lane 4.');
    assert.equal(alt(html), 'The "Sharks"');
    assert.equal(bye(html), 'See you in the water, The "Sharks"!');
    assert.equal(subject, 'Tom & Jo Reed, your swimming news');
    assert.ok(text.startsWith('Hello Tom & Jo Reed, you'), text);
    assert.equal(hello((await letterFrom({ form: 1, name: 'Kit O&#39;Neil', nickname: '&lt;&gt;&lt;' })).html), "Hello Kit O'Neil, you swim in lane 4.");
  },
  'members who came through the new form are greeted the way they typed it': async () => {
    const { subject, html } = await letterFrom({ form: 2, name: 'Zoë <3 Water & Jo', nickname: 'Zo' });
    assert.equal(subject, 'Zoë <3 Water & Jo, your swimming news');
    assert.equal(hello(html), 'Hello Zoë <3 Water & Jo, you swim in lane 4.');
  },
  'dollar signs in a name come out as typed': async () => {
    const { subject, text, html } = await letter({ name: 'Ca$$h $& Co', nickname: '$$$' });
    assert.equal(subject, 'Ca$$h $& Co, your swimming news');
    assert.ok(text.startsWith('Hello Ca$$h $& Co, you') && text.endsWith('water, $$$!\n'), text);
    assert.equal(hello(html), 'Hello Ca$$h $& Co, you swim in lane 4.');
    assert.equal(bye(html), 'See you in the water, $$$!');
  },
  'curly braces in a name come out as typed': async () => {
    const { subject, text, html } = await letter({ name: '{{lane}}', nickname: '{{Otter}}' });
    assert.equal(subject, '{{lane}}, your swimming news');
    assert.ok(text.startsWith('Hello {{lane}}, you swim in lane 4.') && text.endsWith('water, {{Otter}}!\n'), text);
    assert.equal(hello(html), 'Hello {{lane}}, you swim in lane 4.');
    assert.equal(bye(html), 'See you in the water, {{Otter}}!');
  }
});
