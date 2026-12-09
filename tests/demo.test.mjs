// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { APPS as CONTRACT_APPS, getContract } from "../contracts/index.mjs";
import {
  APPS, capabilityKey, DEMO_CONTRACTS, appWebOrigins, compareVersions, existingGrant, HOSPITAL_DEPLOYMENT, internalOrigins, mergeWebClient, namesFor, parseArgs, parseEnv,
  planGrants, portalClient, portalOrigins, PORTAL, PORTAL_APP, providers, publicOrigin, renderAppEnv, scopedApp,
  splitName, staffPrincipals, supersededGrants, userRepresentation, webClient,
} from "../demo/plan.mjs";
import { demoPassword, ensureAccounts, ensureApplication, ensureCapability, ensureGrant, ensurePatientBindings, ensureWebClient, resolveDxos, retireSuperseded } from "../demo/setup.mjs";
import { loadData, withSubjects } from "../seed/generate.mjs";

const reply = (status, body, headers = {}) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
const temp = () => mkdtempSync(join(tmpdir(), "junctura-health-"));

test("demo patient setup preserves a verified binding and refuses a conflicting account claim", async () => {
  const attributes = { tenant_id: ["production"], subject_id: ["patient-canonical"] };
  const expected = { view: ["admin"], edit: ["admin"] };
  const stack = {
    issuer: "https://issuer.example", tenant: "production",
    async admin(path, body) {
      assert.equal(body, undefined, "existing attributes are never rewritten");
      if (path === "users/profile") return reply(200, { attributes: [{ name: "subject_id", permissions: expected }] });
      assert.equal(path, "users/patient-login");
      return reply(200, { id: "patient-login", attributes });
    },
    async must(response, statuses) { assert.ok(statuses.includes(response.status)); return response; },
    async sql(query) { assert.match(query, /^SELECT subject_id/); return "patient-canonical"; },
  };
  const accounts = [{ role: "patient", subject: "seeded", username: "patient" }];
  const ensure = () => ensurePatientBindings(stack, value => `'${value}'`, accounts, { seeded: "patient-login" });
  await ensure();
  attributes.subject_id = ["another-patient"];
  await assert.rejects(ensure, /conflicting subject assignment/);
});

test("the plan covers every application and contract", () => {
  assert.deepEqual(APPS.map(app => app.name), [...CONTRACT_APPS, "junctura-hospital-b"]);
  assert.equal(new Set(APPS.flatMap(app => [app.clientId, app.webClientId])).size, 12);
  assert.equal(new Set(APPS.map(app => app.webPort)).size, 6);
  assert.deepEqual(providers().map(app => app.key), ["clinic", "hospital", "hospital-b"]);
  assert.deepEqual(internalOrigins(), ["https://clinic.provider.internal:8443", "https://hospital.provider.internal:8443", "https://hospital-b.provider.internal:8447"]);
  const grants = planGrants();
  assert.equal(grants.length, DEMO_CONTRACTS.reduce((sum, c) => sum + c.consumers.length, 0));
  assert.equal(grants.length, 14);
  const b = "junctura-hospital-b", a = "junctura-hospital", pharmacy = "junctura-pharmacy", clinic = "junctura-clinic";
  assert.deepEqual(grants.filter(g => g.consumer === b || g.provider === b).map(g => [g.slug, g.provider, g.consumer]), [
    ["allergy-list", clinic, b],
    ["prescription-dispensed", b, pharmacy],
    ["prescription-verify", b, pharmacy],
    ["referral-summary", clinic, b],
    ["transfer-summary", a, b],
    ["transfer-summary", b, a],
  ]);
  const isolatedB = scopedApp(APPS.find(app => app.name === b), namesFor({ tenant: "demo", isolated: true }));
  const env = parseEnv(renderAppEnv(isolatedB, { baseUrl: "http://localhost", tenant: "demo", appId: "b", clientSecret: "fixture" }));
  assert.equal(isolatedB.origin, "https://hospital-b-demo.provider.internal:8447");
  assert.equal(env.PROVIDER_PORT, "8447");
  assert.equal(env.API_PORT, "5196");
  assert.equal(env.JUNCTURA_UNIT, "benh-vien-b");
  assert.ok(grants.some(g => g.slug === "allergy-list" && g.consumer === "junctura-pharmacy"));
  assert.ok(!grants.some(g => g.consumer === "junctura-insurance" && g.slug !== "claim-verify"), "insurance only verifies claims");
  for (const app of APPS) assert.equal(new URL(app.origin).origin, app.origin);
});

test("Keycloak representations carry the seeded subject and no stray data", () => {
  const account = loadData("accounts.json").users.find(user => user.username === "bacsi.benhvien");
  const user = userRepresentation(account, "tenant-a", "s3cret-demo");
  assert.equal(user.id, account.subject);
  assert.deepEqual([user.lastName, user.firstName], ["BS. Phạm Minh", "Quang"]);
  assert.deepEqual(user.attributes, { tenant_id: ["tenant-a"] });
  assert.deepEqual(user.credentials, [{ type: "password", value: "s3cret-demo", temporary: false }]);
  assert.deepEqual(splitName("An"), { firstName: "An", lastName: "An" });
  const client = webClient(APPS[2], [{ name: "tenant" }]);
  assert.equal(client.publicClient, true);
  assert.equal(client.directAccessGrantsEnabled, false);
  assert.equal(client.attributes["pkce.code.challenge.method"], "S256");
  assert.deepEqual(client.redirectUris, ["http://localhost:5183/*", "http://127.0.0.1:5183/*"]);
});

test("application env files round-trip and reject injected lines", () => {
  const text = renderAppEnv(APPS[0], { baseUrl: "http://127.0.0.1:8080", tenant: "tenant-a", appId: "11111111-1111-4111-8111-111111111111", clientSecret: "abc=def" });
  const env = parseEnv(text);
  assert.equal(env.JUNCTURA_APP_CLIENT_ID, "health-clinic");
  assert.equal(env.JUNCTURA_APP_CLIENT_SECRET, "abc=def");
  assert.equal(env.JUNCTURA_ISSUER, "http://127.0.0.1:8080/identity/realms/junctura");
  assert.equal(env.PROVIDER_HOST, "clinic.provider.internal");
  assert.equal(env.JUNCTURA_UNIT, undefined);
  assert.throws(() => renderAppEnv(APPS[0], { baseUrl: "x", tenant: "t", appId: "a", clientSecret: "s\nEVIL=1" }), TypeError);
  assert.deepEqual(parseEnv("# c\nA=1\n B = \"two words\" \nbad line\n#X=9\r\nC='3'"), { A: "1", B: "two words", C: "3" });
  assert.deepEqual(parseArgs(["--tenant", "tenant-b"]), { tenant: "tenant-b", domain: null, isolated: false, help: false });
  assert.equal(parseArgs(["--domain", "junctura.studio"]).domain, "junctura.studio");
  for (const bad of ["", "localhost", "https://junctura.studio", "junctura.studio/", "Junctura.Studio", "-a.studio", "a..studio"]) {
    assert.throws(() => parseArgs(["--domain", bad]), /Invalid --domain/, bad);
  }
  assert.throws(() => parseArgs(["--domain"]), /Invalid --domain/);
  assert.throws(() => parseArgs(["--tenant", "Bad Tenant"]), /Invalid/);
  assert.throws(() => parseArgs(["--nope"]), /Unknown/);
});

test("the demo password comes from the environment or is generated once", () => {
  const file = join(temp(), "accounts.env");
  assert.equal(demoPassword({ DEMO_PASSWORD: "from-env" }, file), "from-env");
  const first = demoPassword({}, file);
  assert.ok(first.length >= 16);
  assert.equal(demoPassword({}, file), first, "reused on the next run");
  assert.equal(parseEnv(readFileSync(file, "utf8")).DEMO_PASSWORD, first);
});

test("the Junctura DX-OS checkout is required and never guessed", () => {
  const root = temp();
  assert.throws(() => resolveDxos({}, join(root, "health")), /not found/);
  mkdirSync(join(root, "junctura-dxos", "scripts", "lib"), { recursive: true });
  writeFileSync(join(root, "junctura-dxos", "scripts", "lib", "demo-stack.mjs"), "");
  assert.throws(() => resolveDxos({}, join(root, "health")), /no \.env/);
  writeFileSync(join(root, "junctura-dxos", ".env"), "");
  assert.equal(resolveDxos({}, join(root, "health")).directory, join(root, "junctura-dxos"));
  assert.equal(resolveDxos({ JUNCTURA_DXOS_DIR: join(root, "junctura-dxos") }, "/elsewhere").directory, join(root, "junctura-dxos"));
});

test("the portal is a public PKCE client on its own port, not a Junctura application", () => {
  assert.deepEqual(PORTAL, { name: "junctura-health-portal", key: "health", displayName: "Cổng Junctura Health", webClientId: "health-portal-web", webPort: 5180 });
  assert.deepEqual(portalOrigins(), ["http://localhost:5180", "http://127.0.0.1:5180"]);
  assert.deepEqual(portalOrigins("junctura.studio"), ["http://localhost:5180", "http://127.0.0.1:5180", "https://health.junctura.studio"]);
  assert.ok(!APPS.some(app => app.key === PORTAL.key), "the portal subdomain is not one of the applications");
  assert.ok(!APPS.some(app => app.webClientId === PORTAL.webClientId), "the portal client is not one of the five applications");
  const mappers = [{ name: "tenant" }];
  const client = portalClient(mappers, ["http://localhost:5180/", "https://portal.example.org"]);
  assert.equal(client.clientId, "health-portal-web");
  assert.equal(client.name, "Cổng Junctura Health (web)");
  assert.equal(client.publicClient, true);
  assert.equal(client.directAccessGrantsEnabled, false);
  assert.equal(client.attributes["pkce.code.challenge.method"], "S256");
  assert.deepEqual(client.redirectUris, ["http://localhost:5180/*", "https://portal.example.org/*"]);
  assert.deepEqual(client.webOrigins, ["http://localhost:5180", "https://portal.example.org"]);
  assert.deepEqual(client.attributes["post.logout.redirect.uris"], "http://localhost:5180/*##https://portal.example.org/*");
  assert.equal(client.protocolMappers, mappers);
});

test("every staff account gets a portal principal with audit.read; patients never do", () => {
  const accounts = loadData("accounts.json").users;
  const principals = staffPrincipals(accounts);
  assert.equal(principals.length, accounts.filter(account => account.role !== "patient").length);
  for (const principal of principals) {
    const account = accounts.find(item => item.subject === principal.subject);
    assert.ok(account, "a principal carries the seeded subject of its account");
    assert.notEqual(account.role, "patient");
    assert.equal(principal.username, account.username);
    assert.equal(principal.managementClient, "health-portal-web");
    assert.deepEqual(principal.permissions, ["audit.read"]);
  }
  assert.ok(principals.every(principal => !principal.username.startsWith("benhnhan.")), "no patient principal");
  assert.deepEqual(principals.map(principal => principal.username),
    ["ysi.tramyte", "bacsi.benhvien", "duocsi.nhathuoc", "giamdinh.baohiem", "quantri.soyte", "bacsi.benhvienb"]);
});

test("web clients gain the subdomain origin of --domain", () => {
  const clinic = APPS.find(app => app.key === "clinic");
  assert.equal(publicOrigin("clinic", "junctura.studio"), "https://clinic.junctura.studio");
  assert.deepEqual(appWebOrigins(clinic), ["http://localhost:5181", "http://127.0.0.1:5181"]);
  assert.deepEqual(appWebOrigins(clinic, "junctura.studio"), ["http://localhost:5181", "http://127.0.0.1:5181", "https://clinic.junctura.studio"]);
  const client = webClient(clinic, [], appWebOrigins(clinic, "junctura.studio"));
  assert.deepEqual(client.redirectUris, ["http://localhost:5181/*", "http://127.0.0.1:5181/*", "https://clinic.junctura.studio/*"]);
  assert.equal(client.attributes["post.logout.redirect.uris"], "http://localhost:5181/*##http://127.0.0.1:5181/*##https://clinic.junctura.studio/*");
  assert.deepEqual(webClient(clinic, []).webOrigins, ["http://localhost:5181", "http://127.0.0.1:5181"], "local only without a domain");
  assert.equal(client.baseUrl, "https://clinic.junctura.studio/", "Keycloak links back to the public origin");
  assert.equal(webClient(clinic, []).baseUrl, "http://127.0.0.1:5181/");
});

test("merging a web client only adds what is missing and keeps everything else", () => {
  const clinic = APPS.find(app => app.key === "clinic");
  const existing = {
    id: "c1", clientId: "health-clinic-web", publicClient: true, redirectUris: ["http://localhost:5181/*", "https://old.example.org/*"],
    webOrigins: ["http://localhost:5181", "https://old.example.org"], protocolMappers: [{ name: "kept" }],
    attributes: { "pkce.code.challenge.method": "S256", "post.logout.redirect.uris": "http://localhost:5181/*##https://old.example.org/*", other: "x" },
  };
  const desired = webClient(clinic, [{ name: "ignored" }], appWebOrigins(clinic, "junctura.studio"));
  const merged = mergeWebClient(existing, desired);
  assert.deepEqual(merged.redirectUris, ["http://localhost:5181/*", "https://old.example.org/*", "http://127.0.0.1:5181/*", "https://clinic.junctura.studio/*"]);
  assert.deepEqual(merged.webOrigins, ["http://localhost:5181", "https://old.example.org", "http://127.0.0.1:5181", "https://clinic.junctura.studio"]);
  assert.equal(merged.attributes["post.logout.redirect.uris"],
    "http://localhost:5181/*##https://old.example.org/*##http://127.0.0.1:5181/*##https://clinic.junctura.studio/*");
  assert.equal(merged.attributes.other, "x");
  assert.equal(merged.baseUrl, "https://clinic.junctura.studio/", "a missing base URL is added");
  assert.equal(mergeWebClient({ ...merged, baseUrl: "https://kept.example.org/" }, desired), null, "an existing base URL is kept");
  assert.equal(merged.id, "c1");
  assert.deepEqual(merged.protocolMappers, [{ name: "kept" }], "mappers of an existing client are left alone");
  assert.equal(mergeWebClient(merged, desired), null, "nothing missing the second time");
  assert.equal(existing.redirectUris.length, 2, "the input is not mutated");
});

test("an existing web client is updated in place with PUT, never recreated", async () => {
  const calls = [];
  let stored = { id: "c9", clientId: "health-clinic-web", redirectUris: ["http://localhost:5181/*"], webOrigins: ["http://localhost:5181"], attributes: {} };
  const stack = {
    admin: async (path, body, method = body === undefined ? "GET" : "POST") => {
      calls.push(`${method} ${path}`);
      if (path === "clients?clientId=health-clinic-web") return reply(200, [stored]);
      if (path === "clients/c9" && method === "PUT") { stored = body; return reply(204); }
      if (path === "clients/c9/protocol-mappers/models" && method === "POST") {
        stored = { ...stored, protocolMappers: [...(stored.protocolMappers ?? []), body] };
        return reply(201);
      }
      throw new Error(`unexpected ${method} ${path}`);
    },
    must: async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; },
  };
  const clinic = APPS.find(app => app.key === "clinic");
  assert.equal(await ensureWebClient(stack, webClient(clinic, [], appWebOrigins(clinic, "junctura.studio"))), "updated");
  assert.ok(stored.redirectUris.includes("https://clinic.junctura.studio/*"));
  assert.equal(await ensureWebClient(stack, webClient(clinic, [], appWebOrigins(clinic, "junctura.studio"))), "unchanged");
  assert.deepEqual(calls, ["GET clients?clientId=health-clinic-web", "PUT clients/c9", "POST clients/c9/protocol-mappers/models",
    "GET clients?clientId=health-clinic-web"]);
  assert.equal(stored.protocolMappers.filter(mapper => mapper.name === "audience-health-clinic").length, 1);
});

function fakeIdentity({ honorIds = true, existing = {} } = {}) {
  const users = new Map(Object.entries(existing)), calls = [];
  const admin = async (path, body, method = body === undefined ? "GET" : "POST") => {
    calls.push(`${method} ${path.split("?")[0]}`);
    if (path.startsWith("users?username=")) {
      const name = decodeURIComponent(path.match(/username=([^&]+)/)[1]);
      return reply(200, users.has(name) ? [{ id: users.get(name) }] : []);
    }
    if (path === "partialImport") {
      if (!honorIds) return reply(400, { error: "unsupported" });
      for (const user of body.users) users.set(user.username, user.id);
      return reply(200, { added: body.users.length });
    }
    if (path === "users") {
      assert.ok(!("id" in body), "plain creation never sends an id");
      users.set(body.username, `kc-${body.username}`);
      return reply(201, undefined, { location: `http://kc/users/kc-${body.username}` });
    }
    if (method === "GET" && /^users\/[^/]+$/.test(path)) return reply(200, { id: path.slice(6), attributes: { tenant_id: ["tenant-a"] } });
    return reply(204);
  };
  const must = async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; };
  return { users, calls, stack: { admin, must, tenant: "tenant-a", group: { id: "g1" }, roles: [{ name: "core-reader" }], idFrom: r => r.headers.get("location").split("/").at(-1) } };
}

test("accounts keep their seeded subject, fall back cleanly and are reused", async () => {
  const accounts = loadData("accounts.json").users.slice(0, 3);
  const kept = fakeIdentity();
  let result = await ensureAccounts(kept.stack, accounts, "pw");
  assert.equal(result.created, 3);
  for (const account of accounts) assert.equal(result.subjects[account.subject], account.subject);
  assert.equal(kept.calls.filter(call => call === "PUT users/" + accounts[0].subject + "/groups/g1").length, 1);

  result = await ensureAccounts(kept.stack, accounts, "pw2");
  assert.equal(result.created, 0, "second run creates nothing");
  assert.ok(kept.calls.includes(`PUT users/${accounts[0].subject}/reset-password`), "existing accounts get the current demo password");

  const fallback = fakeIdentity({ honorIds: false });
  result = await ensureAccounts(fallback.stack, accounts, "pw");
  assert.equal(result.subjects[accounts[0].subject], `kc-${accounts[0].username}`);
  const clinic = withSubjects(loadData("clinic.json"), { [loadData("clinic.json").patients[0].subject]: "real-subject" });
  assert.equal(clinic.patients[0].subject, "real-subject");
  assert.equal(clinic.referrals.find(r => r.referralId === "CT-2026-000123").subject, "real-subject");
  assert.equal(clinic.patients[1].subject, loadData("clinic.json").patients[1].subject, "unmapped subjects stay");
});

test("an enrolled application is reused and its env file rewritten", async () => {
  const out = temp(), created = [];
  const stack = {
    base: "http://127.0.0.1:8080", tenant: "tenant-a", issuer: "http://127.0.0.1:8080/identity/realms/junctura",
    sql: async () => "22222222-2222-4222-8222-222222222222|active|svc-subject",
    admin: async (path, body) => {
      if (path === "clients?clientId=health-clinic") return reply(200, [{ id: "c1" }]);
      if (path === "clients/c1/client-secret") return reply(200, { value: "sek" });
      if (path === "clients?clientId=health-clinic-web") return reply(200, []);
      if (path === "clients") { created.push(body.clientId); return reply(201); }
      throw new Error(`unexpected ${path}`);
    },
    must: async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; },
    mappersFor: async () => [],
  };
  const lib = { q: value => `'${value}'`, enrollApplication: async () => { throw new Error("must not enroll again"); } };
  assert.deepEqual(await ensureApplication(stack, lib, APPS[0], {}, {}, out), { appId: "22222222-2222-4222-8222-222222222222", subject: "svc-subject" });
  assert.deepEqual(created, ["health-clinic-web"]);
  assert.equal(parseEnv(readFileSync(join(out, "junctura-clinic.env"), "utf8")).JUNCTURA_APP_CLIENT_SECRET, "sek");
  stack.sql = async () => "22222222-2222-4222-8222-222222222222|suspended|svc-subject";
  await assert.rejects(ensureApplication(stack, lib, APPS[0], {}, {}, out), /suspended/);
});

test("Hospital setup creates and reuses the optional unit scope on the scoped backend client", async () => {
  const out = temp(), base = "https://gateway.example.test", tenant = "demo";
  const hospital = scopedApp(APPS.find(app => app.name === HOSPITAL_DEPLOYMENT.app), namesFor({ tenant, isolated: true }));
  const accountPath = "clients/hospital-backend/service-account-user";
  const defaultPath = "clients/hospital-backend/default-client-scopes";
  const optionalPath = "clients/hospital-backend/optional-client-scopes";
  const mapperPath = "client-scopes/unit-scope/protocol-mappers/models";
  const profile = { attributes: [{ name: "tenant_id" }] };
  const account = { id: "svc-hospital", username: "service-account-health-hospital-demo", attributes: { tenant_id: [tenant] } };
  const state = new Map([
    ["clients?clientId=health-hospital-web", [{ ...webClient(hospital, []), id: "hospital-web" }]],
    ["clients/hospital-backend/client-secret", { value: "demo-value" }],
    ["client-scopes", []], [mapperPath, []], ["users/profile", profile], [accountPath, account],
    [defaultPath, [{ id: "base-scope" }]], [optionalPath, []],
  ]);
  const writes = [];
  let enrolled = false;
  const stack = {
    base, tenant, issuer: `${base}/identity/realms/junctura`, mappersFor: async () => [],
    sql: async () => enrolled ? "hospital-app|active|svc-hospital" : "",
    admin: async (path, body, method = body === undefined ? "GET" : "POST") => {
      if (method === "GET" && state.has(path)) return reply(200, state.get(path));
      writes.push([method, path]);
      if (method === "POST" && path === "client-scopes") {
        state.get(path).push({ ...body, id: "unit-scope" });
        return reply(201);
      }
      if (method === "POST" && path === mapperPath) {
        state.get(path).push({ ...body, id: "unit-mapper" });
        return reply(201);
      }
      if (method === "PUT" && path === `${mapperPath}/unit-mapper`) state.set(mapperPath, [body]);
      else if (method === "PUT" && path === "users/profile") { state.set(path, body); return reply(200, body); }
      else if (method === "PUT" && path === "users/svc-hospital") state.set(accountPath, body);
      else if (method === "PUT" && path === `${optionalPath}/unit-scope`) state.set(optionalPath, state.get("client-scopes"));
      else if (method === "DELETE" && path === `${defaultPath}/unit-scope`) state.set(defaultPath, state.get(defaultPath).filter(scope => scope.id !== "unit-scope"));
      else assert.fail(`Unexpected Keycloak request ${method} ${path}`);
      return reply(204);
    },
    must: async (response, statuses, label) => { assert.ok(statuses.includes(response.status), label); return response; },
  };
  const lib = { q: value => `'${value}'`, enrollApplication: async (_, { clientId }) => {
    assert.equal(clientId, "health-hospital-demo");
    enrolled = true;
    state.set(`clients?clientId=${clientId}`, [{ clientId, id: "hospital-backend" }]);
    return { app: { appId: "hospital-app" }, subject: "svc-hospital", clientSecret: "demo-value" };
  } };
  const setup = () => ensureApplication(stack, lib, hospital, {}, {}, out);
  await setup();

  const [scope] = state.get("client-scopes");
  assert.deepEqual(scope, { id: "unit-scope", name: "hospital-data-unit", protocol: "openid-connect", attributes: { "include.in.token.scope": "true" } });
  const expectedMapper = state.get(mapperPath)[0];
  assert.equal(expectedMapper.protocol, "openid-connect");
  assert.equal(expectedMapper.protocolMapper, "oidc-usermodel-attribute-mapper");
  assert.deepEqual(expectedMapper.config, { "user.attribute": "hospital_data_unit", "claim.name": "junctura_unit",
    "jsonType.label": "String", "access.token.claim": "true", "introspection.token.claim": "true", multivalued: "false", "aggregate.attrs": "false" });
  assert.deepEqual(state.get("users/profile").attributes, [...profile.attributes,
    { name: "hospital_data_unit", permissions: { view: ["admin"], edit: ["admin"] } }]);
  const expectedAttributes = { tenant_id: [tenant], hospital_data_unit: [HOSPITAL_DEPLOYMENT.unit] };
  assert.deepEqual(state.get(accountPath), { ...account, attributes: expectedAttributes });
  assert.deepEqual(state.get(optionalPath), [scope]);
  assert.deepEqual(state.get(defaultPath), [{ id: "base-scope" }]);
  const env = parseEnv(readFileSync(join(out, "junctura-hospital.env"), "utf8"));
  assert.equal(env.JUNCTURA_UNIT, HOSPITAL_DEPLOYMENT.unit);
  assert.equal(env.JUNCTURA_APP_CLIENT_ID, "health-hospital-demo");

  writes.length = 0;
  await setup();
  assert.deepEqual(writes, [], "a second setup leaves Keycloak unchanged");

  state.set(defaultPath, [...state.get(defaultPath), scope]);
  state.set(optionalPath, []);
  state.set(mapperPath, [{ ...expectedMapper, config: { ...expectedMapper.config, "introspection.token.claim": "false" } }]);
  const oldAttribute = { name: "hospital_data_unit", displayName: "Hospital unit", permissions: { view: ["admin"], edit: ["user"] } };
  state.set("users/profile", { attributes: [...profile.attributes, oldAttribute] });
  state.set(accountPath, { ...account, attributes: { ...account.attributes, junctura_unit: [HOSPITAL_DEPLOYMENT.unit], hospital_data_unit: ["old-unit"] } });
  await setup();
  assert.deepEqual(state.get(defaultPath), [{ id: "base-scope" }]);
  assert.deepEqual(state.get(optionalPath), [scope]);
  assert.deepEqual(state.get(mapperPath), [expectedMapper]);
  assert.deepEqual(state.get(accountPath).attributes, expectedAttributes);
  assert.deepEqual(state.get("users/profile").attributes, [...profile.attributes,
    { ...oldAttribute, permissions: { view: ["admin"], edit: ["admin"] } }]);
});

test("demo setup writes matching Workspace sign-in settings for the API and browser", async () => {
  const out = temp();
  const base = "http://127.0.0.1:8180";
  const issuer = `${base}/identity/realms/junctura`;
  const appId = "22222222-2222-4222-8222-222222222222";
  const clients = [];
  const stack = {
    base, issuer, tenant: "production",
    sql: async () => "",
    admin: async (path, body) => {
      if (path.startsWith("clients?clientId=")) return reply(200, []);
      assert.equal(path, "clients");
      clients.push(body.clientId);
      return reply(201);
    },
    must: async (response, expected) => { assert.ok(expected.includes(response.status)); return response; },
    mappersFor: async () => [],
  };
  const lib = { q: value => `'${value}'`, enrollApplication: async () => ({ app: { appId }, subject: "svc", clientSecret: "demo-value" }) };
  await ensureApplication(stack, lib, PORTAL_APP, {}, {}, out);

  assert.deepEqual(clients, ["health-portal-web"]);
  const env = parseEnv(readFileSync(join(out, `${PORTAL_APP.name}.env`), "utf8"));
  assert.equal(env.OIDC_WEB_CLIENT_ID, clients[0]);
  assert.equal(env.JUNCTURA_WEB_CLIENT_ID, clients[0]);
  assert.deepEqual(JSON.parse(readFileSync(join(out, "workspace.config.json"), "utf8")), {
    juncturaUrl: "", issuer: env.JUNCTURA_ISSUER, clientId: env.OIDC_WEB_CLIENT_ID,
  });
});

test("capabilities are published once through validate, approve and publish", async () => {
  const provider = "11111111-1111-4111-8111-111111111111", contract = getContract("allergy-list"), seen = [];
  const versionPath = `/${contract.version}`;
  let state = "missing";
  const api = async (path, token, body, headers = {}) => {
    const action = path.split("/versions")[1] ?? path;
    seen.push(`${token}:${body === undefined ? "GET" : "POST"} ${action}`);
    if (path === "/v1/approvals") { assert.equal(body.resourceId, `urn:junctura:capability:${provider}:allergy-list@${contract.version}`); return reply(201, { approvalId: "ap1" }); }
    if (action === versionPath && body === undefined) return state === "missing" ? reply(404, {}) : reply(200, { state, capabilityId: "cap", digest: "d", revision: 1 }, { etag: '"1"' });
    if (action === "") { assert.equal(body.providerAppId, provider); state = "draft"; return reply(201, { state, digest: "d", revision: 1 }, { etag: '"1"' }); }
    if (action === `${versionPath}/validate`) { assert.equal(headers["If-Match"], '"1"'); return reply(200, { digest: "d2", revision: 2 }, { etag: '"2"' }); }
    if (action === `${versionPath}/publish`) { assert.equal(headers["If-Match"], '"2"'); assert.equal(body.approvalId, "ap1"); state = "published"; return reply(200, { state }); }
    throw new Error(`unexpected ${path}`);
  };
  const must = async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; };
  const owner = { id: "owner-id", token: "owner" }, approver = { token: "approver" };
  assert.equal((await ensureCapability({ api, must }, contract, provider, owner, approver)).state, "published");
  assert.deepEqual(seen, [`owner:GET ${versionPath}`, "owner:POST ", `owner:POST ${versionPath}/validate`, "approver:POST /v1/approvals", `owner:POST ${versionPath}/publish`]);
  seen.length = 0;
  await ensureCapability({ api, must }, contract, provider, owner, approver);
  assert.deepEqual(seen, [`owner:GET ${versionPath}`], "second run only reads");
  state = "deprecated";
  await assert.rejects(ensureCapability({ api, must }, contract, provider, owner, approver), /deprecated/);
});

test("Hospital B grants target its own capability and are activated only once", async () => {
  const enrolled = { "junctura-hospital-b": { appId: "p", subject: "ps" }, "junctura-pharmacy": { appId: "c", subject: "cs" } };
  const grant = planGrants().find(g => g.slug === "prescription-verify" && g.provider === "junctura-hospital-b");
  const seen = [];
  const published = {
    [capabilityKey({ ...grant, provider: "junctura-hospital" })]: { capabilityId: "cap-a", version: grant.version },
    [capabilityKey(grant)]: { capabilityId: "cap-b", version: grant.version, digest: "d", manifest: { requiredPermissions: ["perm-b"] } },
  };
  const api = async (path, token, body, headers = {}) => {
    seen.push(`${token} ${path}`);
    if (path === "/v1/trust/grants") {
      assert.equal(body.providerAppId, "p");
      assert.deepEqual(body.capabilities, [{ capabilityId: "cap-b", version: grant.version, manifestDigest: "d" }]);
      assert.deepEqual(body.permissions, ["perm-b"]);
      assert.deepEqual(body.subjectIds, ["cs"]); assert.deepEqual(body.operations, ["discover", "invoke"]); assert.equal(body.delegationAllowed, false);
      const days = (Date.parse(body.expiresAt) - Date.now()) / 86_400_000;
      assert.ok(days > 89 && days <= 90);
      return reply(201, { grantId: "g1", digest: "gd", revision: 1 }, { etag: '"g"' });
    }
    if (path === "/v1/approvals") return reply(201, { approvalId: "ap" });
    if (path === "/v1/trust/grants/g1/activate") { assert.equal(headers["If-Match"], '"g"'); return reply(200, {}); }
    throw new Error(`unexpected ${path}`);
  };
  const must = async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; };
  await ensureGrant({ api, must }, grant, enrolled, published, [], { id: "o", token: "owner" }, { token: "approver" });
  assert.deepEqual(seen, ["owner /v1/trust/grants", "approver /v1/approvals", "approver /v1/trust/grants/g1/activate"]);
  seen.length = 0;
  const edge = { providerAppId: "p", consumerAppId: "c", capabilityId: "cap-b", version: grant.version, state: "active" };
  await ensureGrant({ api, must }, grant, enrolled, published, [edge], { id: "o", token: "owner" }, { token: "approver" });
  assert.deepEqual(seen, []);
  assert.equal(existingGrant([{ ...edge, state: "revoked" }], edge), undefined, "a revoked grant is proposed again");
});

test("a new contract version retires the older version and its grants, never the current ones", async () => {
  assert.ok(compareVersions("1.1.0", "1.1.1") < 0 && compareVersions("1.10.0", "1.9.9") > 0 && compareVersions("2.0.0", "2.0.0") === 0);
  const edge = (grantId, version, state = "active") => ({ grantId, capabilityId: "urn:junctura:capability:x:cap", version, state });
  const published = { cap: { capabilityId: "urn:junctura:capability:x:cap", version: "1.1.1" } };
  const edges = [edge("old", "1.1.0"), edge("older-pending", "1.0.0", "pending"), edge("now", "1.1.1"), edge("gone", "1.0.0", "revoked"),
    { ...edge("other", "1.0.0"), capabilityId: "urn:junctura:capability:x:other" }];
  assert.deepEqual(supersededGrants(edges, published).map(item => item.grantId), ["old", "older-pending"]);
  const calls = [];
  const api = async (path, token, body, headers = {}) => {
    calls.push(`${body === undefined ? "GET" : "POST"} ${path}`);
    if (path.startsWith("/v1/trust/grants/")) return body === undefined ? reply(200, {}, { etag: '"g"' }) : (assert.equal(headers["If-Match"], '"g"'), reply(200, {}));
    if (path.startsWith("/v1/capabilities?")) return reply(200, { items: [
      { capabilityId: "urn:junctura:capability:x:cap", version: "1.1.0", state: "published" },
      { capabilityId: "urn:junctura:capability:x:cap", version: "1.1.1", state: "published" },
      { capabilityId: "urn:junctura:capability:x:cap", version: "1.0.0", state: "deprecated" },
      { capabilityId: "urn:junctura:capability:x:other", version: "1.0.0", state: "published" }] });
    if (path.endsWith("/versions/1.1.0")) return reply(200, {}, { etag: '"v"' });
    if (path.endsWith("/versions/1.1.0/deprecate")) { assert.equal(headers["If-Match"], '"v"'); return reply(200, {}); }
    throw new Error(`unexpected ${path}`);
  };
  const must = async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; };
  await retireSuperseded({ api, must }, published, edges, { token: "owner" });
  assert.deepEqual(calls.filter(call => call.startsWith("POST")), [
    "POST /v1/trust/grants/old/revoke", "POST /v1/trust/grants/older-pending/revoke",
    "POST /v1/capabilities/urn%3Ajunctura%3Acapability%3Ax%3Acap/versions/1.1.0/deprecate"]);
});

test("each app web client puts its backend client in the access token audience", () => {
  for (const app of APPS) {
    const mapper = webClient(app, [{ name: "tenant" }]).protocolMappers.find(item => item.protocolMapper === "oidc-audience-mapper");
    assert.equal(mapper.config["included.client.audience"], app.clientId);
    assert.equal(mapper.config["access.token.claim"], "true");
    assert.equal(mapper.config["introspection.token.claim"], "true");
  }
  assert.ok(!portalClient([]).protocolMappers.some(item => item.protocolMapper === "oidc-audience-mapper"), "the portal keeps its own client");
});
