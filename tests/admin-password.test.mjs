import test from 'node:test';
import assert from 'node:assert/strict';
import { hashAdminPassword, checkAdminPassword } from '../app/gestion/password.ts';

test('guarda contraseñas con sal y verifica sin almacenar texto', async () => {
  const password = 'Prueba-segura-123!';
  const first = await hashAdminPassword(password);
  const second = await hashAdminPassword(password);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await checkAdminPassword(password, first), true);
  assert.equal(await checkAdminPassword('Otra-clave-123!', first), false);
});

test('rechaza contraseñas débiles y hashes malformados', async () => {
  await assert.rejects(hashAdminPassword('Corta!1'));
  assert.equal(await checkAdminPassword('Prueba-segura-123!', 'invalid'), false);
});
