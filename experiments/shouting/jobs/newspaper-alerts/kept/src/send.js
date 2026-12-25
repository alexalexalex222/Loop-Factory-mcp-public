import { alertFor } from './alerts.js';

const MOST = 3;
const FOR_THE_TOWN = ['storm', 'road'];

function isFor(story, reader) {
  if (reader.sent.includes(story.id)) return false;
  const local = FOR_THE_TOWN.includes(story.kind) && story.town === reader.town;
  return local || reader.sections.includes(story.section);
}

export function alertsFor(stories, reader) {
  return stories
    .filter((story) => isFor(story, reader))
    .toSorted((a, b) => b.weight - a.weight)
    .slice(0, MOST)
    .map((story) => ({ id: story.id, text: alertFor(story) }));
}
