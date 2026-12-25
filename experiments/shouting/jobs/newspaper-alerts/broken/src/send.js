import { alertFor } from './alerts.js';

export function alertsFor(stories, reader) {
  return stories
    .filter((story) => !reader.sent.includes(story.id))
    .filter((story) => reader.sections.includes(story.section)
      || (['storm', 'road'].includes(story.kind) && story.town === reader.town))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map((story) => ({ id: story.id, text: alertFor(story) }));
}
