// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { appStaff, HOSPITAL_DEPLOYMENT, HOSPITAL_DEPLOYMENTS, mergeDeploymentUnits } from "../demo/plan.mjs";
import { ensureAssignments, ensureDemoConsents, ensureDeployment, ensureHospitalAccess } from "../demo/setup.mjs";
import { loadData } from "../seed/generate.mjs";

const reply = (status, body, headers = {}) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
const must = async (response, expected, what) => { assert.ok(expected.includes(response.status), what); return response; };

const APP = "11111111-1111-4111-8111-111111111111";

function fakeDeployment(initial, { patchStatus = 200, etag = `"application-${APP}-1"`, concurrentUnit } = {}) {
  const calls = [];
  let stored = { ...initial };
  const api = async (path, token, body, headers = {}, method = body === undefined ? "GET" : "POST") => {
    calls.push({ path, method, headers });
    assert.equal(path, `/v1/applications/${APP}`);
    assert.equal(token, "owner");
    if (method === "GET") return reply(200, stored, etag ? { etag } : {});
    assert.equal(method, "PATCH");
    assert.equal(headers["If-Match"], etag);
    if (concurrentUnit && calls.length === 2) {
      stored.deploymentUnits = [...stored.deploymentUnits, concurrentUnit];
      etag = `"application-${APP}-2"`;
      return reply(412, { error: "revision_mismatch" });
    }
    if (patchStatus !== 200) return reply(patchStatus, { error: patchStatus === 404 ? "not_found" : "forbidden" });
    stored = { ...stored, ...body };
    return reply(200, stored, { etag: `"application-${APP}-2"` });
  };
  return { calls, get stored() { return stored; }, stack: { api, must } };
}

test("deployment changes when the app is missing the unit and keeps the existing ones", async () => {
  const fake = fakeDeployment({ ownerUnit: "so-y-te-x", deploymentUnits: ["tram-y-te-y"] });
  const app = await ensureDeployment(fake.stack, APP, { token: "owner" }, { ownerUnit: "so-y-te-x", units: ["benh-vien-a"] });
  assert.deepEqual(app.deploymentUnits, ["benh-vien-a", "tram-y-te-y"]);
  assert.deepEqual(fake.calls.map(call => call.method), ["GET", "PATCH"]);
  assert.equal(fake.calls[1].headers["If-Match"], `"application-${APP}-1"`);
  assert.equal(fake.stored.ownerUnit, "so-y-te-x");
});

test("deployment is left alone when the unit and owning unit are already set", async () => {
  const fake = fakeDeployment({ ownerUnit: "so-y-te-x", deploymentUnits: ["benh-vien-a"] });
  await ensureDeployment(fake.stack, APP, { token: "owner" }, { ownerUnit: "so-y-te-x", units: ["benh-vien-a"] });
  assert.deepEqual(fake.calls.map(call => call.method), ["GET"], "no PATCH when nothing is missing");
});

test("deployment still patches when only the owning unit differs", async () => {
  const fake = fakeDeployment({ ownerUnit: null, deploymentUnits: ["benh-vien-a"] });
  await ensureDeployment(fake.stack, APP, { token: "owner" }, { ownerUnit: "so-y-te-x", units: ["benh-vien-a"] });
  assert.equal(fake.calls.filter(call => call.method === "PATCH").length, 1);
  assert.equal(fake.stored.ownerUnit, "so-y-te-x");
});

test("deployment rereads the ETag and keeps a concurrently added unit", async () => {
  const fake = fakeDeployment({ ownerUnit: null, deploymentUnits: [] }, { concurrentUnit: "tram-y-te-y" });
  const app = await ensureDeployment(fake.stack, APP, { token: "owner" }, { ownerUnit: "so-y-te-x", units: ["benh-vien-a"] });
  assert.deepEqual(fake.calls.map(call => call.method), ["GET", "PATCH", "GET", "PATCH"]);
  assert.deepEqual(app.deploymentUnits, ["benh-vien-a", "tram-y-te-y"]);
});

test("deployment refuses to write without an ETag and propagates denied writes", async () => {
  const config = { ownerUnit: "so-y-te-x", units: ["benh-vien-a"] };
  const missing = fakeDeployment({ ownerUnit: null, deploymentUnits: [] }, { etag: null });
  await assert.rejects(ensureDeployment(missing.stack, APP, { token: "owner" }, config), /no ETag/);
  assert.deepEqual(missing.calls.map(call => call.method), ["GET"]);
  const denied = fakeDeployment({ ownerUnit: null, deploymentUnits: [] }, { patchStatus: 403 });
  await assert.rejects(ensureDeployment(denied.stack, APP, { token: "owner" }, config), /Deploy application/);
});

test("a missing directory unit warns and skips the whole Hospital access step", async () => {
  const fake = fakeDeployment({ ownerUnit: null, deploymentUnits: [] }, { patchStatus: 404 });
  const warnings = [];
  const original = console.warn;
  console.warn = message => warnings.push(message);
  try {
    await ensureHospitalAccess(fake.stack, { "junctura-hospital": { appId: APP } }, { token: "owner" }, [], {});
  } finally {
    console.warn = original;
  }
  assert.deepEqual(fake.calls.map(call => call.method), ["GET", "PATCH", "GET"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /so-y-te-x.*benh-vien-a/);
});

function fakeAssignments(existing, responses = [], lists = []) {
  const calls = [];
  const api = async (path, token, body, _headers, method = body === undefined ? "GET" : "POST") => {
    assert.equal(path, `/v1/applications/${APP}/assignments`);
    assert.equal(token, "owner");
    calls.push(body ?? "GET");
    if (method === "GET") return reply(200, { items: lists.shift() ?? existing });
    assert.equal(method, "POST");
    return responses.shift() ?? reply(200, { ...body, assignmentId: "new", enabled: true, synchronized: true });
  };
  return { calls, stack: { api, must } };
}

const desired = { unit: "benh-vien-a", role: "editor" };

for (const config of HOSPITAL_DEPLOYMENTS) {
  test(`Hospital access assigns only staff of ${config.unit} using their actual Keycloak subject`, async () => {
    const deployment = fakeDeployment({ ownerUnit: "so-y-te-x", deploymentUnits: [config.unit] });
    const assignments = fakeAssignments([]);
    const stack = { must, api: (path, ...args) => (path.endsWith("/assignments") ? assignments : deployment).stack.api(path, ...args) };
    const enrolled = { [config.app]: { appId: APP } };
    const accounts = loadData("accounts.json").users;
    const [doctor] = appStaff(accounts, config.app);
    const ensure = subjects => ensureHospitalAccess(stack, enrolled, { token: "owner" }, accounts, subjects, undefined, config);
    await assert.rejects(ensure({}), /Missing Keycloak subject/);
    assert.deepEqual(deployment.calls, []);
    await ensure({ [doctor.subject]: "actual-keycloak-subject" });
    assert.deepEqual(deployment.calls.map(call => call.method), ["GET"]);
    assert.deepEqual(assignments.calls, ["GET", {
      unit: config.unit, role: "editor", targetType: "subject", target: "actual-keycloak-subject",
    }]);
  });
}

test("demo consent requires distinct facilities even when the hospitals use the same capability", async () => {
  const options = [];
  const add = (recipient, capabilities) => {
    for (const [slug, purpose] of Object.entries(capabilities)) {
      options.push({ id: `junctura-${recipient}:${slug}`, capabilityId: `provider:${slug}`, purposes: [{ value: purpose }] });
    }
  };
  const hospital = { "referral-summary": "referral_intake", "allergy-list": "treatment", "transfer-summary": "transfer_intake" };
  add("clinic", { "pre-visit-summary": "treatment" });
  add("hospital", hospital);
  add("pharmacy", { "prescription-verify": "dispensing", "allergy-list": "dispensing", "prescription-dispensed": "dispensing" });
  const consents = [{ capabilityId: "provider:referral-summary", optionId: "junctura-hospital:referral-summary",
    purposes: ["referral_intake"], state: "active" }];
  const posted = [];
  const ensure = () => ensureDemoConsents(async (path, body) => {
    if (path === "/api/options") return { options };
    if (!body) return { consents };
    posted.push(body.optionId);
    consents.push({ ...body, state: "active" });
    return reply(201);
  });
  await assert.rejects(ensure, /thiếu lựa chọn đồng thuận cho benh-vien-b/);
  assert.deepEqual(posted, []);
  add("hospital-b", hospital);
  assert.equal(await ensure(), options.length);
  assert.ok(posted.includes("junctura-hospital-b:referral-summary"));
  assert.ok(!posted.includes("junctura-hospital:referral-summary"));
  assert.equal(await ensure(), options.length);
  assert.equal(posted.length, options.length - 1);
});

test("assignments are posted only for members that lack one", async () => {
  const existing = [{ unit: "benh-vien-a", targetType: "subject", target: "has-one", role: "editor", enabled: true, synchronized: true }];
  const fake = fakeAssignments(existing);
  const result = await ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["has-one", "needs-one"] });
  assert.equal(result.created, 1);
  assert.deepEqual(fake.calls.filter(call => call !== "GET").map(call => call.target), ["needs-one"]);
  assert.deepEqual(fake.calls.filter(call => call !== "GET")[0],
    { unit: "benh-vien-a", targetType: "subject", target: "needs-one", role: "editor" });
});

test("a 409 resource_conflict is retried until the assignment lands", async () => {
  const fake = fakeAssignments([], [reply(409, { error: "resource_conflict" }), reply(409, { error: "resource_conflict" })]);
  const result = await ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["needs-one"], attempts: 5, delay: 1 });
  assert.equal(result.created, 1);
  assert.equal(fake.calls.filter(call => call !== "GET").length, 3);
});

test("a pending revocation is reread until it clears before granting again", async () => {
  const pending = { ...desired, targetType: "subject", target: "needs-one", enabled: false, synchronized: false };
  const fake = fakeAssignments([], [reply(409, { error: "resource_conflict" })], [[], [pending], []]);
  const result = await ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["needs-one"], attempts: 4, delay: 1 });
  assert.equal(result.created, 1);
  assert.deepEqual(fake.calls.map(call => call === "GET" ? call : "POST"), ["GET", "POST", "GET", "GET", "POST"]);
});

test("permission and state errors stop assignment without retrying", async () => {
  for (const [status, error] of [[403, "forbidden"], [409, "invalid_transition"]]) {
    const fake = fakeAssignments([], [reply(status, { error })]);
    await assert.rejects(ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["needs-one", "other"], delay: 1 }), /Assign editor/);
    assert.equal(fake.calls.length, 2);
  }
});

test("an enabled but unsynchronized assignment is repaired", async () => {
  const fake = fakeAssignments([{ ...desired, targetType: "subject", target: "needs-one", enabled: true, synchronized: false }]);
  const result = await ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["needs-one"] });
  assert.equal(result.created, 1);
  assert.equal(fake.calls.length, 2);
});

test("a persistent 409 gives up after the bounded retries", async () => {
  const fake = fakeAssignments([], Array.from({ length: 5 }, () => reply(409, { error: "resource_conflict" })));
  await assert.rejects(ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["needs-one"], attempts: 2, delay: 1 }), /resource_conflict/);
  assert.equal(fake.calls.filter(call => call !== "GET").length, 2);
});

test("a missing unit or member warns, skips the member and keeps the rest", async () => {
  const fake = fakeAssignments([], [reply(404, { error: "not_found" })]);
  const warnings = [];
  const original = console.warn;
  console.warn = message => warnings.push(message);
  let result;
  try {
    result = await ensureAssignments(fake.stack, APP, { token: "owner" }, { ...desired, members: ["absent", "present"] });
  } finally {
    console.warn = original;
  }
  assert.equal(result.created, 1);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /absent/);
});

test("the plan names the Hospital deployment and its seeded staff", () => {
  assert.equal(HOSPITAL_DEPLOYMENT.app, "junctura-hospital");
  assert.equal(HOSPITAL_DEPLOYMENT.ownerUnit, "so-y-te-x");
  assert.equal(HOSPITAL_DEPLOYMENT.unit, "benh-vien-a");
  assert.equal(HOSPITAL_DEPLOYMENT.role, "editor");
  assert.deepEqual(mergeDeploymentUnits(undefined, ["benh-vien-a"]), ["benh-vien-a"]);
  assert.deepEqual(mergeDeploymentUnits(["tram-y-te-y", "benh-vien-a"], ["benh-vien-a"]), ["benh-vien-a", "tram-y-te-y"]);
  const staff = appStaff(loadData("accounts.json").users, HOSPITAL_DEPLOYMENT.app);
  assert.deepEqual(staff.map(account => account.username), ["bacsi.benhvien"]);
});
