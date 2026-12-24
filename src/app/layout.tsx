
import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="min-h-full antialiased">
        {children}
      </body>
    </html>
  );
}
