import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateRequests } from '../scripts/requests.js';
import { MAX_FILE_BYTES } from '../scripts/validator.js';

const ID_A = '0b7c4e2a-1d3f-4a5b-9c8d-7e6f5a4b3c2d';
const ID_B = 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b';
const TEMPLATES = new Set(['winter-car', 'power-outage']);

function check(text) {
  return validateRequests(Buffer.from(text, 'utf8'), TEMPLATES, 'templates/v1');
}

function file(fulfilled) {
  return JSON.stringify({ fulfilled }, null, 2);
}

function messages(text) {
  return check(text).map(({ path, message }) => `${path}: ${message}`);
}

describe('requests.json', () => {
  it('accepts an empty file', () => {
    assert.deepEqual(check('{ "fulfilled": {} }'), []);
  });

  it('accepts entries with and without kind', () => {
    const text = file({
      [ID_A]: { templateId: 'winter-car', added: '2026-12-14', kind: 'new' },
      [ID_B]: { templateId: 'power-outage', added: '2024-02-29' },
    });
    assert.deepEqual(check(text), []);
  });

  it('accepts kind "existing" and an upper-case request id', () => {
    const text = file({ [ID_A.toUpperCase()]: { templateId: 'winter-car', added: '2026-12-31', kind: 'existing' } });
    assert.deepEqual(check(text), []);
  });

  it('rejects text that is not JSON', () => {
    assert.match(messages('{ "fulfilled": ')[0], /^: invalid JSON/);
  });

  it('rejects a file that is not an object', () => {
    assert.deepEqual(messages('[]'), [': the file must hold a JSON object']);
  });

  it('requires fulfilled and rejects unknown top-level fields', () => {
    assert.deepEqual(messages('{ "fulfiled": {} }'), [
      'fulfilled: this required field is missing',
      'fulfiled: unknown field',
    ]);
  });

  it('requires fulfilled to be an object', () => {
    assert.deepEqual(messages('{ "fulfilled": [] }'), ['fulfilled: must be an object of request ids']);
  });

  it('rejects null', () => {
    assert.deepEqual(messages('{ "fulfilled": null }'), ['fulfilled: null is not allowed']);
  });

  it('rejects a key that is not a request id', () => {
    const text = file({ 'not-a-uuid': { templateId: 'winter-car', added: '2026-12-14' } });
    assert.deepEqual(messages(text), ['fulfilled.not-a-uuid: the key must be a request id (a UUID)']);
  });

  it('rejects a repeated request id', () => {
    const entry = '{ "templateId": "winter-car", "added": "2026-12-14" }';
    const text = `{ "fulfilled": { "${ID_A}": ${entry}, "${ID_A}": ${entry} } }`;
    assert.deepEqual(messages(text), [`fulfilled.${ID_A}: the key is repeated in this object`]);
  });

  it('rejects an entry that is not an object', () => {
    assert.deepEqual(messages(file({ [ID_A]: 'winter-car' })), [`fulfilled.${ID_A}: must be an object`]);
  });

  it('requires templateId and added, and rejects unknown entry fields', () => {
    assert.deepEqual(messages(file({ [ID_A]: { templateID: 'winter-car' } })), [
      `fulfilled.${ID_A}.templateId: this required field is missing`,
      `fulfilled.${ID_A}.added: this required field is missing`,
      `fulfilled.${ID_A}.templateID: unknown field`,
    ]);
  });

  it('requires templateId to name a template file in the folder', () => {
    assert.deepEqual(messages(file({ [ID_A]: { templateId: 'winter-cars', added: '2026-12-14' } })), [
      `fulfilled.${ID_A}.templateId: names no template file in templates/v1`,
    ]);
    assert.deepEqual(messages(file({ [ID_A]: { templateId: 7, added: '2026-12-14' } })), [
      `fulfilled.${ID_A}.templateId: must be a string`,
    ]);
  });

  for (const added of ['2026-02-29', '2026-13-01', '2026-12-32', '2026-1-05', '20261205', '2026-12-05T10:00:00Z']) {
    it(`rejects the date ${added}`, () => {
      assert.deepEqual(messages(file({ [ID_A]: { templateId: 'winter-car', added } })), [
        `fulfilled.${ID_A}.added: must be a date written as YYYY-MM-DD`,
      ]);
    });
  }

  it('rejects a date that is not a string', () => {
    assert.deepEqual(messages(file({ [ID_A]: { templateId: 'winter-car', added: 20261205 } })), [
      `fulfilled.${ID_A}.added: must be a date written as YYYY-MM-DD`,
    ]);
  });

  it('rejects an unknown kind', () => {
    assert.deepEqual(messages(file({ [ID_A]: { templateId: 'winter-car', added: '2026-12-14', kind: 'duplicate' } })), [
      `fulfilled.${ID_A}.kind: must be "new" or "existing"`,
    ]);
  });

  it('rejects a file over the size limit', () => {
    const text = `{ "fulfilled": {} }${' '.repeat(MAX_FILE_BYTES)}`;
    assert.deepEqual(messages(text), [`: the file is ${MAX_FILE_BYTES + 19} bytes, over the limit of ${MAX_FILE_BYTES}`]);
  });
});
