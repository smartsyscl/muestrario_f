export function validAdminPassword(value: string | undefined): boolean {
  return !!value && Array.from(value).length >= 8 && /\p{Lu}/u.test(value) && /[\p{P}\p{S}]/u.test(value);
}

export function adminConfigurationIssue(password: string | undefined, sessionKey: string | undefined) {
  if (!password) return 'Falta configurar ORDER_ADMIN_PASSWORD para este despliegue.';
  if (!validAdminPassword(password)) return 'La contraseña del panel requiere al menos 8 caracteres, una mayúscula y un signo.';
  if (!sessionKey || sessionKey.length < 32 || sessionKey === password) {
    return 'Configura ORDER_ADMIN_SESSION_SECRET con una clave aleatoria independiente de al menos 32 caracteres.';
  }
  return null;
}
