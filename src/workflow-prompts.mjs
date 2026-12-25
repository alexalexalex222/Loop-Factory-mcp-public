// What an agent is told in an ordinary campaign, and how its answer is read.
// There are two jobs: follow a workflow on every case, or write one changed version of it.
// The strict test has its own wording, in executor.mjs.
import { checkBaselineIntegrity } from './baseline-integrity.mjs';

const lines = (...parts) => parts.flat().filter((part) => part !== null && part !== undefined).join('\n');
const needs = (requirements = []) => (requirements.length ? ['', 'Also required:', ...requirements.map((one) => `- ${one}`)] : []);

function oneCase(item, index) {
  const { id, prompt, ...rest } = item && typeof item === 'object' ? item : { prompt: item };
  const more = Object.keys(rest).length ? JSON.stringify(rest, null, 2) : null;
  return lines(`## Case ${id ?? index + 1}`, prompt === undefined ? null : String(prompt), more, '');
}

/**
 * The original and a changed version get exactly this text, with only the workflow swapped.
 * It never says which of the two it is, or that anything is being compared.
 */
export function followPrompt({ workflow, cases = [], task = '', requirements = [], answerForm = 'text' }) {
  return lines(
    cases.length ? 'Follow this workflow on every case below.' : 'Follow this workflow.',
    '',
    '<workflow>',
    String(workflow).trim(),
    '</workflow>',
    '',
    cases.length ? ['<cases>', ...cases.map(oneCase), '</cases>'] : ['The work:', String(task)],
    ...needs(requirements),
    '',
    'Everything you need is above. Don\'t run commands, open files or look anything up. Do all of it now and put the whole result in your last message.',
    answerForm === 'case-results' ? [
      '',
      'End that message with one line in exactly this form, with one entry for every case:',
      '<CASE_RESULTS>[{"caseId":"the case","disposition":"ACCEPTED or REJECTED","code":"the short answer the case asks for"}]</CASE_RESULTS>'
    ] : null
  );
}

/** The one who writes a change never sees the cases, so it can't write the answers into the workflow. */
export function changePrompt({ workflow, task = '', requirements = [], tried = [], idea = null, score = null }) {
  return lines(
    'Here is a workflow that agents follow. Change it so that following it gives better results.',
    '',
    '<workflow>',
    String(workflow).trim(),
    '</workflow>',
    '',
    `What it is for: ${task}`,
    ...needs(requirements),
    score === null ? null : ['', `On the cases it is tested with, the workflow above scores ${Math.round(score * 100)} out of 100. You can't see the cases.`],
    idea ? ['', `Try this: ${idea}`] : null,
    tried.length ? ['', 'Already tried. Make a different change:', ...tried.map((one) => `- ${one}`)] : null,
    '',
    'Make one change that you expect to matter most, and carry it through the whole text. The new version has to work by itself: an agent will get it with nothing else, on cases neither of you has seen. Keep at least three headings. Don\'t mention this request, a test or a score in it.',
    '',
    'Don\'t run commands or open files. Answer in exactly this form:',
    '<CHANGE>one plain sentence that says what you changed</CHANGE>',
    '<WORKFLOW>',
    'the complete new version',
    '</WORKFLOW>'
  );
}

/** Looks for workflows in the files the person named. It gets their full text, and nothing else counts. */
export function searchPrompt({ files = [], task = '', requirements = [] }) {
  return lines(
    'Below are files from one person\'s own work. Find the workflows in them: the steps they, or agents working for them, repeat to get a kind of work done.',
    '',
    ...files.map((file) => lines(`<file path="${file.path}">`, String(file.content || '').trim(), '</file>', '')),
    `What they want to improve: ${task}`,
    ...needs(requirements),
    '',
    'Write each one out as a complete workflow an agent could follow with nothing else: when to use it, the steps in order, and how to tell the work is good. At least three headings each. Use only what the files show. Leave out anything they don\'t, and anything that is only mentioned once in passing.',
    '',
    'Don\'t run commands or open files. Answer with one line of JSON between the tags, strongest first, or an empty list if there is none:',
    '<CANDIDATES>[{"title":"a short name","baselineContent":"the complete workflow"}]</CANDIDATES>'
  );
}

/** The changed workflow in an answer, or why there is none. */
export function readChange(answer, original = '') {
  const text = String(answer ?? '');
  const from = text.indexOf('<WORKFLOW>');
  const to = text.lastIndexOf('</WORKFLOW>');
  if (from < 0 || to < from) return { ok: false, reason: 'NO_CHANGED_WORKFLOW' };
  const workflow = text.slice(from + '<WORKFLOW>'.length, to).trim();
  if (!workflow) return { ok: false, reason: 'NO_CHANGED_WORKFLOW' };
  if (workflow === String(original).trim()) return { ok: false, reason: 'WORKFLOW_NOT_CHANGED' };
  if (!checkBaselineIntegrity(workflow).ok) return { ok: false, reason: 'CHANGED_WORKFLOW_TOO_THIN' };
  const said = text.match(/<CHANGE>([\s\S]*?)<\/CHANGE>/)?.[1].replace(/\s+/g, ' ').trim();
  return { ok: true, workflow: `${workflow}\n`, summary: (said || 'A changed version, with no description').slice(0, 300) };
}
