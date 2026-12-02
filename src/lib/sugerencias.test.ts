import assert from "node:assert/strict";
import test from "node:test";
import { crearClienteSugerencias } from "./openai-sugerencias";
import {
  armarMensajes,
  generarSugerenciasConCliente,
  indiceSugerencia,
  inicioDelDia,
  MAX_GENERACIONES_POR_DIA,
  modeloConfigurado,
  nombreLibre,
  normalizarSugerencias,
  piezasParaSugerir,
  proyectoDesdeSugerencia,
  puedePedir,
  textoGanas,
  type ClienteSugerencias,
  type PiezaEntrada,
  type PiezaParaModelo,
  type Sugerencia,
} from "./sugerencias";

const esp = "11111111-1111-4111-8111-111111111111";
const sensor = "22222222-2222-4222-8222-222222222222";
const resistencia = "33333333-3333-4333-8333-333333333333";
const descartado = "44444444-4444-4444-8444-444444444444";

function pieza(partial: Partial<PiezaEntrada> & Pick<PiezaEntrada, "id" | "nombre" | "estado">): PiezaEntrada {
  return {
    categoria: "Placas",
    cantidad: 2,
    ...partial,
  };
}

const inventario: PiezaEntrada[] = [
  pieza({ id: esp, nombre: "ESP32-S3", categoria: "Placas", cantidad: 2, estado: "en_stock" }),
  pieza({ id: sensor, nombre: "DHT22", categoria: "Sensores", cantidad: 1, estado: "pendiente" }),
  pieza({ id: resistencia, nombre: "Resistencia 10k", categoria: "Pasivos", cantidad: 20, estado: "en_stock" }),
  pieza({ id: descartado, nombre: "Módulo viejo", categoria: "Otros", cantidad: 4, estado: "descartado" }),
  pieza({ id: "55555555-5555-4555-8555-555555555555", nombre: "LED suelto", categoria: "Pasivos", cantidad: 0, estado: "en_stock" }),
];

function paraModelo(): PiezaParaModelo[] {
  return piezasParaSugerir(inventario, false).piezas;
}

function crudo(sugerencias: unknown[]) {
  return { sugerencias };
}

test("el inventario manda nombre, categoría, cantidad y estado, y deja afuera lo descartado", () => {
  const seleccion = piezasParaSugerir(inventario, false);
  assert.deepEqual(
    seleccion.piezas.map((pieza) => pieza.nombre),
    ["ESP32-S3", "Resistencia 10k"],
  );
  assert.equal(seleccion.piezas.some((pieza) => pieza.estado === "pendiente"), false);
  assert.equal(seleccion.piezas.some((pieza) => pieza.nombre === "Módulo viejo"), false);
  assert.equal(seleccion.piezas.some((pieza) => pieza.cantidad < 1), false);

  const conPendientes = piezasParaSugerir(inventario, true);
  assert.deepEqual(
    conPendientes.piezas.map((pieza) => [pieza.ref, pieza.nombre, pieza.cantidad, pieza.estado]),
    [
      ["c1", "DHT22", 1, "pendiente"],
      ["c2", "ESP32-S3", 2, "en_stock"],
      ["c3", "Resistencia 10k", 20, "en_stock"],
    ],
  );

  const mensajes = armarMensajes({ piezas: conPendientes.piezas, ganas: "un medidor", recortado: false });
  assert.match(mensajes.user, /ESP32-S3/);
  assert.match(mensajes.user, /Sensores/);
  assert.match(mensajes.user, /pendiente/);
  assert.match(mensajes.user, /"disponible":2/);
  assert.doesNotMatch(mensajes.user, /Módulo viejo/);
  assert.doesNotMatch(mensajes.user, /precio/);
  assert.doesNotMatch(mensajes.user, /http/);
  assert.doesNotMatch(mensajes.system, /sk-/);
});

test("sin cupo o sin piezas no se llama al modelo", async () => {
  let llamadas = 0;
  const cliente: ClienteSugerencias = {
    async generar() {
      llamadas += 1;
      return { sugerencias: [] };
    },
  };

  const limitado = await generarSugerenciasConCliente(cliente, {
    piezas: inventario,
    incluirPendientes: false,
    ganas: null,
    modelo: "gpt-4o-mini",
    generadasHoy: MAX_GENERACIONES_POR_DIA,
  });
  assert.equal(limitado.ok, false);
  if (limitado.ok) return;
  assert.match(limitado.error, /Hoy ya pediste 8/);
  assert.equal(llamadas, 0);

  const vacio = await generarSugerenciasConCliente(cliente, {
    piezas: inventario.filter((pieza) => pieza.estado !== "en_stock"),
    incluirPendientes: false,
    ganas: "un robot",
    modelo: "gpt-4o-mini",
    generadasHoy: 0,
  });
  assert.equal(vacio.ok, false);
  if (vacio.ok) return;
  assert.match(vacio.error, /No hay componentes/);
  assert.equal(llamadas, 0);
  assert.equal(puedePedir(0).ok, true);
  assert.equal(puedePedir(7).ok, true);
});

test("la respuesta se ata a los ids reales y descarta refs inventados", () => {
  const piezas = paraModelo();
  const resultado = normalizarSugerencias(
    crudo([
      {
        titulo: "Medidor",
        descripcion: "Temperatura en el banco.",
        dificultad: "fácil",
        componentesUsados: [
          { ref: "c1", cantidad: 1 },
          { ref: "c1", cantidad: 4 },
          { ref: "c999", cantidad: 3 },
          { ref: piezas[0]?.id, cantidad: 1 },
        ],
        componentesFaltantes: ["display OLED"],
        pasos: ["Armar", "Armar", "Medir"],
      },
      {
        titulo: "Nada de acá",
        descripcion: "Solo piezas que no existen.",
        dificultad: "alta",
        componentesUsados: [{ ref: "no-existe", cantidad: 1 }],
        componentesFaltantes: [],
        pasos: [],
      },
      {
        titulo: "Medidor",
        descripcion: "Repetido.",
        dificultad: "media",
        componentesUsados: [{ ref: "c2", cantidad: 1 }],
        componentesFaltantes: [],
        pasos: ["Otra"],
      },
    ]),
    piezas,
  );

  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.sugerencias.length, 1);
  const sugerencia = resultado.sugerencias[0];
  assert.equal(sugerencia?.dificultad, "facil");
  assert.deepEqual(sugerencia?.componentesUsados, [
    { componenteId: esp, nombre: "ESP32-S3", cantidad: 2 },
  ]);
  assert.ok(sugerencia?.componentesFaltantes.some((item) => item.includes("ESP32-S3")));
  assert.deepEqual(sugerencia?.pasos, ["Armar", "Medir"]);
  assert.equal(sugerencia?.componentesUsados.some((linea) => linea.componenteId === "c999"), false);
});

test("se queda con 6 ideas como máximo", () => {
  const piezas = paraModelo();
  const muchas = Array.from({ length: 8 }, (_, index) => ({
    titulo: `Idea ${index + 1}`,
    descripcion: "Algo corto.",
    dificultad: "media",
    componentesUsados: [{ ref: "c1", cantidad: 1 }],
    componentesFaltantes: [],
    pasos: ["Hacer"],
  }));
  const resultado = normalizarSugerencias(crudo(muchas), piezas);
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.sugerencias.length, 6);
  assert.equal(resultado.sugerencias[5]?.titulo, "Idea 6");
});

test("un timeout del modelo no se guarda como éxito", async () => {
  const cliente: ClienteSugerencias = {
    async generar() {
      const error = new Error("Request timed out.");
      error.name = "APIConnectionTimeoutError";
      throw error;
    },
  };
  const resultado = await generarSugerenciasConCliente(cliente, {
    piezas: inventario,
    incluirPendientes: false,
    ganas: null,
    modelo: "gpt-4o-mini",
    generadasHoy: 1,
  });
  assert.equal(resultado.ok, false);
  if (resultado.ok) return;
  assert.match(resultado.error, /tardó demasiado/);
});

test("crear el proyecto deja un planificado con el BOM y sin descontar stock", () => {
  const sugerencia: Sugerencia = {
    titulo: "Estación",
    descripcion: "Lee el sensor.",
    dificultad: "media",
    componentesUsados: [
      { componenteId: esp, nombre: "ESP32-S3", cantidad: 1 },
      { componenteId: sensor, nombre: "DHT22", cantidad: 1 },
      { componenteId: descartado, nombre: "Módulo viejo", cantidad: 1 },
    ],
    componentesFaltantes: ["caja impresa"],
    pasos: ["Conectar el sensor"],
    impresion: null,
  };
  const plan = proyectoDesdeSugerencia({
    sugerencia,
    nombresOcupados: ["Estación"],
    idsVigentes: new Set([esp, sensor]),
  });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.estado, "planificado");
  assert.equal(plan.nombre, "Estación (2)");
  assert.deepEqual(plan.lineas, [
    { componenteId: esp, cantidad: 1 },
    { componenteId: sensor, cantidad: 1 },
  ]);
  assert.match(plan.notas, /Falta:/);
  assert.match(plan.notas, /Ya no están en el inventario:/);
  assert.equal("movimiento" in plan, false);
  assert.equal("cantidadPosterior" in plan, false);
  assert.equal(nombreLibre("Placa", ["Otra"]), "Placa");
});

test("el día del cupo cambia a las 00:00 de Argentina", () => {
  assert.equal(inicioDelDia(new Date("2026-12-02T02:59:00.000Z")).toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(inicioDelDia(new Date("2026-12-02T03:00:00.000Z")).toISOString(), "2026-12-02T03:00:00.000Z");
  assert.equal(inicioDelDia(new Date("2026-12-02T15:30:00.000Z")).toISOString(), "2026-12-02T03:00:00.000Z");
});

test("el modelo por defecto es gpt-4o-mini y el texto de ganas se recorta", () => {
  assert.equal(modeloConfigurado(undefined), "gpt-4o-mini");
  assert.equal(modeloConfigurado("  "), "gpt-4o-mini");
  assert.equal(modeloConfigurado("gpt-4o"), "gpt-4o");
  assert.equal(modeloConfigurado("gpt-4o\nmini"), "gpt-4o-mini");
  assert.equal(textoGanas("  un   reloj  "), "un reloj");
  assert.equal(textoGanas("   "), null);
  assert.equal(textoGanas("a".repeat(800))?.length, 500);
  assert.equal(indiceSugerencia("0"), 0);
  assert.equal(indiceSugerencia("6"), null);
  assert.equal(indiceSugerencia("-1"), null);
});

test("la llamada a OpenAI va mockeada, con el modelo y el esquema, y no reintenta", async () => {
  const pedidos: Array<{ url: string; body: Record<string, unknown>; auth: string }> = [];
  const contenido = {
    sugerencias: [
      {
        titulo: "Medidor de banco",
        descripcion: "Temperatura con lo que hay.",
        dificultad: "facil",
        componentesUsados: [
          { ref: "c2", cantidad: 1 },
          { ref: "c9", cantidad: 4 },
        ],
        componentesFaltantes: ["caja"],
        pasos: ["Conectar", "Leer"],
        impresion: { material: "PLA", color: "negro", gramos: 18 },
      },
      {
        titulo: "Luz de aviso",
        descripcion: "Un LED con la resistencia.",
        dificultad: "media",
        componentesUsados: [{ ref: "c3", cantidad: 2 }],
        componentesFaltantes: [],
        pasos: ["Elegir el pin"],
        impresion: null,
      },
      {
        titulo: "Solo fantasía",
        descripcion: "No usa nada del inventario.",
        dificultad: "dificil",
        componentesUsados: [{ ref: "no", cantidad: 1 }],
        componentesFaltantes: ["todo"],
        pasos: ["Comprar"],
        impresion: null,
      },
    ],
  };

  const fetchMock: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    const headers = new Headers(init?.headers);
    pedidos.push({ url, body, auth: headers.get("authorization") ?? "" });
    return new Response(
      JSON.stringify({
        id: "chatcmpl-test",
        object: "chat.completion",
        created: 0,
        model: body.model,
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: JSON.stringify(contenido) },
            finish_reason: "stop",
          },
        ],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };

  const cliente = crearClienteSugerencias("test-key", { fetch: fetchMock, timeoutMs: 1000 });
  const resultado = await generarSugerenciasConCliente(cliente, {
    piezas: inventario,
    incluirPendientes: true,
    ganas: "un medidor",
    modelo: "gpt-4o-mini-2024-07-18",
    generadasHoy: 0,
  });

  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0]?.url ?? "", /\/chat\/completions$/);
  assert.equal(pedidos[0]?.auth, "Bearer test-key");
  assert.equal(pedidos[0]?.body.model, "gpt-4o-mini-2024-07-18");
  assert.equal(pedidos[0]?.body.max_completion_tokens, 2500);
  const formato = pedidos[0]?.body.response_format as {
    type?: string;
    json_schema?: { name?: string; strict?: boolean };
  };
  assert.equal(formato.type, "json_schema");
  assert.equal(formato.json_schema?.name, "sugerencias");
  assert.equal(formato.json_schema?.strict, true);
  const user = JSON.stringify(pedidos[0]?.body.messages);
  assert.match(user, /ESP32-S3/);
  assert.match(user, /DHT22/);
  assert.doesNotMatch(user, /Módulo viejo/);
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.sugerencias.length, 2);
  assert.equal(resultado.sugerencias[0]?.componentesUsados[0]?.componenteId, esp);
  assert.equal(
    resultado.sugerencias[0]?.componentesUsados.some((linea) => linea.componenteId === "c9"),
    false,
  );
  assert.equal(resultado.sugerencias[1]?.componentesUsados[0]?.componenteId, resistencia);
  assert.deepEqual(resultado.sugerencias[0]?.impresion, { material: "PLA", color: "negro", gramos: 18 });
});

test("el disponible descuenta lo reservado y el bajo mínimo entra aunque no quede stock", () => {
  const piezas = piezasParaSugerir(
    [
      pieza({
        id: esp,
        nombre: "ESP32-S3",
        cantidad: 2,
        estado: "en_stock",
        reservado: 2,
        stockMinimo: 1,
      }),
      pieza({
        id: resistencia,
        nombre: "Resistencia 10k",
        cantidad: 0,
        estado: "en_stock",
        stockMinimo: 10,
      }),
    ],
    false,
  );
  assert.equal(piezas.piezas.find((item) => item.id === esp)?.disponible, 0);
  assert.equal(piezas.piezas.find((item) => item.id === resistencia)?.bajoMinimo, true);
  const mensajes = armarMensajes({
    piezas: piezas.piezas,
    ganas: null,
    recortado: false,
    bobinas: [{ material: "PLA", color: "negro", restanteG: "320.00" }],
  });
  assert.match(mensajes.user, /PLA/);
  assert.match(mensajes.user, /bajo_minimo/);
  assert.match(mensajes.system, /no descuenta stock ni filamento/);
});
