import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { BatchProvider } from '@/context/BatchContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'J&V AGRO INDUSTRIES — Business Management ERP',
  description:
    'Rooted in Tradition. Built on Trust. Complete Tobacco Leaf Procurement, Processing, Workforce, Inventory & Financial Management Platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Noto+Sans+Tamil:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F8F7F0] text-[#202B24] font-sans antialiased">
        <AuthProvider>
          <LanguageProvider>
            <BatchProvider>{children}</BatchProvider>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
