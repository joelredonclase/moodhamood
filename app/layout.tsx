import type {Metadata} from 'next';
import { Plus_Jakarta_Sans, Manrope } from 'next/font/google';
import './globals.css'; // Global styles

const jakarta = Plus_Jakarta_Sans({ 
  subsets: ['latin'], 
  variable: '--font-headline',
  weight: ['400', '500', '600', '700', '800']
});

const manrope = Manrope({ 
  subsets: ['latin'], 
  variable: '--font-body',
  weight: ['400', '500', '600', '700']
});

export const metadata: Metadata = {
  title: 'MoodHAMOOD - Tu Diario de Ánimo',
  description: 'Tu rincón de reflexión personal.',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="es" className="dark">
      <body className={`${jakarta.variable} ${manrope.variable} font-body bg-background text-on-surface antialiased min-h-screen flex flex-col`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
