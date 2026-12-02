import assert from "node:assert/strict";
import test from "node:test";
import {
  aliasTipo,
  calcularMovimiento,
  conAviso,
  estadoTrasMovimiento,
  fechaMovimiento,
  mapTipoMovimiento,
  movimientosHref,
  normalizarFiltrosMovimiento,
  parseMovimientoForm,
  previsualizarMovimiento,
  rangoFechas,
  rutaDeVuelta,
} from "./movimientos";

const ahora = new Date("2026-12-02T18:30:00.000Z");
const componenteId = "11111111-1111-4111-8111-111111111111";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

test("un ingreso suma y guarda la magnitud", () => {
  const calculo = calcularMovimiento({
    tipo: "entrada",
    modoAjuste: "absoluto",
    cantidad: 4,
    cantidadActual: 2,
    estado: "en_stock",
  });
  assert.equal(calculo.ok, true);
  if (!calculo.ok) return;
  assert.equal(calculo.cantidad, 4);
  assert.equal(calculo.cantidadAnterior, 2);
  assert.equal(calculo.cantidadPosterior, 6);
  assert.equal(calculo.estado, "en_stock");
});

test("un egreso resta y puede dejar el stock en cero", () => {
  const calculo = calcularMovimiento({
    tipo: "salida",
    modoAjuste: "absoluto",
    cantidad: 3,
    cantidadActual: 3,
    estado: "en_stock",
  });
  assert.equal(calculo.ok, true);
  if (!calculo.ok) return;
  assert.equal(calculo.cantidad, 3);
  assert.equal(calculo.cantidadPosterior, 0);
  assert.equal(calculo.estado, "en_stock");
});

test("un egreso no puede dejar el stock negativo", () => {
  const calculo = calcularMovimiento({
    tipo: "salida",
    modoAjuste: "absoluto",
    cantidad: 5,
    cantidadActual: 2,
    estado: "en_stock",
  });
  assert.equal(calculo.ok, false);
  if (calculo.ok) return;
  assert.match(calculo.error, /suficiente/);
  assert.match(calculo.error, /Hay 2/);
});

test("el primer ingreso de un pendiente lo pasa a en stock", () => {
  assert.equal(estadoTrasMovimiento("pendiente", "entrada"), "en_stock");
  assert.equal(estadoTrasMovimiento("pendiente", "salida"), "pendiente");
  assert.equal(estadoTrasMovimiento("pendiente", "ajuste"), "pendiente");
  assert.equal(estadoTrasMovimiento("en_stock", "entrada"), "en_stock");
  assert.equal(estadoTrasMovimiento("descartado", "entrada"), "descartado");

  const calculo = calcularMovimiento({
    tipo: "entrada",
    modoAjuste: "absoluto",
    cantidad: 1,
    cantidadActual: 0,
    estado: "pendiente",
  });
  assert.equal(calculo.ok, true);
  if (!calculo.ok) return;
  assert.equal(calculo.estado, "en_stock");
  assert.equal(calculo.cantidadPosterior, 1);
});

test("un ajuste puede fijar la cantidad o sumar y restar", () => {
  const absoluto = calcularMovimiento({
    tipo: "ajuste",
    modoAjuste: "absoluto",
    cantidad: 10,
    cantidadActual: 4,
    estado: "pendiente",
  });
  assert.equal(absoluto.ok, true);
  if (!absoluto.ok) return;
  assert.equal(absoluto.cantidad, 6);
  assert.equal(absoluto.cantidadPosterior, 10);
  assert.equal(absoluto.estado, "pendiente");

  const delta = calcularMovimiento({
    tipo: "ajuste",
    modoAjuste: "delta",
    cantidad: -2,
    cantidadActual: 10,
    estado: "en_stock",
  });
  assert.equal(delta.ok, true);
  if (!delta.ok) return;
  assert.equal(delta.cantidad, 2);
  assert.equal(delta.cantidadPosterior, 8);
});

test("un ajuste que no cambia o que deja saldo negativo se rechaza", () => {
  const igual = calcularMovimiento({
    tipo: "ajuste",
    modoAjuste: "absoluto",
    cantidad: 4,
    cantidadActual: 4,
    estado: "en_stock",
  });
  assert.equal(igual.ok, false);
  if (igual.ok) return;
  assert.match(igual.error, /no cambia/);

  const negativo = calcularMovimiento({
    tipo: "ajuste",
    modoAjuste: "delta",
    cantidad: -5,
    cantidadActual: 1,
    estado: "en_stock",
  });
  assert.equal(negativo.ok, false);
  if (negativo.ok) return;
  assert.match(negativo.error, /suficiente/);

  const cero = calcularMovimiento({
    tipo: "ajuste",
    modoAjuste: "delta",
    cantidad: 0,
    cantidadActual: 1,
    estado: "en_stock",
  });
  assert.equal(cero.ok, false);
});

test("el resultado no puede pasar de un millón", () => {
  const calculo = calcularMovimiento({
    tipo: "entrada",
    modoAjuste: "absoluto",
    cantidad: 1,
    cantidadActual: 1_000_000,
    estado: "en_stock",
  });
  assert.equal(calculo.ok, false);
  if (calculo.ok) return;
  assert.match(calculo.error, /demasiado grande/);
});

test("el formulario acepta ingreso, egreso y ajuste", () => {
  const ingreso = parseMovimientoForm(
    form({
      componenteId,
      tipo: "ingreso",
      cantidad: "2",
      nota: "  llegó el pedido  ",
      fecha: "",
    }),
    ahora,
  );
  assert.equal(ingreso.ok, true);
  if (!ingreso.ok) return;
  assert.equal(ingreso.data.tipo, "entrada");
  assert.equal(ingreso.data.cantidad, 2);
  assert.equal(ingreso.data.nota, "llegó el pedido");
  assert.equal(ingreso.data.fecha.toISOString(), ahora.toISOString());

  const ajuste = parseMovimientoForm(
    form({
      componenteId,
      tipo: "ajuste",
      modo: "delta",
      cantidad: "−3",
      nota: "",
      fecha: "2026-12-01",
    }),
    ahora,
  );
  assert.equal(ajuste.ok, true);
  if (!ajuste.ok) return;
  assert.equal(ajuste.data.tipo, "ajuste");
  assert.equal(ajuste.data.modoAjuste, "delta");
  assert.equal(ajuste.data.cantidad, -3);
  assert.equal(ajuste.data.nota, null);
  assert.equal(ajuste.data.fecha.toISOString(), "2026-12-01T15:00:00.000Z");
});

test("el formulario rechaza cantidad, fecha y componente inválidos", () => {
  const parsed = parseMovimientoForm(
    form({
      componenteId: "no",
      tipo: "egreso",
      cantidad: "0",
      nota: "x".repeat(501),
      fecha: "2026-02-31",
    }),
    ahora,
  );
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.fieldErrors.cantidad ?? "", /1 o más/);
  assert.match(parsed.fieldErrors.nota ?? "", /larga/);
  assert.match(parsed.fieldErrors.fecha ?? "", /válid/);
});

test("un ajuste pide el modo y una diferencia distinta de cero", () => {
  const parsed = parseMovimientoForm(
    form({ componenteId, tipo: "ajuste", modo: "", cantidad: "0", fecha: "" }),
    ahora,
  );
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.fieldErrors.modo ?? "", /ajustar/);
});

test("la vista previa usa la misma cuenta", () => {
  const vista = previsualizarMovimiento({
    tipo: "egreso",
    modo: "absoluto",
    cantidad: "4",
    cantidadActual: 3,
    estado: "pendiente",
  });
  assert.equal(vista.listo, true);
  if (!vista.listo || vista.ok) return;
  assert.match(vista.error, /Hay 3/);

  const llegada = previsualizarMovimiento({
    tipo: "ingreso",
    modo: "absoluto",
    cantidad: "1",
    cantidadActual: 0,
    estado: "pendiente",
  });
  assert.equal(llegada.listo && llegada.ok && llegada.posterior, 1);
  assert.equal(llegada.listo && llegada.ok && llegada.estado, "en_stock");
});

test("los alias de tipo coinciden con el enum", () => {
  assert.equal(mapTipoMovimiento("ingreso"), "entrada");
  assert.equal(mapTipoMovimiento("entrada"), "entrada");
  assert.equal(mapTipoMovimiento("egreso"), "salida");
  assert.equal(mapTipoMovimiento("salida"), "salida");
  assert.equal(mapTipoMovimiento("ajuste"), "ajuste");
  assert.equal(mapTipoMovimiento("otro"), null);
  assert.equal(aliasTipo("entrada"), "ingreso");
  assert.equal(aliasTipo("salida"), "egreso");
});

test("la fecha vacía es ahora y un día queda al mediodía de Argentina", () => {
  const vacia = fechaMovimiento("  ", ahora);
  assert.equal(vacia.ok, true);
  if (!vacia.ok) return;
  assert.equal(vacia.value.toISOString(), ahora.toISOString());

  const dia = fechaMovimiento("2026-12-02", ahora);
  assert.equal(dia.ok, true);
  if (!dia.ok) return;
  assert.equal(dia.value.toISOString(), "2026-12-02T15:00:00.000Z");

  assert.equal(fechaMovimiento("02/12/2026", ahora).ok, false);
  assert.equal(fechaMovimiento("1999-01-01", ahora).ok, false);
});

test("el rango de fechas incluye el día completo en Argentina", () => {
  const rango = rangoFechas("2026-12-01", "2026-12-02");
  assert.equal(rango.ok, true);
  if (!rango.ok) return;
  assert.equal(rango.desde?.toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(rango.hastaExclusivo?.toISOString(), "2026-12-03T03:00:00.000Z");

  const mismo = rangoFechas("2026-12-02", "2026-12-02");
  assert.equal(mismo.ok, true);
  if (!mismo.ok) return;
  assert.equal(mismo.hastaExclusivo && mismo.desde && mismo.hastaExclusivo.getTime() - mismo.desde.getTime(), 86_400_000);

  const invertido = rangoFechas("2026-12-03", "2026-12-01");
  assert.equal(invertido.ok, false);
});

test("los filtros normalizan tipo, componente y página", () => {
  const ok = normalizarFiltrosMovimiento({
    tipo: "ingreso",
    componente: componenteId,
    proyecto: componenteId,
    desde: "",
    hasta: "",
    pagina: "2",
  });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.filtros.tipo, "entrada");
  assert.equal(ok.filtros.proyectoId, componenteId);
  assert.equal(ok.filtros.page, 2);

  const malo = normalizarFiltrosMovimiento({
    tipo: "otro",
    componente: "x",
    proyecto: "no-es-uuid",
    desde: "",
    hasta: "",
    pagina: "1",
  });
  assert.equal(malo.ok, false);

  const proyectoMalo = normalizarFiltrosMovimiento({
    tipo: "",
    componente: "",
    proyecto: "no-es-uuid",
    desde: "",
    hasta: "",
    pagina: "1",
  });
  assert.equal(proyectoMalo.ok, false);
});

test("el enlace del historial conserva los filtros", () => {
  assert.equal(movimientosHref({}), "/movimientos");
  assert.equal(movimientosHref({ proyecto: componenteId }), `/movimientos?proyecto=${componenteId}`);
  assert.equal(
    movimientosHref({
      tipo: "egreso",
      componente: componenteId,
      desde: "2026-12-01",
      hasta: "2026-12-02",
      page: 2,
    }),
    `/movimientos?tipo=egreso&componente=${componenteId}&desde=2026-12-01&hasta=2026-12-02&pagina=2`,
  );
});

test("la vuelta solo acepta rutas del taller", () => {
  assert.equal(rutaDeVuelta("/componentes?q=esp&aviso=guardado", "/componentes"), "/componentes?q=esp");
  assert.equal(rutaDeVuelta(`/componentes/${componenteId}/editar`, "/componentes"), `/componentes/${componenteId}/editar`);
  assert.equal(rutaDeVuelta("https://evil.test/componentes", "/componentes"), "/componentes");
  assert.equal(rutaDeVuelta("//evil.test", "/componentes"), "/componentes");
  assert.equal(rutaDeVuelta("/login", "/movimientos"), "/movimientos");
  assert.equal(conAviso("/componentes?q=esp", "movimiento"), "/componentes?q=esp&aviso=movimiento");
});
