import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { TickerProvider } from "@/components/providers/TickerProvider";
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
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <TickerProvider>
            <AppShell>{children}</AppShell>
            <Toaster />
          </TickerProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
