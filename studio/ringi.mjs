#!/usr/bin/env node
// Ringi: the studio's approval workflow. See studio/README.md.
//
//   propose --kind art|story --by <role> --title "…" --body "…" [--files a,b]
//   review  <slip> --by art-director|storyteller --verdict approve|return --note "…"
//   revise  <slip> --by <role> --note "what changed"
//   seal    --by art-director|storyteller --note "…" <file…>   (or --all)
//   playtest --verdict pass|fail --report <markdown file>
//   list | check
//
// The names are a convention, not a login: the seal proves that a file has not
// changed since it was approved, not who typed the command.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const DOMAINS = JSON.parse(readFileSync(join(HERE, "domains.json"), "utf8"));
const OWNER = { art: "art-director", story: "storyteller" };
const SLIPS = join(HERE, "slips");
const SEALS = join(HERE, "seals");
const PLAYTESTS = join(HERE, "playtests");

const die = (msg) => { console.error(`ringi: ${msg}`); process.exit(1); };
const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback);
const writeJson = (p, data, flag = "w") => writeFileSync(p, JSON.stringify(data, null, 2) + "\n", { flag });
const hash = (text) => createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex").slice(0, 12);
const fileHash = (f) => {
  const p = join(REPO, DOMAINS.root, f);
  return existsSync(p) ? hash(readFileSync(p, "utf8")) : null;
};

function sources(dir = join(REPO, DOMAINS.root), prefix = "") {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name), `${prefix}${e.name}/`) : [prefix + e.name]))
    .filter((f) => !f.endsWith(".test.js"))
    .sort();
}
const buildHash = () => hash(sources().map((f) => `${f}:${fileHash(f)}`).join("\n"));

function parse(argv) {
  const opts = {}, rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) rest.push(argv[i]);
    else if (argv[i] === "--all") opts.all = true;
    else {
      if (argv[i + 1] === undefined) die(`${argv[i]} needs a value`);
      opts[argv[i].slice(2)] = argv[++i];
    }
  }
  return { opts, rest };
}
const need = (opts, ...keys) => keys.forEach((k) => opts[k] || die(`--${k} is required`));
const slips = () => readdirSync(SLIPS).filter((f) => f.endsWith(".json")).sort().map((f) => readJson(join(SLIPS, f)));
const kindOf = (by) => Object.keys(OWNER).find((k) => OWNER[k] === by) || die(`only ${Object.values(OWNER).join(" or ")} may do this`);
const loadSlip = (id) => {
  const p = join(SLIPS, `${id}.json`);
  return existsSync(p) ? [p, readJson(p)] : die(`no slip ${id}`);
};
const domainFile = (f) => f.replace(/^\.?\/?src\/sakura-sekai\//, "");

const commands = {
  propose({ opts }) {
    need(opts, "kind", "by", "title", "body");
    if (!OWNER[opts.kind]) die("--kind is art or story");
    const slip = {
      id: "", kind: opts.kind, by: opts.by, title: opts.title, body: opts.body,
      files: opts.files ? opts.files.split(",").map(domainFile) : [], status: "pending", trail: [],
    };
    // Several people file at once, so claim the next free number atomically.
    for (let n = slips().length + 1; ; n++) {
      slip.id = `${String(n).padStart(3, "0")}`;
      try { writeJson(join(SLIPS, `${slip.id}.json`), slip, "wx"); break; }
      catch (e) { if (e.code !== "EEXIST") throw e; }
    }
    console.log(`slip ${slip.id} filed, waiting for the ${OWNER[slip.kind]}`);
  },
  review({ opts, rest }) {
    need(opts, "by", "verdict", "note");
    const [p, slip] = loadSlip(rest[0]);
    if (OWNER[slip.kind] !== opts.by) die(`slip ${slip.id} is a ${slip.kind} decision; only the ${OWNER[slip.kind]} may review it`);
    if (slip.by === opts.by && opts.verdict === "approve" && !slip.trail.length) console.log("note: self-filed slip");
    if (!["approve", "return"].includes(opts.verdict)) die("--verdict is approve or return");
    slip.status = opts.verdict === "approve" ? "approved" : "returned";
    slip.trail.push({ by: opts.by, action: slip.status, note: opts.note });
    writeJson(p, slip);
    console.log(`slip ${slip.id} ${slip.status}`);
  },
  revise({ opts, rest }) {
    need(opts, "by", "note");
    const [p, slip] = loadSlip(rest[0]);
    if (slip.status !== "returned") die(`slip ${slip.id} is ${slip.status}, not returned`);
    slip.status = "pending";
    slip.trail.push({ by: opts.by, action: "revised", note: opts.note });
    writeJson(p, slip);
    console.log(`slip ${slip.id} back to the ${OWNER[slip.kind]}`);
  },
  seal({ opts, rest }) {
    need(opts, "by", "note");
    const kind = kindOf(opts.by);
    const files = opts.all ? DOMAINS[kind] : rest.map(domainFile);
    if (!files.length) die("name the files to seal, or pass --all");
    const p = join(SEALS, `${kind}.json`);
    const seals = readJson(p, {});
    for (const f of files) {
      if (!DOMAINS[kind].includes(f)) die(`${f} is not in the ${kind} domain`);
      const h = fileHash(f) || die(`${f} does not exist`);
      seals[f] = { hash: h, note: opts.note };
      console.log(`sealed ${f} ${h}`);
    }
    mkdirSync(SEALS, { recursive: true });
    writeJson(p, seals);
  },
  playtest({ opts }) {
    need(opts, "verdict", "report");
    if (!["pass", "fail"].includes(opts.verdict)) die("--verdict is pass or fail");
    const n = String(readdirSync(PLAYTESTS).filter((f) => f.endsWith(".md")).length + 1).padStart(2, "0");
    const body = readFileSync(opts.report, "utf8").trim();
    writeFileSync(join(PLAYTESTS, `${n}.md`), `---\niteration: ${n}\nbuild: ${buildHash()}\nverdict: ${opts.verdict}\n---\n\n${body}\n`);
    console.log(`playtest ${n} recorded: ${opts.verdict} (build ${buildHash()})`);
  },
  list() {
    for (const s of slips()) console.log(`${s.id}  ${s.status.padEnd(8)}  ${s.kind.padEnd(5)}  ${s.by.padEnd(14)}  ${s.title}`);
  },
  check() {
    const problems = [];
    for (const s of slips()) if (s.status !== "approved") problems.push(`slip ${s.id} is ${s.status} (${OWNER[s.kind]}): ${s.title}`);
    for (const kind of Object.keys(OWNER)) {
      const seals = readJson(join(SEALS, `${kind}.json`), {});
      for (const f of DOMAINS[kind]) {
        if (!seals[f]) problems.push(`${f} has no ${kind} seal`);
        else if (seals[f].hash !== fileHash(f)) problems.push(`${f} changed since the ${OWNER[kind]} sealed it`);
      }
    }
    const last = readdirSync(PLAYTESTS).filter((f) => f.endsWith(".md")).sort().pop();
    if (!last) problems.push("nobody has playtested this");
    else {
      const head = readFileSync(join(PLAYTESTS, last), "utf8");
      if (!head.includes(`build: ${buildHash()}`)) problems.push(`the last playtest (${last}) was of an older build`);
      if (!/^verdict: pass$/m.test(head)) problems.push(`the last playtest (${last}) failed`);
    }
    if (problems.length) { console.log(problems.map((p) => `✗ ${p}`).join("\n")); process.exit(1); }
    console.log(`✓ every slip approved, every seal intact, build ${buildHash()} playtested`);
  },
};

const { opts, rest } = parse(process.argv.slice(3));
const run = commands[process.argv[2]];
run ? run({ opts, rest }) : die(`commands: ${Object.keys(commands).join(", ")}`);
