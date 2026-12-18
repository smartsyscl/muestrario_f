import test from 'node:test';
import assert from 'node:assert/strict';
import { codeDigest, equalDigest, newAccessCode, newAccessSession, sessionDigest } from '../app/balance-access-crypto.ts';

test('códigos de ocho dígitos ligados al desafío y al secreto', () => {
  for (let i = 0; i < 20; i++) assert.match(newAccessCode(), /^\d{8}$/);
  const digest = codeDigest('secreto', 'desafio-a', '12345678');
  assert.ok(equalDigest(digest, codeDigest('secreto', 'desafio-a', '12345678')));
  assert.equal(equalDigest(digest, codeDigest('secreto', 'desafio-b', '12345678')), false);
  assert.equal(equalDigest(digest, codeDigest('otro', 'desafio-a', '12345678')), false);
  assert.equal(equalDigest(digest, 'incorrecto'), false);
});
test('sesión aleatoria y digest sin guardar el valor de la cookie', () => {
  const session = newAccessSession();
  assert.match(session, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(session, newAccessSession());
  assert.match(sessionDigest(session), /^[a-f0-9]{64}$/);
  assert.notEqual(sessionDigest(session), session);
});
