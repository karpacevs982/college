import { Suspense } from "react";
import type { Metadata } from "next";
import { Manrope, Geist_Mono } from "next/font/google";
import "./globals.css";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileMenuDrawer from "@/components/layout/MobileMenuDrawer";
import { AdminBar } from "@/components/cms/AdminBar";
import { GlobalScrollReveal } from "@/components/common/GlobalScrollReveal";
import { MobileMenuProvider } from "@/hooks/useMobileMenu";
import { ThemeProvider } from "next-themes";
import {
  NavigationLoadingProvider,
  LoadingBar,
} from "@/components/common/LoadingBar";
import { getHeaderData } from "@/lib/get-navigation";
import { getFooter } from "@/lib/get-footer";

const manrope = Manrope({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: 'КРФКНУ"КАІ"',
  description: "ВСП КРФК НАУ",
};

// Весь frontend рендериться на вимогу: layout читає меню (Navigation global) з CMS,
// тож no-code зміни меню видні скрізь миттєво. Також прибирає пререндер зі SQLite
// на prod-build (bind-mount недоступний на етапі build).
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [headerData, footerData] = await Promise.all([
    getHeaderData(),
    getFooter(),
  ]);
  return (
    <html lang="ua" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        className={`${manrope.variable} ${geistMono.variable} font-sans antialiased`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NavigationLoadingProvider>
            {/* <LoadingBar /> */}
            <MobileMenuProvider>
              <div className="flex min-h-screen flex-col">
                <Header links={headerData.links} brand={headerData.brand} />
                <MobileMenuDrawer links={headerData.links} />
                <main className="flex-1">
                  {children}
                  <Footer data={footerData} headerLinks={headerData.links} />
                </main>
                <Suspense fallback={null}>
                  <AdminBar />
                  <GlobalScrollReveal />
                </Suspense>
              </div>
            </MobileMenuProvider>
          </NavigationLoadingProvider>
        </ThemeProvider>
      </body>
    </html >
  );
}
