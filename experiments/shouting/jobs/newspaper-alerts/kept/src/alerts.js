const texts = {
  election: ({ winner, job, town, percent }) => `${winner} is ${job} of ${town} with ${percent}%. What changes now?`,
  match: ({ home, away, score, hero }) => `${home} ${score} ${away}. See the winner by ${hero}`,
  road: ({ road, until, town }) => `${road} in ${town} is shut to ${until}. Ways round`,
  storm: ({ town, from, gust }) => `Gusts of ${gust} km/h in ${town} from ${from}. How to stay safe`,
  farewell: ({ name, age, town }) => `${name} of ${town} has died at ${age}. Look back at a full life`,
  court: ({ who, outcome }) => `${who} ${outcome}. Is one yours?`,
  school: ({ school, news, when }) => `${school} ${news} ${when}. See the plans`,
  correction: ({ right, wrong }) => `We wrote ${wrong}, but ${right}`
};

const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function alertFor(story) {
  return `${story.section.toUpperCase()}: ${capital(texts[story.kind](story))}`;
}
