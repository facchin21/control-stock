import { ARCHIVOS_EXPORTACION, esArchivoExportacion } from "@/lib/exportar";
import { contenidoExportacion } from "@/server/exportar";

export async function GET(_request: Request, context: { params: Promise<{ nombre: string }> }) {
  const { nombre } = await context.params;
  if (!esArchivoExportacion(nombre)) {
    return new Response("Ese archivo no está.", { status: 404 });
  }

  const archivo = ARCHIVOS_EXPORTACION[nombre];
  const { cuerpo } = await contenidoExportacion(nombre);
  return new Response(cuerpo, {
    headers: {
      "Content-Type": archivo.tipo,
      "Content-Disposition": `attachment; filename="${archivo.nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
