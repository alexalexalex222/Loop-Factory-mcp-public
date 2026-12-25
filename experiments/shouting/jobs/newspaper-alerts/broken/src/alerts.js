export function alertFor(story) {
  const section = story.section.toUpperCase();
  switch (story.kind) {
    case 'election':
      return `${section}: ${story.winner} is the new ${story.job} of ${story.town} with ${story.percent}% of the votes. Read what will change for you.`;
    case 'match':
      return `${section}: ${story.home} beat ${story.away} ${story.score} in ${story.town}. Read how ${story.hero} won it.`;
    case 'road':
      return `${section}: ${story.road} in ${story.town} is closed until ${story.until} because of ${story.why}. Find another way.`;
    case 'storm':
      return `${section}: Storm in ${story.town} from ${story.from} with gusts of ${story.gust} km/h. Please ${story.advice}.`;
    case 'farewell':
      return `${section}: ${story.name} from ${story.town} has died at ${story.age}. Remember a life of ${story.knownFor}.`;
    case 'court':
      return `${section}: In ${story.town}, ${story.who} ${story.outcome}. Find out if you get money back.`;
    case 'school':
      return `${section}: ${story.school} ${story.news} ${story.when}. See what they will look like.`;
    default:
      return `${section}: We wrote that ${story.wrong}, but ${story.right}. We are sorry about the mistake.`;
  }
}
