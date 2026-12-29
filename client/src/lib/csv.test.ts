import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeCsvCell } from './csv';

test('escapeCsvCell neutralizes spreadsheet formula injection and escapes quotes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('+cmd'), `"'+cmd"`);
  assert.equal(escapeCsvCell('-1+2'), `"'-1+2"`);
  assert.equal(escapeCsvCell('@evil'), `"'@evil"`);
  assert.equal(escapeCsvCell('hello "world"'), '"hello ""world"""');
  assert.equal(escapeCsvCell(null), '""');
});
