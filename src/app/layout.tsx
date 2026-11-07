import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HealthMate | AI Nutrition Intelligence for IIM Sambalpur",
  description: "AI-Powered Personalized Nutrition Intelligence for IIM Sambalpur. Know Your Tray. Know Your Health.",
  keywords: [
    "HealthMate",
    "IIM Sambalpur",
    "Nutrition Intelligence",
    "AI Tray Scanner",
    "BMR",
    "TDEE",
    "Macro Tracker",
    "Campus Health"
  ],
  authors: [{ name: "IIM Sambalpur HealthMate Engineering" }],
  icons: {
    icon: "/favicon.ico"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#090d10"
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { var theme = localStorage.getItem('healthmate-theme') === 'light' ? 'light' : 'dark'; document.documentElement.classList.remove('light', 'dark'); document.documentElement.classList.add(theme); document.documentElement.dataset.theme = theme; } catch (_) {}`,
          }}
        />
      </head>
      <body className="font-sans antialiased selection:bg-emerald-500 selection:text-black">
        {children}
      </body>
    </html>
  );
}
