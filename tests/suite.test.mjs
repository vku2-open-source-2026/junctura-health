// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const suite = read("../suite.json");
const schema = read("../schemas/suite.schema.json");
const packageJson = read("../package.json");
const suiteDocs = readFileSync(new URL("../docs/SUITE.md", import.meta.url), "utf8");

// A tiny validator over the JSON Schema keywords used by schemas/suite.schema.json.
// The repository has no schema library dependency; this keeps the suite manifest
// checked in the same dependency-free way as the collection schemas.
const typeOf = value => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value);
const fitsType = (type, value) => type === "integer"
  ? typeof value === "number" && Number.isInteger(value)
  : typeOf(value) === type;

const resolveRef = (root, ref) => {
  assert.match(ref, /^#\//, `${ref}: only local JSON pointers are supported`);
  return ref.slice(2).split("/").reduce((node, key) => {
    const unescaped = key.replaceAll("~1", "/").replaceAll("~0", "~");
    assert.ok(node && Object.hasOwn(node, unescaped), `${ref}: pointer not found`);
    return node[unescaped];
  }, root);
};

function validate(node, value, path, root, errors) {
  if (node.$ref) {
    validate(resolveRef(root, node.$ref), value, path, root, errors);
    return;
  }
  if (node.oneOf) {
    const matches = node.oneOf.filter(option => {
      const found = [];
      validate(option, value, path, root, found);
      return found.length === 0;
    });
    if (matches.length !== 1) errors.push(`${path}: must match exactly one oneOf branch (matched ${matches.length})`);
  }
  if (node.const !== undefined && value !== node.const) errors.push(`${path}: expected ${JSON.stringify(node.const)}`);
  if (node.enum !== undefined && !node.enum.includes(value)) errors.push(`${path}: value outside enum`);
  if (node.type !== undefined && !fitsType(node.type, value)) {
    errors.push(`${path}: expected ${node.type}, got ${typeOf(value)}`);
    return;
  }
  if (typeof value === "string" && node.pattern !== undefined && !new RegExp(node.pattern).test(value)) {
    errors.push(`${path}: does not match ${node.pattern}`);
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) errors.push(`${path}: fewer than ${node.minItems} items`);
    if (node.items) value.forEach((item, index) => validate(node.items, item, `${path}[${index}]`, root, errors));
  }
  if (typeOf(value) === "object") {
    for (const field of node.required ?? []) {
      if (!Object.hasOwn(value, field)) errors.push(`${path}: missing required field "${field}"`);
    }
    for (const [field, child] of Object.entries(value)) {
      if (Object.hasOwn(node.properties ?? {}, field)) validate(node.properties[field], child, `${path}.${field}`, root, errors);
      else if (node.additionalProperties === false) errors.push(`${path}: unexpected field "${field}"`);
    }
  }
}

const check = value => {
  const errors = [];
  validate(schema, value, "suite", schema, errors);
  return errors;
};

test("suite.json is valid against schemas/suite.schema.json", () => {
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(check(suite), []);
});

test("suite version is CalVer and component versions are SemVer", () => {
  assert.match(suite.version, /^[0-9]{4}\.(0[1-9]|1[0-2])$/);
  const semver = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
  for (const component of suite.components) assert.match(component.version, semver, component.repo);
});

test("suite components are unique and pin the expected releases", () => {
  const repos = suite.components.map(component => component.repo);
  assert.equal(new Set(repos).size, repos.length, "duplicate repository in suite.json");

  const expected = new Map([
    ["vku2-open-source-2026/junctura-dxos", { version: "0.5.1", role: "core" }],
    ["vku2-open-source-2026/junctura-workspace", { version: "0.2.1", role: "workspace" }],
    ["vku2-open-source-2026/junctura-health", { version: packageJson.version, role: "pack" }],
    ["vku2-open-source-2026/junctura-clinic", { version: "0.3.1", role: "app" }],
    ["vku2-open-source-2026/junctura-hospital", { version: "0.3.1", role: "app" }],
    ["vku2-open-source-2026/junctura-pharmacy", { version: "0.3.1", role: "app" }],
    ["vku2-open-source-2026/junctura-insurance", { version: "0.3.1", role: "app" }],
    ["vku2-open-source-2026/junctura-myhealth", { version: "0.3.1", role: "app" }],
  ]);

  assert.deepEqual(new Set(repos), new Set(expected.keys()));
  for (const component of suite.components) {
    const wanted = expected.get(component.repo);
    assert.equal(component.version, wanted.version, `${component.repo}: version`);
    assert.equal(component.role, wanted.role, `${component.repo}: role`);
    assert.ok(suiteDocs.includes(`| \`${component.repo}\` | ${component.version} | ${component.role} |`), component.repo);
  }

  const core = suite.components.find(component => component.role === "core");
  assert.deepEqual(core.image, {
    core: "ghcr.io/vku2-open-source-2026/junctura-core:v0.5.1",
    console: "ghcr.io/vku2-open-source-2026/junctura-console:v0.5.1",
  });
});

test("the whole-suite Compose file follows the manifest", () => {
  const compose = readFileSync(new URL("../compose.suite.yaml", import.meta.url), "utf8");
  assert.match(compose, /^name: junctura-suite$/m);
  assert.doesNotMatch(compose, /^\s{2}dxos:/m, "DX-OS runs separately, its stack is not embedded");
  assert.doesNotMatch(compose, /^\s+[A-Z0-9_]*SECRET\s*:\s*\S/m, "no secret value may live in the Compose file");
  assert.match(compose, /\/junctura-health:ro/, "apps mount the shared Health data read-only");
  assert.match(compose, /JUNCTURA_PACK_DIR: \/packs\/health/, "Workspace serves the Health pack");
  assert.match(compose, /Docker Engine on Linux[\s\S]*Docker Desktop 4\.34\+[\s\S]*host networking enabled/);

  const lines = compose.split("\n");
  const start = lines.indexOf("services:");
  assert.ok(start >= 0, "compose.suite.yaml has no services section");
  const services = new Map();
  let current;
  for (const line of lines.slice(start + 1)) {
    if (/^[a-z]/.test(line)) break;
    const name = line.match(/^  ([a-z][a-z0-9-]*):$/);
    if (name) { current = []; services.set(name[1], current); continue; }
    current?.push(line);
  }

  const appNames = suite.components.filter(item => item.role === "app").map(item => item.repo.split("/").at(-1).replace("junctura-", ""));
  assert.deepEqual([...services.keys()].sort(), ["workspace", "workspace-api", ...appNames].sort());
  assert.doesNotMatch(compose, /ghcr\.io\/[^ ]*junctura-(core|console)/, "DX-OS images are not part of this bundle");
  const workspace = services.get("workspace");
  const workspaceMounts = workspace.filter(line => /^\s+- \S+:\/\S+/.test(line));
  for (const mount of workspaceMounts) assert.match(mount, /:ro$/, `Workspace keeps no data of its own: ${mount.trim()}`);
  assert.match(workspace.join("\n"), /source: \$\{WORKSPACE_CONFIG:-\.\/\.junctura\/demo\/workspace\.config\.json\}\s+target: \/srv\/portal\/config\.json\s+read_only: true\s+bind:\s+create_host_path: false/);
  const workspaceApi = services.get("workspace-api").join("\n");
  assert.match(workspaceApi, /- \.\/pack:\/packs\/health:ro/, "Workspace API mounts only the pack, read-only");
  assert.doesNotMatch(workspaceApi, /-data:/, "Workspace API keeps no local data volume");

  for (const name of appNames) {
    const body = services.get(name).join("\n");
    const upper = name.toUpperCase();
    assert.match(body, new RegExp(`context: \\$\\{${upper}_DIR:-\\.\\./junctura-${name}\\}\\n`), `${name}: builds from its sibling repository`);
    assert.ok(body.includes(`- .env.suite.${name}`), `${name}: reads its private env file`);
    // Host networking: the app talks to DX-OS on loopback (server-client refuses plain HTTP elsewhere).
    assert.match(body, /network_mode: host/, `${name}: uses the host network`);
    assert.match(body, new RegExp(`PORT: \\$\\{${upper}_PORT:-[0-9]+\\}`), `${name}: listens on its own configurable port`);
    assert.doesNotMatch(body, /^\s+ports:/m, `${name}: publishes no port beside host networking`);
    for (const mount of body.split("\n").filter(line => /^\s+- \S+:\/\S+/.test(line))) {
      assert.match(mount, /:ro$/, `${name}: keeps no data of its own: ${mount.trim()}`);
    }
  }
});

test("the Suite guide describes the Clinic handoff and Hospital workflow deployment", () => {
  assert.match(suiteDocs, /`clinic_referrals` trên DX-OS/);
  assert.doesNotMatch(suiteDocs, /Clinic[^.]*gọi Workspace/);
  assert.match(suiteDocs, /`junctura_hospital_intake_v1`[\s\S]*`junctura-hospital`:\s+```sh\s+npm run workflow:setup/);
  assert.match(suiteDocs, /`OIDC_WEB_CLIENT_ID=health-portal-web`/);
});
