import assert from "node:assert/strict";
import test from "node:test";
import {
  destinoDeLectura,
  filtroEtiquetas,
  hrefEtiquetas,
  rutaCompartimento,
  rutaComponente,
  urlDeRuta,
} from "./etiquetas";

const ID = "11111111-1111-4111-8111-111111111111";

test("el QR de un componente abre su ficha, en cualquier host", () => {
  assert.equal(rutaComponente(ID), `/componentes/${ID}`);
  assert.equal(destinoDeLectura(`https://taller.example/componentes/${ID}`), `/componentes/${ID}`);
  assert.equal(destinoDeLectura(`http://localhost:3000/componentes/${ID}/`), `/componentes/${ID}`);
  assert.equal(destinoDeLectura(`/componentes/${ID.toUpperCase()}`), `/componentes/${ID}`);
});

test("el QR de un compartimento conserva el número", () => {
  assert.equal(rutaCompartimento(ID, 5), `/almacenes/${ID}?compartimento=5`);
  assert.equal(
    destinoDeLectura(`https://x.test/almacenes/${ID}?compartimento=5`),
    `/almacenes/${ID}?compartimento=5`,
  );
  assert.equal(destinoDeLectura(`https://x.test/almacenes/${ID}?compartimento=0`), `/almacenes/${ID}`);
  assert.equal(destinoDeLectura(`https://x.test/almacenes/${ID}`), `/almacenes/${ID}`);
});

test("el QR de una bobina abre su ficha", () => {
  assert.equal(destinoDeLectura(`https://taller.example/impresion/bobinas/${ID}`), `/impresion/bobinas/${ID}`);
});

test("un código de tupper va al buscador que ya existe", () => {
  assert.equal(destinoDeLectura("T-03 / 5"), "/almacenes/ir?q=T-03%20%2F%205");
  assert.equal(destinoDeLectura("T-12"), "/almacenes/ir?q=T-12");
});

test("no sale del taller ni acepta basura", () => {
  assert.equal(destinoDeLectura("javascript:alert(1)"), null);
  assert.equal(destinoDeLectura(`//evil.test/componentes/${ID}`), null);
  assert.equal(destinoDeLectura(`https://user:pass@x.test/componentes/${ID}`), null);
  assert.equal(destinoDeLectura(`https://x.test/componentes/${ID}/editar`), null);
  assert.equal(destinoDeLectura(`https://x.test/componentes/${ID}/../../login`), null);
  assert.equal(destinoDeLectura("https://mercadolibre.com.ar/MLA-1"), null);
  assert.equal(destinoDeLectura(""), null);
  assert.equal(destinoDeLectura("a".repeat(2001)), null);
});

test("la hoja de etiquetas arma el filtro y el enlace", () => {
  assert.deepEqual(filtroEtiquetas("componentes", ID.toUpperCase()), {
    tipo: "componentes",
    almacenId: ID,
  });
  assert.deepEqual(filtroEtiquetas("todo", "no"), { tipo: "", almacenId: "" });
  assert.equal(hrefEtiquetas({ tipo: "", almacenId: "" }), "/etiquetas");
  assert.equal(
    hrefEtiquetas({ tipo: "compartimentos", almacenId: ID }),
    `/etiquetas?tipo=compartimentos&almacen=${ID}`,
  );
  assert.equal(urlDeRuta("https://taller.example", `/componentes/${ID}`), `https://taller.example/componentes/${ID}`);
  assert.equal(urlDeRuta(null, `/componentes/${ID}`), null);
});
