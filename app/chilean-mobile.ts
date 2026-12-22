export function normalizeChileanMobile(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, '');
  const match = /^(?:\+56|0056|56)?(9\d{8})$/.exec(compact);
  return match ? `+56${match[1]}` : null;
}
