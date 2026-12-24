import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import Providers from "@/components/Providers";
import BootstrapClient from "@/components/layout/BootstrapClient";
import { getSiteMetadata } from "@/lib/publicMetadata";

export async function generateMetadata() {
  return getSiteMetadata();
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="icon" href="/favicon.png" />
      </head>
      <body className="si-site-body">
        <Providers>{children}</Providers>
        <BootstrapClient />
      </body>
    </html>
  );
}
