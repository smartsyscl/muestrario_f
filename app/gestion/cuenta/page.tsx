import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authorizedAdmin } from '../auth';
import { database } from '../../db';
import { WorkshopNotifications } from '../pedidos/communication';
import { saveAvatar } from './actions';
import MobileNavigation from '../mobile-navigation';
import { logout } from '../pedidos/actions';
import '../pedidos/workshop.css';

export default async function Account({ searchParams }: { searchParams: Promise<{ estado?: string; resultado?: string }> }) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const { rows } = await database().query<{ has_avatar: boolean }>(
    'SELECT avatar_webp IS NOT NULL AS has_avatar FROM public.admin_account WHERE singleton');
  const params = await searchParams;
  return <main className="container management work-desk account-desk">
    <MobileNavigation active="Cuenta" />
    <aside className="work-rail">
      <img className="work-mark" src="/img/favicon.png" width="42" height="42" alt="F de Francisca" />
      <nav className="work-nav" aria-label="Taller">
        <Link href="/gestion/pedidos">← Volver al taller</Link>
        <Link href="/gestion/cuenta" aria-current="page">Mi cuenta</Link>
      </nav>
    </aside>
    <div className="work-pane account-page">
    <header className="management-heading"><h1>Mi cuenta</h1></header>
    <section className="management-card account-card">
      <h2>Contenido del sitio</h2>
      <Link className="btn" href="/gestion/blog">Gestionar blog</Link>
    </section>
    <form className="mobile-account-logout" action={logout}><button className="btn">Cerrar sesión</button></form>
    {(params.estado === 'foto_guardada' || params.resultado === 'avisos_guardados') && <p role="status">Cambios guardados.</p>}
    {params.estado === 'foto_invalida' && <p role="alert">No pudimos guardar la foto. Usa JPG, PNG o WebP de hasta 700 KB.</p>}
    {params.resultado === 'error' && <p role="alert">No pudimos guardar los cambios.</p>}
    {params.resultado === 'correo_invalido' && <p role="alert">Revisa el correo de los avisos.</p>}
    <section id="perfil" className="management-card account-card">
      <h2>Perfil</h2>
      <p>Personaliza tu acceso al taller.</p>
      <img className="account-avatar" src={rows[0]?.has_avatar ? '/gestion/cuenta/foto' : '/img/favicon.png'} alt="Foto de perfil" width="72" height="72" />
      <form className="quote-form" action={saveAvatar}>
        <label>Foto de perfil<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <button className="btn">Guardar foto</button>
      </form>
    </section>
    <section id="seguridad" className="management-card account-card">
      <h2>Seguridad</h2>
      <p>La cuenta usa contraseña y código por correo.</p>
      <Link className="btn" href="/gestion/recuperar">Cambiar contraseña con código</Link>
    </section>
    <div id="avisos">{await WorkshopNotifications()}</div>
    </div>
  </main>;
}
