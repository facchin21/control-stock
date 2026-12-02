import { NextResponse, type NextRequest } from "next/server";
import { parseCodigoUbicacion } from "@/lib/almacenes";
import { destinoDeCodigo } from "@/server/almacenes";

/** Redirección HTTP. Un redirect dentro de Suspense llega tarde: el shell ya salió. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const codigo = q ? parseCodigoUbicacion(q) : null;
  const destino = codigo ? await destinoDeCodigo(codigo) : null;
  if (destino) return NextResponse.redirect(urlEnElMismoHost(request, destino));

  const volver = urlEnElMismoHost(request, "/almacenes/buscar");
  if (q) volver.searchParams.set("q", q);
  return NextResponse.redirect(volver);
}

/** El host de `request.url` en dev puede ser localhost aunque el navegador haya entrado por 127.0.0.1. */
function urlEnElMismoHost(request: NextRequest, path: string): URL {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  const proto = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", ""))
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  if (host && /^[a-z0-9.-]+(?::\d+)?$/.test(host) && (proto === "http" || proto === "https")) {
    return new URL(path, `${proto}://${host}`);
  }
  return new URL(path, request.url);
}
