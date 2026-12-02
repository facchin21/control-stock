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

export function textoListado(shown: number, total: number, filtered: boolean): string {
  if (!filtered) {
    return shown === 1 ? "1 componente" : `${formatCantidad(shown)} componentes`;
  }
  const totalLabel = total === 1 ? "1 componente" : `${formatCantidad(total)} componentes`;
  return `${formatCantidad(shown)} de ${totalLabel}`;
}
