import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeChileanMobile } from '../app/chilean-mobile.ts';

test('acepta celulares chilenos completos con o sin prefijo', () => {
  for (const input of ['912345678', '+56 9 1234 5678', '56912345678', '0056 9 1234-5678']) {
    assert.equal(normalizeChileanMobile(input), '+56912345678');
  }
});

test('rechaza números incompletos, otros prefijos y letras', () => {
  for (const input of ['', '12345678', '+56212345678', '+569123456789', '9abc12345678']) {
    assert.equal(normalizeChileanMobile(input), null);
  }
});
