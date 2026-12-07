// Checks templates/requests.json, which tells the app that a user's template
// request was fulfilled. Every app version reads this one file, so its format
// may only gain optional fields. Like the template checks, these checks are
// stricter than the app: an unknown field is rejected, so a typo can't be published.

import { joinKey, readJson } from './json-reader.js';
import { MAX_FILE_BYTES, checkFields, isObject } from './validator.js';

const FILE_FIELDS = ['fulfilled'];
const ENTRY_FIELDS = ['templateId', 'added', 'kind'];
const ENTRY_REQUIRED = ['templateId', 'added'];
const KINDS = ['new', 'existing'];
// The request IDs the app sends are UUIDs; the app compares them exactly.
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isCalendarDate(text) {
  const match = DATE.exec(text);
  if (match === null) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function checkEntry(entry, path, templateIds, templatesLabel, problems) {
  if (!isObject(entry)) {
    if (entry !== null) problems.push({ path, message: 'must be an object' });
    return;
  }
  checkFields(entry, ENTRY_FIELDS, ENTRY_REQUIRED, path, problems);

  if (Object.hasOwn(entry, 'templateId') && entry.templateId !== null) {
    const idPath = joinKey(path, 'templateId');
    if (typeof entry.templateId !== 'string') {
      problems.push({ path: idPath, message: 'must be a string' });
    } else if (!templateIds.has(entry.templateId)) {
      problems.push({ path: idPath, message: `names no template file in ${templatesLabel}` });
    }
  }
  if (Object.hasOwn(entry, 'added') && entry.added !== null) {
    if (typeof entry.added !== 'string' || !isCalendarDate(entry.added)) {
      problems.push({ path: joinKey(path, 'added'), message: 'must be a date written as YYYY-MM-DD' });
    }
  }
  if (Object.hasOwn(entry, 'kind') && entry.kind !== null && !KINDS.includes(entry.kind)) {
    problems.push({ path: joinKey(path, 'kind'), message: 'must be "new" or "existing"' });
  }
}

// Checks the bytes of requests.json. `templateIds` is the set of template ids
// that have a file in the templates folder, named by `templatesLabel` in messages.
// Returns [{ path, message }].
export function validateRequests(bytes, templateIds, templatesLabel) {
  const problems = [];
  if (bytes.length > MAX_FILE_BYTES) {
    problems.push({
      path: '',
      message: `the file is ${bytes.length} bytes, over the limit of ${MAX_FILE_BYTES}`,
    });
  }

  const { parsed, value, problems: readProblems } = readJson(bytes);
  problems.push(...readProblems);
  if (!parsed) return problems;

  if (!isObject(value)) {
    if (value !== null) problems.push({ path: '', message: 'the file must hold a JSON object' });
    return problems;
  }
  checkFields(value, FILE_FIELDS, FILE_FIELDS, '', problems);

  const { fulfilled } = value;
  if (!Object.hasOwn(value, 'fulfilled') || fulfilled === null) return problems;
  if (!isObject(fulfilled)) {
    problems.push({ path: 'fulfilled', message: 'must be an object of request ids' });
    return problems;
  }
  for (const [requestId, entry] of Object.entries(fulfilled)) {
    const path = joinKey('fulfilled', requestId);
    if (!REQUEST_ID.test(requestId)) {
      problems.push({ path, message: 'the key must be a request id (a UUID)' });
    }
    checkEntry(entry, path, templateIds, templatesLabel, problems);
  }
  return problems;
}
