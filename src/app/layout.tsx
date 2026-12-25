
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";
import { InlineScript } from "@/components/ui/inline-script";
import { MotionProvider } from "@/components/ui/motion";
import "./globals.css";

// Downloaded while building and served by this app, never from Google.
const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
});

// Runs before the first paint, so a dark page never flashes white. A saved
// choice wins; otherwise the operating system decides.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export const metadata: Metadata = {
  title: {
    default: "StudentOps | Student Workspace",
    template: "%s | StudentOps",
  },
  description:
    "Manage academic attendance, assignments, subjects, and placement preparation in one student workspace.",
  applicationName: "StudentOps",
  keywords: [
    "StudentOps",
    "student dashboard",
    "attendance management",
    "assignment tracker",
    "placement preparation",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d5c96",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Set by src/proxy.ts for this page view.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      className={`h-full ${plex.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-full antialiased">
        <InlineScript html={THEME_SCRIPT} nonce={nonce} />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
