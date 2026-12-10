import type { Metadata, Viewport } from "next";
import { Quicksand } from "next/font/google";
import { ToastProvider } from "@/components/Toast";
import Backdrop from "@/components/Backdrop";
import "./globals.css";

const quicksand = Quicksand({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-quicksand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sobadhanavi Question",
  description: "Examination portal of Sobadhanavi Limited",
  icons: { icon: "/logo-mark.png" },
};

export const viewport: Viewport = {
  themeColor: "#00105B",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={quicksand.variable}>
      <body>
        <Backdrop />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
