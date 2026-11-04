// Compara o catálogo exportado do código com o estado de uma ferramenta externa.
//
// Uso: node cross-check.mjs catalog.json external.json [--fields=a,b] [--prop-names-only]
//
// Os dois arquivos seguem o mesmo schema:
// [{ name, description, context, type, conversion, params: [{ name, type, required }] }]
//
// Sai com 0 sem diferenças, 1 com diferenças e 2 em erro de uso.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const paths = args.filter((a) => !a.startsWith("--"));
if (paths.length !== 2) {
  console.error("Uso: node cross-check.mjs catalog.json external.json [--fields=a,b] [--prop-names-only]");
  process.exit(2);
}

const fieldsFlag = flags.find((f) => f.startsWith("--fields="));
const fields = fieldsFlag
  ? fieldsFlag.slice("--fields=".length).split(",").filter(Boolean)
  : ["description", "context", "type", "conversion"];
const propNamesOnly = flags.includes("--prop-names-only");

const [catalog, external] = paths.map((p) => JSON.parse(readFileSync(p, "utf8")));
const byName = new Map(external.map((e) => [e.name, e]));
const rows = [];
const add = (evento, campo, catalogo, ferramenta) => rows.push({ evento, campo, catalogo: String(catalogo), ferramenta: String(ferramenta) });
const diff = (name, field, want, got) => {
  if ((want ?? null) !== (got ?? null)) add(name, field, want, got);
};

for (const ev of catalog) {
  const found = byName.get(ev.name);
  if (!found) {
    add(ev.name, "evento", "existe", "faltando");
    continue;
  }
  for (const field of fields) diff(ev.name, field, ev[field], found[field]);

  const props = new Map((found.params ?? []).map((p) => [p.name, p]));
  for (const p of ev.params ?? []) {
    const q = props.get(p.name);
    if (!q) {
      add(ev.name, `prop ${p.name}`, p.type ?? "existe", "faltando");
      continue;
    }
    if (!propNamesOnly) {
      diff(ev.name, `prop ${p.name}.type`, p.type, q.type);
      diff(ev.name, `prop ${p.name}.required`, Boolean(p.required), Boolean(q.required));
    }
    props.delete(p.name);
  }
  for (const extra of props.keys()) add(ev.name, `prop ${extra}`, "ausente", "sobrando");
  byName.delete(ev.name);
}
for (const name of byName.keys()) add(name, "evento", "ausente", "só na ferramenta");

if (rows.length) console.table(rows);
console.log(`${rows.length} diferenças em ${catalog.length} eventos do catálogo`);
process.exit(rows.length ? 1 : 0);
