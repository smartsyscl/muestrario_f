import { type NextRequest, NextResponse } from 'next/server';
import { adminConfigured, authorizedAdmin } from './app/gestion/auth';

export function proxy(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (!adminConfigured()) return new Response('Panel no configurado.', { status: 503, headers });
  if (!authorizedAdmin(request.headers.get('authorization'))) {
    return new Response('Acceso privado.', {
      status: 401,
      headers: { ...headers, 'WWW-Authenticate': 'Basic realm="Pedidos F de Francisca", charset="UTF-8"' }
    });
  }
  return NextResponse.next({ headers });
}

export const config = { matcher: '/gestion/:path*' };
