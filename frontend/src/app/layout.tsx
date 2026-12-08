import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'J&V AGRO INDUSTRIES — Business Management ERP',
  description: 'Rooted in Tradition. Built on Trust. Complete Tobacco Leaf Procurement, Processing, Worker Management & Sales ERP.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8F7F0] text-[#202B24] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

