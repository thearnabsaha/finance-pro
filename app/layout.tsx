import type { Metadata, Viewport } from "next";
import { DM_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/app/theme";
import { Toaster } from "@/components/ui/sonner";
import { CCY_SCRIPT } from "@/components/app/currency-toggle";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const SPLASH_SIZES: [number, number, number][] = [
  [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2], [440, 956, 3], [402, 874, 3],
];
const SPLASH = SPLASH_SIZES.flatMap(([w, h, d]) =>
  (["dark", "light"] as const).map((t) => ({
    url: `/splash/${t}-${w * d}x${h * d}.png`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait) and (prefers-color-scheme: ${t})`,
  })),
);

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "ledger. · ₹/€ expense tracker", template: "%s · ledger." },
  description: "Personal expense tracker in INR and EUR: logs, balances, net worth, loans and budgets.",
  robots: { index: false, follow: false },
  applicationName: "Finance Pro",
  appleWebApp: { capable: true, title: "Finance Pro", statusBarStyle: "black-translucent", startupImage: SPLASH },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48 64x64" },
      { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#070707" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${dmSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: CCY_SCRIPT }} /></head>
      <body className="flex min-h-full flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <ThemeProvider>
          {children}
          <Toaster position="top-center" offset={{ top: "calc(16px + env(safe-area-inset-top))" }} mobileOffset={{ top: "calc(12px + env(safe-area-inset-top))" }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
