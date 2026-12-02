import Link from "next/link";
import { balanceUbicacion, hrefAlmacen, mensajeInconsistencia, type UbicacionVisible } from "@/lib/almacenes";
import { formatCantidad } from "@/lib/format";

export function CodigosUbicacion({
  ubicaciones,
  stock,
  compacto = true,
  aviso = true,
}: {
  ubicaciones: UbicacionVisible[];
  stock: number;
  compacto?: boolean;
  aviso?: boolean;
}) {
  const balance = balanceUbicacion(
    stock,
    ubicaciones.map((item) => item.cantidad),
  );
  if (ubicaciones.length === 0 && balance.sinUbicar === 0) return null;

  const mostrarCantidad = ubicaciones.length > 1 || balance.sinUbicar > 0 || balance.exceso > 0;

  return (
    <div className="min-w-0 space-y-1">
      {ubicaciones.length > 0 ? (
        <p className={compacto ? "font-mono text-xs leading-5 break-words text-copper" : "font-mono text-lg leading-7 break-words text-copper"}>
          {ubicaciones.map((item, index) => (
            <span key={item.compartimentoId}>
              {index > 0 ? " · " : null}
              <Link
                href={hrefAlmacen(item.almacenId, item.numeroCompartimento)}
                className="underline-offset-2 hover:underline"
              >
                {item.codigo}
              </Link>
              {mostrarCantidad ? (
                <span className="text-muted"> · {formatCantidad(item.cantidad)}</span>
              ) : null}
            </span>
          ))}
        </p>
      ) : (
        <p className={compacto ? "text-xs font-medium text-copper" : "text-sm font-medium text-copper"}>
          Sin ubicar
        </p>
      )}
      {aviso && ubicaciones.length > 0 && !ubicacionOk(balance) ? (
        <p className={`text-xs leading-5 ${balance.exceso > 0 ? "text-danger-text" : "text-copper"}`}>
          {compacto
            ? balance.exceso > 0
              ? "Las ubicaciones superan el stock."
              : `Quedan ${formatCantidad(balance.sinUbicar)} sin ubicar.`
            : mensajeInconsistencia(balance)}
        </p>
      ) : null}
    </div>
  );
}

export function BannerUbicacion({ stock, cantidades }: { stock: number; cantidades: number[] }) {
  const balance = balanceUbicacion(stock, cantidades);
  const mensaje = mensajeInconsistencia(balance);
  if (!mensaje) return null;
  const peligro = balance.exceso > 0;
  return (
    <p
      role="status"
      className={
        peligro
          ? "rounded-2xl bg-danger-bg px-3 py-2 text-sm leading-6 text-danger-text"
          : "rounded-2xl bg-copper-bg px-3 py-2 text-sm leading-6 text-copper"
      }
    >
      {mensaje}
    </p>
  );
}

function ubicacionOk(balance: { sinUbicar: number; exceso: number }) {
  return balance.sinUbicar === 0 && balance.exceso === 0;
}
