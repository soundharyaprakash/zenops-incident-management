import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { CmdbDataProvider } from "@/components/providers/CmdbDataProvider";
import { TickerProvider } from "@/components/providers/TickerProvider";
import { TimezoneProvider } from "@/components/providers/TimezoneProvider";
import { LocationProvider } from "@/components/providers/LocationProvider";
import { AppShell } from "@/components/itsm/AppShell";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata = {
  title: "ZenOps · Incident Management",
  description: "Enterprise IT Service Management Platform — ZenDev Software Technologies",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }],
    shortcut: ["/favicon.png"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <CmdbDataProvider>
            <TimezoneProvider>
              <LocationProvider>
                <TickerProvider>
                  <AppShell>{children}</AppShell>
                  <Toaster />
                </TickerProvider>
              </LocationProvider>
            </TimezoneProvider>
          </CmdbDataProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
