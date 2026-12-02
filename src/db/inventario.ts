import type { EstadoComponente, EstadoProyecto } from "../lib/estados";

const ESTADOS_ORIGEN = {
  "en carrito": "pendiente",
  descartado: "descartado",
} as const;

export type InventarioItem = {
  nombre: string;
  categoria: string;
  cantidad: number;
  precioUnitarioArs: string;
  vendedor: string | null;
  url: string | null;
  estado: Extract<EstadoComponente, "pendiente" | "descartado">;
  proyecto: string | null;
};

export type SeedProyecto = {
  nombre: string;
  descripcion: string;
  estado: Extract<EstadoProyecto, "idea" | "activo">;
};

export type SeedComponente = InventarioItem & {
  descripcion: string;
  stockMinimo: number;
};

export type SeedPlan = {
  proyectos: SeedProyecto[];
  componentes: SeedComponente[];
};

export function parseInventario(data: unknown): InventarioItem[] {
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)) {
    throw new Error("El inventario no tiene una lista de items.");
  }

  const nombres = new Set<string>();
  return data.items.map((item, index) => {
    const row = asRecord(item, index);
    const nombre = requiredString(row.nombre, index, "nombre");
    if (nombres.has(nombre)) {
      throw new Error(`El nombre «${nombre}» está repetido en el inventario.`);
    }
    nombres.add(nombre);

    const cantidad = requiredNumber(row.cantidad, index, "cantidad");
    if (!Number.isInteger(cantidad) || cantidad < 0) {
      throw new Error(`La cantidad del ítem ${index + 1} tiene que ser un entero de 0 o más.`);
    }

    const precio = requiredNumber(row.precio_unitario_ars, index, "precio_unitario_ars");
    if (precio < 0 || !Number.isFinite(precio)) {
      throw new Error(`El precio del ítem ${index + 1} no es válido.`);
    }

    const estadoOrigen = requiredString(row.estado, index, "estado");
    if (!(estadoOrigen in ESTADOS_ORIGEN)) {
      throw new Error(
        `Estado de inventario no reconocido en «${nombre}»: ${estadoOrigen}. Se espera «en carrito» o «descartado».`,
      );
    }

    const proyecto = optionalString(row.proyecto);
    return {
      nombre,
      categoria: requiredString(row.categoria, index, "categoria").toLocaleLowerCase("es-AR"),
      cantidad,
      precioUnitarioArs: precio.toFixed(2),
      vendedor: optionalString(row.vendedor),
      url: optionalString(row.url),
      estado: ESTADOS_ORIGEN[estadoOrigen as keyof typeof ESTADOS_ORIGEN],
      proyecto,
    };
  });
}

export function buildSeedPlan(items: readonly InventarioItem[]): SeedPlan {
  const proyectos = new Map<string, SeedProyecto>();

  for (const item of items) {
    if (!item.proyecto || proyectos.has(item.proyecto)) continue;
    const estado = item.proyecto.includes("(posible)") ? "idea" : "activo";
    proyectos.set(item.proyecto, {
      nombre: item.proyecto,
      estado,
      descripcion:
        estado === "idea"
          ? "Figura como posible en el carrito de Mercado Libre del 1 dic 2026. Todavía no está confirmado."
          : "Mencionado en el carrito de Mercado Libre del 1 dic 2026.",
    });
  }

  return {
    proyectos: [...proyectos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    componentes: items.map((item) => ({
      ...item,
      stockMinimo: 0,
      descripcion:
        item.estado === "descartado"
          ? "Se sacó del carrito de Mercado Libre (1 dic 2026). No se va a comprar."
          : "En el carrito de Mercado Libre del 1 dic 2026. Todavía no comprado.",
    })),
  };
}

function asRecord(value: unknown, index: number): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`El ítem ${index + 1} no es un objeto.`);
  }
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, index: number, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`El ítem ${index + 1} no tiene ${field}.`);
  }
  return value.trim();
}

function optionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function requiredNumber(value: unknown, index: number, field: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`El ítem ${index + 1} no tiene un ${field} numérico.`);
  }
  return value;
}
