// Checks templates/requests.json, which tells the app that a user's template
// request was fulfilled or declined. Every app version reads this one file, so its format
// may only gain optional fields. Like the template checks, these checks are
// stricter than the app: an unknown field is rejected, so a typo can't be published.

import { joinKey, readJson } from './json-reader.js';
import { MAX_FILE_BYTES, checkFields, isObject } from './validator.js';

const FILE_FIELDS = ['fulfilled', 'declined'];
const FILE_REQUIRED = ['fulfilled'];
const DECLINED_FIELDS = ['closed'];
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

function checkDate(value, path, problems) {
  if (typeof value !== 'string' || !isCalendarDate(value)) {
    problems.push({ path, message: 'must be a date written as YYYY-MM-DD' });
  }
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
  if (Object.hasOwn(entry, 'added') && entry.added !== null) checkDate(entry.added, joinKey(path, 'added'), problems);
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
  checkFields(value, FILE_FIELDS, FILE_REQUIRED, '', problems);

  // Request ids are compared in lower case, because REQUEST_ID accepts both cases.
  const fulfilledIds = new Set();
  const fulfilled = requestIdObject(value, 'fulfilled', problems);
  for (const [requestId, entry] of fulfilled) {
    fulfilledIds.add(requestId.toLowerCase());
    checkEntry(entry, joinKey('fulfilled', requestId), templateIds, templatesLabel, problems);
  }
  for (const [requestId, entry] of requestIdObject(value, 'declined', problems)) {
    const path = joinKey('declined', requestId);
    if (fulfilledIds.has(requestId.toLowerCase())) {
      problems.push({ path, message: 'this request id is also in fulfilled' });
    }
    checkDeclinedEntry(entry, path, problems);
  }
  return problems;
}

// Returns the entries of value[field], an object keyed by request ids, and
// reports a key that isn't one. Returns no entries if the field is missing or
// isn't an object.
function requestIdObject(value, field, problems) {
  const object = value[field];
  if (!Object.hasOwn(value, field) || object === null) return [];
  if (!isObject(object)) {
    problems.push({ path: field, message: 'must be an object of request ids' });
    return [];
  }
  const entries = Object.entries(object);
  for (const [requestId] of entries) {
    if (!REQUEST_ID.test(requestId)) {
      problems.push({ path: joinKey(field, requestId), message: 'the key must be a request id (a UUID)' });
    }
  }
  return entries;
}

function checkDeclinedEntry(entry, path, problems) {
  if (!isObject(entry)) {
    if (entry !== null) problems.push({ path, message: 'must be an object' });
    return;
  }
  checkFields(entry, DECLINED_FIELDS, DECLINED_FIELDS, path, problems);
  if (Object.hasOwn(entry, 'closed') && entry.closed !== null) checkDate(entry.closed, joinKey(path, 'closed'), problems);
}
