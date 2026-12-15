import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkCatalog } from '../scripts/catalog.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE_FIXTURES = join(ROOT, 'test/fixtures/site');

function texts(text) {
  return { en: text, ru: text, pl: text, uk: text };
}

function template(id, change = () => {}) {
  const result = {
    format: 'kitkeep-template',
    id,
    version: 1,
    name: texts('Name'),
    description: texts('Description'),
    items: [{ id: 'thing', importance: 'essential', name: texts('Thing') }],
  };
  change(result);
  return result;
}

describe('npm run build: the catalog', () => {
  let work;
  let source;
  let out;
  let config;
  let requests;

  // The build reads its own configuration and requests.json here, never the
  // repo's, so setting templateRequests in site.config.json can't change these tests.
  function writeConfig(settings = {}) {
    writeFileSync(config, JSON.stringify({ appStoreUrl: null, googlePlayUrl: null, supportEmail: 'help@example.com', ...settings }));
  }
  function build(...args) {
    return spawnSync(
      process.execPath,
      ['scripts/build.js', '--out', out, '--config', config, '--requests', requests, ...args],
      { cwd: ROOT, encoding: 'utf8' },
    );
  }
  function buildFrom(...files) {
    for (const file of files) {
      writeFileSync(join(source, `${file.id}.json`), JSON.stringify(file));
    }
    const result = build('--templates', source);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(readFileSync(join(out, 'templates/v1/catalog.json'), 'utf8'));
  }

  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'kitkeep-build-'));
    source = join(work, 'source');
    out = join(work, 'out');
    config = join(work, 'site.config.json');
    requests = join(work, 'requests.json');
    mkdirSync(source);
    writeConfig();
    writeFileSync(requests, '{ "fulfilled": {} }\n');
  });
  afterEach(() => { rmSync(work, { recursive: true, force: true }); });

  it('matches the expected file exactly for the test fixtures', () => {
    const result = build('--templates', SITE_FIXTURES);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      readFileSync(join(out, 'templates/v1/catalog.json')),
      readFileSync(join(ROOT, 'test/fixtures/site-catalog.expected.json')),
    );
  });

  it('is valid and empty for an empty folder', () => {
    assert.deepEqual(buildFrom(), { format: 'kitkeep-catalog', templates: [] });
    assert.equal(readFileSync(join(out, 'templates/v1/catalog.json'), 'utf8').endsWith('}\n'), true);
  });

  it('leaves out a retired template but still publishes its file', () => {
    const catalog = buildFrom(template('kept'), template('gone', (t) => { t.retired = true; }));
    assert.deepEqual(catalog.templates.map((entry) => entry.id), ['kept']);
    assert.ok(existsSync(join(out, 'templates/v1/gone.json')));
  });

  it('does not count a retired item', () => {
    const catalog = buildFrom(template('kit', (t) => {
      t.items.push({ id: 'old', importance: 'optional', retired: true, name: texts('Old') });
    }));
    assert.equal(catalog.templates[0].itemCount, 1);
  });

  it('sorts by id, not by file name or name', () => {
    // `a-b.json` sorts before `a.json`, but the id `a` sorts before `a-b`.
    const catalog = buildFrom(
      template('b', (t) => { t.name = texts('A'); }),
      template('a-b'),
      template('a'),
      template('a1'),
    );
    assert.deepEqual(catalog.templates.map((entry) => entry.id), ['a', 'a-b', 'a1', 'b']);
  });

  it('copies extra languages in the order of the file', () => {
    const catalog = buildFrom(template('kit', (t) => {
      t.name = { de: 'Set', en: 'Kit', ru: 'Набор', pl: 'Zestaw', 'pt-br': 'Conjunto', uk: 'Набір' };
    }));
    assert.deepEqual(Object.keys(catalog.templates[0].name), ['de', 'en', 'ru', 'pl', 'pt-br', 'uk']);
  });

  it('writes the entry keys in the fixed order', () => {
    const catalog = buildFrom(template('kit'));
    assert.deepEqual(Object.keys(catalog), ['format', 'templates']);
    assert.deepEqual(Object.keys(catalog.templates[0]), ['id', 'version', 'itemCount', 'name', 'description']);
  });

  it('fails when the catalog is too large, and writes nothing', () => {
    const long = 'я'.repeat(300);
    for (let index = 0; index < 120; index += 1) {
      const file = template(`kit-${index}`, (t) => { t.description = texts(long); });
      writeFileSync(join(source, `${file.id}.json`), JSON.stringify(file));
    }
    const result = build('--templates', source);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^catalog\.json: \$: the catalog is \d+ bytes, over the limit of 262144/m);
    assert.equal(existsSync(out), false);
  });

  it('copies each template byte for byte, whatever its formatting', () => {
    const text = `\r\n  ${JSON.stringify(template('kit'), null, 1).replaceAll('\n', '\r\n')}   \n\n`;
    writeFileSync(join(source, 'kit.json'), text);
    assert.equal(build('--templates', source).status, 0);
    assert.deepEqual(readFileSync(join(out, 'templates/v1/kit.json')), Buffer.from(text));
  });

  it('copies each fixture byte for byte', () => {
    assert.equal(build('--templates', SITE_FIXTURES).status, 0);
    for (const fileName of readdirSync(SITE_FIXTURES)) {
      assert.deepEqual(
        readFileSync(join(out, 'templates/v1', fileName)),
        readFileSync(join(SITE_FIXTURES, fileName)),
        fileName,
      );
    }
  });

  it('fails on an invalid template, and writes nothing', () => {
    writeFileSync(join(source, 'kit.json'), JSON.stringify(template('other')));
    const result = build('--templates', source);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^kit\.json: id: must equal the file name/m);
    assert.equal(existsSync(out), false);
  });

  it('fails on a missing templates folder', () => {
    const result = build('--templates', join(work, 'missing'));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /does not exist/);
  });

  it('removes files from an earlier build', () => {
    buildFrom(template('old-kit'));
    rmSync(join(source, 'old-kit.json'));
    buildFrom(template('new-kit'));
    assert.deepEqual(readdirSync(join(out, 'templates/v1')).sort(), ['catalog.json', 'new-kit.json']);
  });

  describe('the templateRequests field', () => {
    const URL = 'https://kitkeep-requests.example.workers.dev/v1/template-requests';

    it('is written last, as { url }, when site.config.json sets it', () => {
      writeConfig({ templateRequests: URL });
      const catalog = buildFrom(template('kit'));
      assert.deepEqual(Object.keys(catalog), ['format', 'templates', 'templateRequests']);
      assert.deepEqual(catalog.templateRequests, { url: URL });
      assert.equal(catalog.templates.length, 1);
    });

    it('leaves the catalog unchanged when the field is absent or null', () => {
      const without = build('--templates', SITE_FIXTURES);
      assert.equal(without.status, 0, without.stderr);
      const expected = readFileSync(join(ROOT, 'test/fixtures/site-catalog.expected.json'));
      assert.deepEqual(readFileSync(join(out, 'templates/v1/catalog.json')), expected);

      writeConfig({ templateRequests: null });
      assert.equal(build('--templates', SITE_FIXTURES).status, 0);
      assert.deepEqual(readFileSync(join(out, 'templates/v1/catalog.json')), expected);
    });

    for (const [label, value] of [
      ['http', 'http://kitkeep-requests.example.workers.dev/v1/template-requests'],
      ['a user name and password', 'https://user:pass@kitkeep-requests.example.workers.dev/'],
      ['whitespace', 'https://kitkeep-requests.example.workers.dev/v1 /template-requests'],
      ['more than 2048 characters', `https://kitkeep-requests.example.workers.dev/${'a'.repeat(2048)}`],
      ['no host', 'https:///v1/template-requests'],
      ['a number', 42],
      ['an object', { url: URL }],
    ]) {
      it(`fails the build, writing nothing, for an address with ${label}`, () => {
        writeConfig({ templateRequests: value });
        const result = build('--templates', SITE_FIXTURES);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /: templateRequests: must be an https:\/\/ URL/);
        assert.equal(existsSync(out), false);
      });
    }
  });

  describe('requests.json', () => {
    const REQUEST_ID = '0b7c4e2a-1d3f-4a5b-9c8d-7e6f5a4b3c2d';

    it('is published byte for byte at templates/requests.json', () => {
      const text = `{"fulfilled":{"${REQUEST_ID}":{"templateId":"winter-car","added":"2026-12-14"}}}`;
      writeFileSync(requests, text);
      const result = build('--templates', SITE_FIXTURES);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(readFileSync(join(out, 'templates/requests.json')), Buffer.from(text));
    });

    it('fails the build, writing nothing, when it is invalid', () => {
      writeFileSync(requests, JSON.stringify({ fulfilled: { [REQUEST_ID]: { templateId: 'no-such-kit', added: '2026-12-14' } } }));
      const result = build('--templates', SITE_FIXTURES);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /requests\.json: fulfilled\.[^:]+\.templateId: names no template file/);
      assert.equal(existsSync(out), false);
    });

    it('fails the build, writing nothing, when it is missing', () => {
      rmSync(requests);
      const result = build('--templates', SITE_FIXTURES);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /requests\.json: \$: the file does not exist/);
      assert.equal(existsSync(out), false);
    });

    it('reads templates/requests.json by default', () => {
      const result = spawnSync(
        process.execPath,
        ['scripts/build.js', '--out', out, '--config', config],
        { cwd: ROOT, encoding: 'utf8' },
      );
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(readFileSync(join(out, 'templates/requests.json')), readFileSync(join(ROOT, 'templates/requests.json')));
    });
  });
});

describe('checkCatalog (2.2)', () => {
  const entry = (id, itemCount = 1) => ({ id, version: 1, itemCount, name: {}, description: {} });
  const catalog = (entries, format = 'kitkeep-catalog') => JSON.stringify({ format, templates: entries });
  const paths = (text) => checkCatalog(text).map((problem) => problem.path);

  it('accepts a sorted catalog', () => {
    assert.deepEqual(checkCatalog(catalog([entry('a'), entry('b')])), []);
  });
  it('rejects another format', () => {
    assert.deepEqual(paths(catalog([], 'other')), ['format']);
  });
  it('rejects entries out of order', () => {
    assert.deepEqual(paths(catalog([entry('b'), entry('a')])), ['templates[1].id']);
  });
  it('rejects a duplicate id', () => {
    assert.deepEqual(paths(catalog([entry('a'), entry('a')])), ['templates[1].id']);
  });
  it('rejects an itemCount of 0', () => {
    assert.deepEqual(paths(catalog([entry('a', 0)])), ['templates[0].itemCount']);
  });
  it('rejects a missing field', () => {
    const { name, ...incomplete } = entry('a');
    assert.deepEqual(paths(catalog([incomplete])), ['templates[0].name']);
  });
});
