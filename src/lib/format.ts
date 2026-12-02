export function formatArs(value: string | null): string {
  if (!value) return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
  }).format(amount);
}

export function formatCantidad(value: number): string {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(value);
}

export function formatDelta(value: number): string {
  const formatted = formatCantidad(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatFechaHora(value: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(value);
}

export function precioParaInput(value: string | null): string {
  if (!value) return "";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "";
  return new Intl.NumberFormat("es-AR", {
    useGrouping: false,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function enlaceSeguro(url: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

export function textoListado(input: {
  shown: number;
  total: number;
  matched: number;
  filtered: boolean;
  page: number;
  pageSize: number;
  singular?: string;
  plural?: string;
}): string {
  const { shown, total, matched, filtered, page, pageSize } = input;
  const singular = input.singular ?? "componente";
  const plural = input.plural ?? "componentes";
  const totalLabel = total === 1 ? `1 ${singular}` : `${formatCantidad(total)} ${plural}`;

  if (matched > pageSize && shown > 0) {
    const from = (page - 1) * pageSize + 1;
    const to = from + shown - 1;
    const range = `${formatCantidad(from)}–${formatCantidad(to)}`;
    if (!filtered) return `Mostrando ${range} de ${formatCantidad(matched)} ${plural}`;
    return `Mostrando ${range} de ${formatCantidad(matched)} coincidencias`;
  }

  if (!filtered) {
    return matched === 1 ? `1 ${singular}` : `${formatCantidad(matched)} ${plural}`;
  }
  return `${formatCantidad(matched)} de ${totalLabel}`;
}
