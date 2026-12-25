#!/usr/bin/env node
// Banco SQL local sin Docker (decisión del 2026-12-20).
// Usa el Postgres 16 instalado en el equipo, pero en un clúster PROPIO y desechable
// (carpeta .pgdata, puerto 54329, autenticación trust solo en localhost):
// no toca el servicio de Postgres del sistema ni pide contraseñas.
//
//   node scripts/db-local.mjs start   → crea el clúster si falta y lo levanta
//   node scripts/db-local.mjs stop
//   node scripts/db-local.mjs reset   → base nueva: stub de Supabase + migraciones + seed
//   node scripts/db-local.mjs test    → reset + cada supabase/tests/*.test.sql
//
// PG_BIN apunta a la carpeta bin de Postgres 16 si no está en la ruta por defecto.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const pgBin = process.env.PG_BIN ?? "C:/Program Files/PostgreSQL/16/bin";
const dataDir = join(root, ".pgdata");
const port = process.env.PG_TEST_PORT ?? "54329";
const dbName = "profetopia_test";
const exe = (name) => join(pgBin, process.platform === "win32" ? `${name}.exe` : name);

function run(name, args, opts = {}) {
  return execFileSync(exe(name), args, { stdio: "inherit", ...opts });
}

function psqlFile(file, db = dbName) {
  const r = spawnSync(
    exe("psql"),
    ["-h", "localhost", "-p", port, "-U", "postgres", "-d", db, "-X", "-q",
     "-v", "ON_ERROR_STOP=1", "-f", file],
    { encoding: "utf8" },
  );
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

function psqlCmd(sql, db = "postgres") {
  run("psql", ["-h", "localhost", "-p", port, "-U", "postgres", "-d", db, "-X", "-q",
    "-v", "ON_ERROR_STOP=1", "-c", sql]);
}

function isRunning() {
  if (!existsSync(dataDir)) return false;
  return spawnSync(exe("pg_ctl"), ["status", "-D", dataDir]).status === 0;
}

function start() {
  if (!existsSync(join(dataDir, "PG_VERSION"))) {
    run("initdb", ["-D", dataDir, "-U", "postgres", "--auth=trust", "--encoding=UTF8",
      "--locale=C", "--no-instructions"]);
  }
  if (!isRunning()) {
    // En Linux la carpeta del socket por defecto es del sistema: se usa la del clúster.
    const socket = process.platform === "win32" ? "" : ` -k ${dataDir}`;
    // stdio "ignore": en Windows el servidor hereda las tuberías y node se quedaría esperando.
    run("pg_ctl", ["start", "-D", dataDir, "-w", "-l", join(dataDir, "server.log"),
      "-o", `-p ${port} -c listen_addresses=localhost -c timezone=UTC${socket}`], { stdio: "ignore" });
    console.log(`Postgres de pruebas en localhost:${port}`);
  }
}

function stop() {
  if (isRunning()) run("pg_ctl", ["stop", "-D", dataDir, "-m", "fast"]);
}

function sqlFiles(dir, suffix) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(suffix)).sort().map((f) => join(dir, f));
}

function reset() {
  start();
  psqlCmd(`drop database if exists ${dbName} with (force)`);
  psqlCmd(`create database ${dbName}`);
  const steps = [
    join(root, "supabase/tests/_supabase_stub.sql"),
    ...sqlFiles(join(root, "supabase/migrations"), ".sql"),
    join(root, "supabase/seed.sql"),
  ].filter((f) => existsSync(f));
  for (const file of steps) {
    const r = psqlFile(file);
    if (!r.ok) {
      console.error(`\n✗ Falló ${file}\n${r.out}`);
      process.exit(1);
    }
    console.log(`✓ ${file.replace(root, "").replaceAll("\\", "/")}`);
  }
}

function test() {
  reset();
  const files = sqlFiles(join(root, "supabase/tests"), ".test.sql");
  let failed = 0;
  let passed = 0;
  for (const file of files) {
    const r = psqlFile(file);
    const oks = (r.out.match(/NOTICE: {2}ok - /g) ?? []).length;
    passed += oks;
    const name = file.replace(root, "").replaceAll("\\", "/");
    if (r.ok) {
      console.log(`✓ ${name} (${oks} comprobaciones)`);
    } else {
      failed += 1;
      console.error(`✗ ${name}\n${r.out.split("\n").filter((l) => !l.includes("NOTICE:  ok - ")).join("\n")}`);
    }
  }
  console.log(`\n${passed} comprobaciones pasaron; ${failed} archivo(s) con fallas.`);
  process.exit(failed ? 1 : 0);
}

const commands = { start, stop, reset, test };
const cmd = process.argv[2];
if (!commands[cmd]) {
  console.error("Uso: node scripts/db-local.mjs start|stop|reset|test");
  process.exit(2);
}
commands[cmd]();
