import test from 'node:test';
import assert from 'node:assert/strict';
import { blogFields, blogSlugBase } from '../app/blog-validation.ts';

test('normaliza títulos para enlaces estables', () => {
  assert.equal(blogSlugBase('  Lámparas de algodón! '), 'lamparas-de-algodon');
  assert.equal(blogSlugBase('✨'), 'historia');
  assert.ok(blogSlugBase('a'.repeat(200)).length <= 100);
});

test('valida contenido y límites del blog', () => {
  assert.equal(blogFields.safeParse({ title: ' Taller ', excerpt: '', body: 'Historia' }).success, true);
  assert.equal(blogFields.safeParse({ title: ' ', excerpt: '', body: 'Historia' }).success, false);
  assert.equal(blogFields.safeParse({ title: 'Taller', excerpt: '', body: 'a'.repeat(20001) }).success, false);
  assert.equal(blogFields.safeParse({ title: 'Taller', excerpt: '', body: 'Historia', id: 'invalid' }).success, false);
  assert.equal(blogFields.parse({ title: 'Taller', excerpt: '', body: 'Historia' }).category, 'Taller');
  assert.equal(blogFields.safeParse({ title: 'Taller', excerpt: '', body: 'Historia', category: 'Otra' }).success, false);
});
