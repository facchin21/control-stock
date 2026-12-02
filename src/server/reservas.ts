import { sql } from "drizzle-orm";

/**
 * Unidades que los proyectos planificados o en armado todavía no sacaron.
 * Los alias son propios: la consulta de afuera también junta asignaciones y proyectos.
 * El id va calificado a mano: Drizzle interpola la columna como "id" y queda ambiguo.
 * Si ya se descontó una parte del plan, esa parte no sigue reservada.
 */
export function expresionReservado() {
  return sql<number>`coalesce((
    select sum(greatest(
      reserva.cantidad - greatest(
        coalesce((
          select coalesce(sum(mov.cantidad) filter (where mov.tipo = 'salida'), 0)
               - coalesce(sum(mov.cantidad) filter (where mov.tipo = 'entrada'), 0)
          from movimientos mov
          where mov.proyecto_id = reserva.proyecto_id
            and mov.componente_id = reserva.componente_id
        ), 0),
        0
      ),
      0
    ))::int
    from asignaciones reserva
    inner join proyectos plan on plan.id = reserva.proyecto_id
    where reserva.componente_id = "componentes"."id"
      and plan.estado in ('planificado', 'en_armado')
  ), 0)`;
}
