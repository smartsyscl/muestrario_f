import assert from 'node:assert/strict';
import test from 'node:test';
import { validAdminPassword, adminConfigurationIssue } from '../app/gestion/credentials.ts';

test('acepta ocho caracteres con mayúscula y signo, incluidos signos Unicode', () => {
  for (const value of ['Flores!a', 'Ñandú¿xx', 'Flores+a']) assert.equal(validAdminPassword(value), true);
});

test('rechaza campos vacíos, menos de ocho caracteres o un requisito ausente', () => {
  for (const value of [undefined, '', 'Flores!', 'florece!', 'Flores12', 'Flores x', 'Abcd!🪴x']) {
    assert.equal(validAdminPassword(value), false);
  }
});

test('la clave de firma debe ser independiente', () => {
  const secret = 's'.repeat(64);
  assert.equal(adminConfigurationIssue('Flores!a', secret), null);
  assert.ok(adminConfigurationIssue('Flores!a', undefined));
  assert.ok(adminConfigurationIssue('Flores!a', 'corta'));
  const same = 'Flores!a'.repeat(5);
  assert.ok(adminConfigurationIssue(same, same));
});
