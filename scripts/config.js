// Reads and checks site.config.json.

import { readFileSync } from 'node:fs';

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// The app accepts the request address only under these rules, and otherwise
// hides "Request a template", so the build rejects what the app would ignore.
const MAX_REQUEST_URL_LENGTH = 2048;

function isRequestUrl(value) {
  if (typeof value !== 'string' || value.length > MAX_REQUEST_URL_LENGTH || /\s/.test(value)) return false;
  if (!/^https:\/\/[^/?#]/i.test(value) || !isHttpsUrl(value)) return false;
  const url = new URL(value);
  return url.username === '' && url.password === '';
}

// Returns { config, problems }, where problems is [{ file, path, message }].
export function loadConfig(file) {
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return { problems: [{ file, path: '', message: `can't be read: ${error.message}` }] };
  }
  const problems = [];
  const fields = ['appStoreUrl', 'googlePlayUrl', 'supportEmail'];
  const optional = ['templateRequests'];
  for (const field of fields) {
    if (!Object.hasOwn(config, field)) {
      problems.push({ file, path: field, message: 'this required field is missing' });
    }
  }
  for (const field of Object.keys(config)) {
    if (!fields.includes(field) && !optional.includes(field)) {
      problems.push({ file, path: field, message: 'unknown field' });
    }
  }
  const requestUrl = config.templateRequests;
  if (requestUrl !== null && requestUrl !== undefined && !isRequestUrl(requestUrl)) {
    problems.push({
      file,
      path: 'templateRequests',
      message: `must be an https:// URL with no user name, password or whitespace, at most ${MAX_REQUEST_URL_LENGTH} characters, or null`,
    });
  }
  for (const field of ['appStoreUrl', 'googlePlayUrl']) {
    if (config[field] !== null && config[field] !== undefined && !isHttpsUrl(config[field])) {
      problems.push({ file, path: field, message: 'must be an https:// URL or null' });
    }
  }
  const email = config.supportEmail;
  if (email !== null && email !== undefined && !/^[^\s@]+@[^\s@]+$/.test(String(email))) {
    problems.push({ file, path: 'supportEmail', message: 'must be an email address or null' });
  }
  return { config, problems };
}
