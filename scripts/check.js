// `npm run check`: validates every file in the templates folder, then compares
// the folder with the base ref (domain rules, 2.7 and 3), and validates
// requests.json against the templates in that folder.

import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compareWithBase, readBaseFiles } from './base.js';
import { validateRequests } from './requests.js';
import { formatProblem, validateFolder } from './validator.js';

function readOptions() {
  try {
    return parseArgs({
      options: {
        templates: { type: 'string', default: 'templates/v1' },
        base: { type: 'string', default: 'origin/main' },
        requests: { type: 'string', default: 'templates/requests.json' },
      },
    }).values;
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}

const { templates: folder, base, requests } = readOptions();
const { problems, templates } = validateFolder(folder);

// A missing folder is already reported, and comparing it would only add a
// "must not be deleted" line for every template on the base.
if (existsSync(folder)) {
  const { files: baseFiles, problem } = readBaseFiles(base, folder);
  if (problem) problems.push(problem);
  else problems.push(...compareWithBase({ base, baseFiles, folder, templates }));
}

function readRequests(file) {
  try {
    return readFileSync(file);
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR' && error.code !== 'EISDIR') throw error;
    return undefined;
  }
}

const requestsBytes = readRequests(requests);
if (requestsBytes === undefined) {
  problems.push({ file: requests, path: '', message: 'the file does not exist' });
} else {
  const templateIds = new Set(templates.map(({ fileName }) => fileName.replace(/\.json$/, '')));
  problems.push(
    ...validateRequests(requestsBytes, templateIds, folder).map((problem) => ({ file: requests, ...problem })),
  );
}

if (problems.length > 0) {
  for (const problem of problems) console.error(formatProblem(problem));
  console.error(`\n${problems.length} problem(s) found in ${folder} and ${requests}.`);
  process.exit(1);
}
console.log(`${templates.length} template file(s) in ${folder} are valid and match the rules for changes since ${base}.`);
console.log(`${requests} is valid.`);
