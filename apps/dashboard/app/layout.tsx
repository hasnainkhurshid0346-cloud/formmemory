import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fyllo — Privacy-first intelligent form autofill',
  description: 'Fill once, remember always. Fyllo securely remembers what you enter into web forms.',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}