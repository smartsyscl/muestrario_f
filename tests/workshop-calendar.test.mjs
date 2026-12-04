import assert from 'node:assert/strict';
import test from 'node:test';
import { displayDate, monday, offsetDate } from '../app/gestion/pedidos/workshop.ts';

test('el domingo pertenece a la semana iniciada el lunes del año anterior', () => {
  assert.equal(monday('2027-01-03'), '2026-12-28');
  assert.equal(monday('2027-01-04'), '2027-01-04');
});

test('el calendario navega semanas completas al cruzar un cambio de hora', () => {
  assert.equal(offsetDate('2026-09-04', 7), '2026-09-11');
  assert.equal(offsetDate('2026-09-11', -7), '2026-09-04');
  assert.match(displayDate('2026-09-04'), /^4\D/);
});

test('el calendario incluye el último día de febrero en un año bisiesto', () => {
  assert.equal(offsetDate('2028-03-01', -1), '2028-02-29');
});
