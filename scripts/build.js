// `npm run build`: validates the templates and requests.json, then writes the published files.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkCatalog, generateCatalog } from './catalog.js';
import { loadConfig } from './config.js';
import { validateRequests } from './requests.js';
import { renderSite, renderTextPages } from './site.js';
import { formatProblem, validateFolder } from './validator.js';

const ASSETS = fileURLToPath(new URL('../src/assets', import.meta.url));

function readOptions() {
  try {
    return parseArgs({
      options: {
        templates: { type: 'string', default: 'templates/v1' },
        out: { type: 'string', default: 'dist' },
        config: { type: 'string', default: 'site.config.json' },
        requests: { type: 'string', default: 'templates/requests.json' },
      },
    }).values;
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}

function failWith(problems) {
  for (const problem of problems) console.error(formatProblem(problem));
  console.error(`\nThe build failed with ${problems.length} problem(s).`);
  process.exit(1);
}

const options = readOptions();
const { out } = options;

const { config, problems: configProblems } = loadConfig(options.config);
const { problems, templates } = validateFolder(options.templates);

let requestsBytes;
try {
  requestsBytes = readFileSync(options.requests);
} catch (error) {
  if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR' && error.code !== 'EISDIR') throw error;
  problems.push({ file: options.requests, path: '', message: 'the file does not exist' });
}
if (requestsBytes !== undefined) {
  const templateIds = new Set(templates.map(({ fileName }) => fileName.replace(/\.json$/, '')));
  problems.push(
    ...validateRequests(requestsBytes, templateIds, options.templates).map((problem) => ({
      file: options.requests,
      ...problem,
    })),
  );
}
if (configProblems.length + problems.length > 0) failWith([...configProblems, ...problems]);

const parsedTemplates = templates.map((template) => template.value);
const catalog = generateCatalog(parsedTemplates, { requestUrl: config.templateRequests ?? undefined });
const catalogProblems = checkCatalog(catalog);
if (catalogProblems.length > 0) {
  failWith(catalogProblems.map((problem) => ({ file: 'catalog.json', ...problem })));
}
const textPages = renderTextPages(config);
if (textPages.problems.length > 0) failWith(textPages.problems);
const pages = [...renderSite(parsedTemplates, config), ...textPages.pages];

// Only what the build owns is removed, because --out can point anywhere.
for (const owned of ['templates/v1', 'templates/requests.json', 'gallery', 'privacy', 'support', 'assets', 'index.html']) {
  rmSync(join(out, owned), { recursive: true, force: true });
}

const dataFolder = join(out, 'templates', 'v1');
mkdirSync(dataFolder, { recursive: true });
for (const { fileName, bytes } of templates) {
  writeFileSync(join(dataFolder, fileName), bytes);
}
writeFileSync(join(dataFolder, 'catalog.json'), catalog);
// Outside the format folders: every app version reads this one file.
writeFileSync(join(out, 'templates', 'requests.json'), requestsBytes);

cpSync(ASSETS, join(out, 'assets'), { recursive: true });
for (const { path, html } of pages) {
  const target = join(out, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}

console.log(`Built ${out}: ${templates.length} template file(s), the catalog, requests.json and ${pages.length} page(s).`);
