import { PageHeader } from "@/components/page-header";
import { secondaryButtonClass } from "@/lib/styles";

export const metadata = {
  title: "Exportar",
};

const archivos = [
  {
    href: "/exportar/archivo/componentes",
    titulo: "Componentes",
    detalle: "Id, nombre, stock, mínimo, precio, ficha técnica y estado.",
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
    href: "/exportar/archivo/compras",
    titulo: "Compras",
    detalle: "Cada importación, con origen, total y fecha.",
  },
  {
    href: "/exportar/archivo/compra_items",
    titulo: "Ítems de compra",
    detalle: "Líneas de cada compra, con precio y enlace.",
  },
  {
    href: "/exportar/archivo/bobinas",
    titulo: "Bobinas",
    detalle: "Material, color, peso restante y precio.",
  },
  {
    href: "/exportar/archivo/trabajos",
    titulo: "Trabajos de impresión",
    detalle: "Gramos, costo, estado y la pieza resultante.",
  },
  {
    href: "/exportar/archivo/piezas",
    titulo: "Piezas impresas",
    detalle: "Componentes de categoría pieza impresa.",
  },
  {
    href: "/exportar/archivo/conteos",
    titulo: "Conteos físicos",
    detalle: "Ajustes anotados como conteo. No hay una tabla aparte.",
  },
  {
    href: "/exportar/archivo/impresoras",
    titulo: "Impresoras",
    detalle: "Nombre, modelo y notas de cada máquina.",
  },
  {
    href: "/exportar/archivo/mantenimientos",
    titulo: "Mantenimientos",
    detalle: "Bitácora de la impresora y de las herramientas.",
  },
  {
    href: "/exportar/archivo/sugerencias",
    titulo: "Sugerencias",
    detalle: "Cada tanda pedida, con el JSON de las ideas.",
  },
  {
    href: "/exportar/archivo/reposicion",
    titulo: "Reposición",
    detalle: "Lo que está por debajo del mínimo y cuánto comprar.",
  },
  {
    href: "/exportar/archivo/backup",
    titulo: "Backup JSON",
    detalle: "Las mismas hojas, en un solo archivo. No restaura solo.",
  },
];

export default function ExportarPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Copia"
        title="Exportar"
        description="Bajá el inventario para una planilla o para guardarlo. Las columnas quedan fijas, con id, y las fechas van en UTC. El backup es la versión 2 e incluye compras, filamento, mantenimiento y sugerencias. La tabla vieja de ubicaciones no entra."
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
