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
}): string {
  const { shown, total, matched, filtered, page, pageSize } = input;
  const totalLabel = total === 1 ? "1 componente" : `${formatCantidad(total)} componentes`;

  if (matched > pageSize && shown > 0) {
    const from = (page - 1) * pageSize + 1;
    const to = from + shown - 1;
    const range = `${formatCantidad(from)}–${formatCantidad(to)}`;
    if (!filtered) return `Mostrando ${range} de ${formatCantidad(matched)} componentes`;
    return `Mostrando ${range} de ${formatCantidad(matched)} coincidencias`;
  }

  if (!filtered) {
    return matched === 1 ? "1 componente" : `${formatCantidad(matched)} componentes`;
  }
  return `${formatCantidad(matched)} de ${totalLabel}`;
}
