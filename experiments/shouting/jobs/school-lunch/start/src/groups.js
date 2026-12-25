import { words } from './words.js';

export const groups = { '1A': 'Marsh', '2A': 'Oduya', '3A': 'Lindqvist', '3B': 'Castell' };

export function teacherOf(group) {
  if (!groups[group]) throw new Error(words.noTeacher(group));
  return groups[group];
}
