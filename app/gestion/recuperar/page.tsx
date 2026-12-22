import Link from 'next/link';
import styles from '../pedidos/access.module.css';
import { beginReset, finishReset } from '../cuenta/actions';

export default async function Recover({ searchParams }: {
  searchParams: Promise<{ paso?: string; error?: string }>
}) {
  const params = await searchParams;
  return <main className={styles.page}><section className={styles.recovery}>
    <h1>Restablecer contraseña</h1>
    {params.paso === 'codigo' ? <>
      <p>Ingresa el código del correo autorizado y elige una contraseña nueva. Si no llega, espera un minuto y solicita otro.</p>
      <form className={styles.form} action={finishReset}>
        <label>Código<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} required /></label>
        <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
        <label>Confirmar contraseña<input name="confirm" type="password" autoComplete="new-password" required /></label>
        {params.error && <p className={styles.notice} role="alert">Revisa el código y la contraseña. Usa al menos 12 caracteres, una mayúscula y un signo.</p>}
        <button>Guardar contraseña</button>
      </form>
    </> : <>
      <p>Solicita un código al correo autorizado para recuperar el acceso.</p>
      <form className={styles.form} action={beginReset}><button>Solicitar código</button></form>
    </>}
    <Link className={styles.back} href="/gestion/pedidos">Volver al ingreso</Link>
  </section></main>;
}
