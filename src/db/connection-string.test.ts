import assert from "node:assert/strict";
import test from "node:test";
import { normalizeConnectionString } from "./connection-string";

const pooled =
  "postgresql://user:clave@ep-ejemplo-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";

test("sslmode=require pasa a verify-full y conserva el host pooled", () => {
  const url = normalizeConnectionString(pooled);
  assert.match(url, /ep-ejemplo-pooler\.us-east-1\.aws\.neon\.tech/);
  assert.match(url, /[?&]sslmode=verify-full(?=$|&)/);
  assert.doesNotMatch(url, /sslmode=require/);
});

test("prefer y verify-ca también quedan en verify-full", () => {
  assert.match(normalizeConnectionString("postgres://u:p@localhost/db?sslmode=prefer"), /sslmode=verify-full/);
  assert.match(
    normalizeConnectionString("postgres://u:p@localhost/db?sslmode=verify-ca"),
    /sslmode=verify-full/,
  );
});

test("no reescribe verify-full, una URL local ni uselibpqcompat", () => {
  const local = "postgresql://control:control@localhost:5432/control_stock";
  const full = `${pooled.replace("require", "verify-full")}&channel_binding=require`;
  const compat = "postgresql://u:p@ep-x-pooler.neon.tech/neondb?uselibpqcompat=true&sslmode=require";
  assert.equal(normalizeConnectionString(local), local);
  assert.equal(normalizeConnectionString(full), full);
  assert.equal(normalizeConnectionString(compat), compat);
});

test("conserva la clave y el resto de los parámetros", () => {
  const url = normalizeConnectionString(
    "postgresql://user:p%40ss@ep-x-pooler.neon.tech/neondb?channel_binding=require&sslmode=require",
  );
  assert.match(url, /p%40ss@ep-x-pooler\.neon\.tech/);
  assert.match(url, /channel_binding=require/);
  assert.match(url, /sslmode=verify-full$/);
});
