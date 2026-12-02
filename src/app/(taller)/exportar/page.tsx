import { PageHeader } from "@/components/page-header";
import { secondaryButtonClass } from "@/lib/styles";

export const metadata = {
  title: "Exportar",
};

const archivos = [
  {
    href: "/exportar/archivo/componentes",
    titulo: "Componentes",
    detalle: "Id, nombre, stock, mínimo, precio y estado.",
  },
  {
    href: "/exportar/archivo/movimientos",
    titulo: "Movimientos",
    detalle: "Ingresos, egresos y ajustes, con el antes y el después.",
  },
  {
    href: "/exportar/archivo/proyectos",
    titulo: "Proyectos",
    detalle: "Nombre, estado y notas.",
  },
  {
    href: "/exportar/archivo/asignaciones",
    titulo: "Asignaciones",
    detalle: "Qué componente usa cada proyecto, y cuánto.",
  },
  {
    href: "/exportar/archivo/almacenes",
    titulo: "Almacenes",
    detalle: "Tuppers, con número y código.",
  },
  {
    href: "/exportar/archivo/compartimentos",
    titulo: "Compartimentos",
    detalle: "Cada espacio numerado dentro de un almacén.",
  },
  {
    href: "/exportar/archivo/ubicaciones",
    titulo: "Dónde está cada parte",
    detalle: "Cantidad de un componente en un compartimento.",
  },
  {
    href: "/exportar/archivo/backup",
    titulo: "Backup JSON",
    detalle: "Las mismas tablas, en un solo archivo. No restaura solo.",
  },
];

export default function ExportarPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Copia"
        title="Exportar"
        description="Bajá el inventario para una planilla o para guardarlo. Las columnas quedan fijas, con id, y las fechas van en UTC. No incluye sugerencias ni la tabla vieja de ubicaciones."
      />
      <ul className="space-y-3">
        {archivos.map((archivo) => (
          <li key={archivo.href} className="rounded-3xl border border-line bg-surface p-4 shadow-card">
            <div className="space-y-3">
              <div className="space-y-1">
                <h2 className="font-medium">{archivo.titulo}</h2>
                <p className="text-sm leading-6 text-muted">{archivo.detalle}</p>
              </div>
              <a href={archivo.href} className={`${secondaryButtonClass} w-full sm:w-auto`}>
                Descargar
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
