import type { Metadata } from "next";
import { Suspense } from "react";
import PortalPagos from "@/components/PortalPagos";

export const metadata: Metadata = {
  title: "Portal de pagos — Folil Labs",
  description: "Paga tu plan de Atlas con Webpay.",
  robots: "noindex, nofollow",
  // La dirección lleva el código del pago: no debe llegar a otros sitios.
  referrer: "strict-origin",
};

export default function PagosPage() {
  return <Suspense><PortalPagos /></Suspense>;
}
