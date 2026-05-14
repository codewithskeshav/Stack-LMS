import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFine } from '../src/utils/fine.js';

test('computeFine returns 0 when returned on or before due date', () => {
  assert.equal(computeFine(new Date('2025-01-10'), new Date('2025-01-10'), 1), 0);
  assert.equal(computeFine(new Date('2025-01-10'), new Date('2025-01-09'), 1), 0);
});

test('computeFine charges per calendar day late', () => {
  assert.equal(computeFine(new Date('2025-01-10'), new Date('2025-01-11'), 2), 2);
  assert.equal(computeFine(new Date('2025-01-10'), new Date('2025-01-13'), 2), 6);
});
