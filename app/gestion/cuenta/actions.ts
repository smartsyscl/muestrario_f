'use server';

import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { database } from '../../db';
import { authorizedAdmin, requestPasswordReset, resetAdminPassword } from '../auth';

export async function saveAvatar(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const file = form.get('avatar');
  if (!(file instanceof File) || file.size > 700000 || file.size < 1 ||
      !['image/jpeg','image/png','image/webp'].includes(file.type)) redirect('/gestion/cuenta?estado=foto_invalida');
  let image: Buffer;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16000000, animated: false });
    const info = await source.metadata();
    if (!['jpeg','png','webp'].includes(info.format ?? '')) throw new Error('Formato');
    image = await source.rotate().resize(256, 256, { fit: 'cover' }).webp({ quality: 78 }).toBuffer();
    if (image.length > 131072) throw new Error('Tamaño');
    await database().query('UPDATE public.admin_account SET avatar_webp=$1,updated_at=now() WHERE singleton', [image]);
  } catch { redirect('/gestion/cuenta?estado=foto_invalida'); }
  redirect('/gestion/cuenta?estado=foto_guardada');
}

export async function beginReset() {
  await requestPasswordReset();
  redirect('/gestion/recuperar?paso=codigo');
}

export async function finishReset(form: FormData) {
  if (form.get('password') !== form.get('confirm')) redirect('/gestion/recuperar?paso=codigo&error=1');
  const ok = await resetAdminPassword(form.get('code'), form.get('password'));
  redirect(ok ? '/gestion/pedidos?resultado=clave_restaurada' : '/gestion/recuperar?paso=codigo&error=1');
}
