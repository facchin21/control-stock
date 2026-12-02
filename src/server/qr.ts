import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";

export async function origenDePedido(): Promise<string | null> {
  const encabezados = await headers();
  const crudo = encabezados.get("x-forwarded-host") ?? encabezados.get("host") ?? "";
  const host = crudo.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!/^[a-z0-9.-]+(?::\d+)?$/.test(host)) return null;
  const protoHeader = encabezados.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const proto =
    protoHeader === "http" || protoHeader === "https"
      ? protoHeader
      : host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https";
  return `${proto}://${host}`;
}

/** SVG del QR. Null si la librería no puede armarlo. */
export async function qrSvg(texto: string): Promise<string | null> {
  try {
    const svg = await QRCode.toString(texto, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 1,
      color: { dark: "#0a0a0a", light: "#ffffff" },
    });
    const limpio = svg.replace(/^\s*<\?xml[^>]*>\s*/i, "").trim();
    if (!limpio.startsWith("<svg") || /<script|foreignObject|onload=/i.test(limpio)) return null;
    return limpio;
  } catch (error) {
    console.error("No se pudo armar el QR", error instanceof Error ? error.name : "error");
    return null;
  }
}
