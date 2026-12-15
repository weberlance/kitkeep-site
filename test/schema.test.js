// schema/template.schema.json is read by the template request system's
// generation script; the site's own checks use scripts/validator.js. This test
// fails when the two drift apart, so a rule changed in one is changed in both.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  FORMAT,
  ID_PATTERN,
  IMPORTANCE,
  ITEM_FIELDS,
  ITEM_REQUIRED,
  LIMITS,
  MAX_ID_LENGTH,
  MAX_ITEMS,
  MAX_VERSION,
  REQUIRED_LANGUAGES,
  TEMPLATE_FIELDS,
  TEMPLATE_REQUIRED,
} from '../scripts/validator.js';

const schema = JSON.parse(readFileSync(new URL('../schema/template.schema.json', import.meta.url), 'utf8'));
const { $defs: defs } = schema;

const sorted = (list) => [...list].sort();

describe('schema/template.schema.json matches the validator', () => {
  it('has the template fields, required fields and format', () => {
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(sorted(Object.keys(schema.properties)), sorted(TEMPLATE_FIELDS));
    assert.deepEqual(sorted(schema.required), sorted(TEMPLATE_REQUIRED));
    assert.equal(schema.properties.format.const, FORMAT);
  });

  it('has the version range and item count', () => {
    assert.equal(schema.properties.version.type, 'integer');
    assert.equal(schema.properties.version.minimum, 1);
    assert.equal(schema.properties.version.maximum, MAX_VERSION);
    assert.equal(schema.properties.items.minItems, 1);
    assert.equal(schema.properties.items.maxItems, MAX_ITEMS);
  });

  it('has the id rule', () => {
    assert.equal(defs.id.pattern, ID_PATTERN.source);
    assert.equal(defs.id.maxLength, MAX_ID_LENGTH);
  });

  it('has the item fields, required fields and importance values', () => {
    assert.equal(defs.item.additionalProperties, false);
    assert.deepEqual(sorted(Object.keys(defs.item.properties)), sorted(ITEM_FIELDS));
    assert.deepEqual(sorted(defs.item.required), sorted(ITEM_REQUIRED));
    assert.deepEqual(sorted(defs.item.properties.importance.enum), sorted(IMPORTANCE));
  });

  it('has the languages and length of every text', () => {
    assert.deepEqual(sorted(Object.keys(LIMITS)), sorted(['templateName', 'description', 'itemName', 'recommendation']));
    for (const [name, maxLength] of Object.entries(LIMITS)) {
      assert.deepEqual(sorted(defs[name].required), sorted(REQUIRED_LANGUAGES), name);
      assert.equal(defs[name].additionalProperties.minLength, 1, name);
      assert.equal(defs[name].additionalProperties.maxLength, maxLength, name);
    }
    assert.equal(schema.properties.name.$ref, '#/$defs/templateName');
    assert.equal(schema.properties.description.$ref, '#/$defs/description');
    assert.equal(defs.item.properties.name.$ref, '#/$defs/itemName');
    assert.equal(defs.item.properties.recommendation.$ref, '#/$defs/recommendation');
  });
});
