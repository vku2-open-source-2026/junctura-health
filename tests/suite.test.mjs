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

test("the Suite and all component releases share the Health package version", () => {
  assert.equal(suite.version, packageJson.version);
  for (const component of suite.components) assert.equal(component.version, suite.version, component.repo);
});

test("suite components are unique and pin the expected releases", () => {
  const repos = suite.components.map(component => component.repo);
  assert.equal(new Set(repos).size, repos.length, "duplicate repository in suite.json");

  const expected = new Map([
    ["vku2-open-source-2026/junctura-dxos", "core"],
    ["vku2-open-source-2026/junctura-workspace", "workspace"],
    ["vku2-open-source-2026/junctura-health", "pack"],
    ["vku2-open-source-2026/junctura-clinic", "app"],
    ["vku2-open-source-2026/junctura-hospital", "app"],
    ["vku2-open-source-2026/junctura-pharmacy", "app"],
    ["vku2-open-source-2026/junctura-insurance", "app"],
    ["vku2-open-source-2026/junctura-myhealth", "app"],
  ]);

  assert.deepEqual(new Set(repos), new Set(expected.keys()));
  for (const component of suite.components) {
    assert.equal(component.role, expected.get(component.repo), `${component.repo}: role`);
    assert.ok(suiteDocs.includes(`| \`${component.repo}\` | ${component.version} | ${component.role} |`), component.repo);
  }

  const core = suite.components.find(component => component.role === "core");
  assert.deepEqual(core.image, {
    core: `ghcr.io/vku2-open-source-2026/junctura-core:v${suite.version}`,
    console: `ghcr.io/vku2-open-source-2026/junctura-console:v${suite.version}`,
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

test("the Suite guide covers direct referrals, hospital transfers and the separate Hospital B runtime", () => {
  assert.doesNotMatch(suiteDocs, /Clinic[^.]*gọi Workspace/);
  assert.match(suiteDocs, /`junctura-hospital-b`\) với web 5186, API 5196 và .* HTTPS 8447/);
  assert.match(suiteDocs, /\*\*A'\.\*\* Clinic mở phiếu trực tiếp đến B/);
  assert.match(suiteDocs, /cùng quy trình ở Tầng 1.*B → A/);
  assert.match(suiteDocs, /`OIDC_WEB_CLIENT_ID=health-portal-web`/);
});
