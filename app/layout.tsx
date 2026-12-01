import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Muestrario de Colores · F de Francisca',
  description: 'Carta de colores Cotton de F de Francisca. Selecciona tus tonos reales de referencia y arma tu consulta.',
  icons: { icon: '/img/favicon.png' }
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
