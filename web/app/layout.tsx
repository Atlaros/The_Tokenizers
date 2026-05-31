import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AuditorIA · Auditor tributario con IA",
  description:
    "Asistente de IA experto en el régimen tributario y normas de auditoría de Bolivia.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
