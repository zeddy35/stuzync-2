import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/contexts/auth-provider";
import { I18nProvider } from "@/i18n/provider";
import { OfflineBanner } from "@/components/offline-banner";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
// Fontlar npm üzerinden kendi sunucumuzdan servis edilir (Google'a istek yok, KVKK dostu).
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";

export const metadata: Metadata = {
  title: "StuZync",
  description:
    "Üniversite öğrencileri için ders grupları, topluluklar, duyurular ve paylaşımlar tek platformda.",
  appleWebApp: { capable: true, title: "StuZync", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f2",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // lang, tarayıcıda seçili dile göre I18nProvider tarafından güncellenir.
    <html lang="tr" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <I18nProvider>
          <OfflineBanner />
          <AuthProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
