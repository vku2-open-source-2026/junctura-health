// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { APPS, HOSPITAL_DEPLOYMENT, renderAppEnv } from "../demo/plan.mjs";
import { HOSPITAL_DRUGS } from "../seed/catalog.mjs";
import { loadData, withSubjects } from "../seed/generate.mjs";
import {
  createClient, createSeedClients, fetchClientToken, parseArgs, readAppEnv, readAppEnvs, readSubjects, renderSummary, seedDemo,
} from "../demo/seed.mjs";
import {
  DEFAULT_TENANT, DEMO_PRESCRIPTION_CODE, EICAR_CODE, HOSPITAL_COST_COLLECTION, HOSPITAL_PRESCRIPTION_COLLECTION, SEED_APPS,
  claimCode, demoPrescriptionCode, dryRunPlan, eicarTestBytes, objectUuid,
  plannedDocuments, plannedHospitalCosts, plannedHospitalPrescriptions, plannedRecords, plannedWorkflowItems,
  stableUuid, workflowIdempotencyKey,
} from "../demo/seed-plan.mjs";

const datasets = { clinic: loadData("clinic.json"), hospital: loadData("hospital.json"), insurance: loadData("insurance.json") };
const temp = () => mkdtempSync(join(tmpdir(), "junctura-seed-"));
const secret = "s3cr3t-never-print";
const mockJwt = claims => `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;

test("the plan maps each collection to its owning application, keyed by a stable ma field", () => {
  const plan = plannedRecords(datasets, "production");
  assert.deepEqual(plan.map(entry => [entry.app, entry.collection]), [
    ["junctura-clinic", "benh-nhan"], ["junctura-clinic", "chuyen-tuyen"],
    ["junctura-hospital", "don-thuoc"],
    ["junctura-insurance", "yeu-cau-thanh-toan"],
  ]);
  assert.deepEqual(plan.map(entry => entry.records.length), [50, 12, 16, 12]);
  assert.ok(!plan.some(entry => entry.app === "junctura-pharmacy"), "pharmacy keeps its own data");
  for (const entry of plan) {
    for (const record of entry.records) {
      assert.equal(typeof record.data.ma, "string");
      assert.equal(record.data.ma, record.ma);
    }
  }
  const referral = plan[1].records[0].data;
  assert.equal(referral.taiLieu, objectUuid("production", "junctura-clinic", referral.ma), "referral records link their document");
  assert.equal(new Set(plan[0].records.map(record => record.ma)).size, 50, "ma codes are unique per collection");
  for (const entry of plan) {
    assert.equal(new Set(entry.records.map(record => record.ma)).size, entry.records.length, `${entry.collection}: unique ma`);
  }
});

test("documents have stable UUIDs derived from (tenant, app, code) and fixed bytes", () => {
  const documents = plannedDocuments(datasets, "production");
  assert.equal(new Set(documents.map(document => document.uuid)).size, documents.length);
  for (const document of documents) {
    assert.match(document.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.ok(document.bytes.length >= 1 && document.bytes.length <= 5 * 1024 * 1024);
  }
  assert.deepEqual(plannedDocuments(datasets, "production").map(document => [document.uuid, document.code]),
    documents.map(document => [document.uuid, document.code]), "same tenant, same UUIDs");
  assert.notEqual(plannedDocuments(datasets, "tenant-b").map(document => document.uuid),
    documents.map(document => document.uuid), "another tenant, other UUIDs");
  const eicar = documents.find(document => document.kind === "eicar");
  assert.equal(eicar.app, "junctura-clinic");
  assert.equal(eicar.code, EICAR_CODE);
  assert.deepEqual([...eicar.bytes], [...eicarTestBytes()]);
  assert.ok(!documents.some(document => document.app === "junctura-pharmacy"));
});

test("workflow items follow the old plan with the owning application per type", () => {
  const items = plannedWorkflowItems(datasets, "production");
  assert.deepEqual(items.map(item => [item.key, item.definitionKey, item.outcome, item.app]), [
    ["chuyen-tuyen-01", "junctura_chuyen_tuyen", "pending", "junctura-clinic"],
    ["chuyen-tuyen-02", "junctura_chuyen_tuyen", "approved", "junctura-clinic"],
    ["chuyen-tuyen-03", "junctura_chuyen_tuyen", "rejected", "junctura-clinic"],
    ["chuyen-tuyen-04", "junctura_chuyen_tuyen", "pending", "junctura-clinic"],
    ["don-thuoc-01", "junctura_xac_minh_don_thuoc", "pending", "junctura-hospital"],
    ["don-thuoc-02", "junctura_xac_minh_don_thuoc", "approved", "junctura-hospital"],
    ["don-thuoc-03", "junctura_xac_minh_don_thuoc", "approved", "junctura-hospital"],
    ["chi-phi-01", "junctura_xac_minh_chi_phi", "pending", "junctura-insurance"],
    ["chi-phi-02", "junctura_xac_minh_chi_phi", "approved", "junctura-insurance"],
  ]);
  for (const item of items) {
    const key = item.type === "claim" ? `${item.key}:${datasets.insurance.claimRequests[item.index].claimId}` : item.key;
    assert.equal(item.idempotencyKey, workflowIdempotencyKey("production", key), `${item.key}: stable key`);
    assert.match(item.idempotencyKey, /^[0-9a-f-]{36}$/);
    assert.equal(typeof item.input.ma_ho_so, "string");
    assert.ok(item.input.ma_ho_so);
    if (item.type === "claim") assert.equal(item.input.ma_ho_so, datasets.insurance.claimRequests[item.index].claimId);
  }
  assert.equal(new Set(plannedWorkflowItems(datasets, "production").map(item => item.idempotencyKey)).size, items.length);
  assert.equal(stableUuid("x", "a", "b"), stableUuid("x", "a", "b"));
  assert.notEqual(stableUuid("x", "a", "b"), stableUuid("y", "a", "b"));
});

// Hospital's conditions, copied from junctura-hospital/server/prescriptions.mjs
// `checked()` and `validatePrescription()` so the seeded records are proven
// against the same rules without importing that repository.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max
  && value.isWellFormed() && !/[\u0000-\u001f\u007f]/u.test(value);

test("Hospital claim codes encode the entire UUID as padded uppercase base36", () => {
  // 0x50f = 1295 = 35 × 36 + 35, and 0x510 = 1296 = 36².
  assert.equal(claimCode("00000000-0000-0000-0000-00000000050f"), "HS-00000000000000000000000ZZ");
  assert.equal(claimCode("00000000-0000-0000-0000-000000000510"), "HS-0000000000000000000000100");
});

test("every Insurance request has a Hospital cost that claim-verify can read", () => {
  const records = plannedHospitalCosts(datasets, "production");
  const byClaim = new Map(records.map(record => [record.claimId, record]));
  assert.equal(records.length, datasets.hospital.claims.length);
  assert.equal(byClaim.size, records.length);
  assert.equal(new Set(records.map(record => record.requestId)).size, records.length);
  let mismatches = 0;
  for (const request of datasets.insurance.claimRequests) {
    const record = byClaim.get(request.claimId);
    assert.ok(record, request.claimId);
    assert.equal(record.patientSubject, request.subject);
    assert.equal(record.kind, "hospital-cost/v1");
    assert.equal(record.insuranceStatus, "not-reported");
    assert.equal(record.confirmed, true);
    for (const value of [record.requestId, record.patientSubject, record.admissionId, record.noteId]) assert.match(value, UUID_RE);
    for (const value of [record.patientName, record.createdBy.subject, record.createdBy.displayName]) assert.ok(isText(value, 160));
    assert.equal(record.claimId, claimCode(record.requestId));
    assert.match(record.claimId, /^HS-[0-9A-Z]{25}$/);
    const decoded = [...record.claimId.slice(3)].reduce((number, digit) => number * 36n + BigInt(parseInt(digit, 36)), 0n);
    assert.equal(decoded, BigInt(`0x${record.requestId.replaceAll("-", "")}`));
    const source = datasets.hospital.claims.find(claim => claim.claimId === request.claimId);
    assert.deepEqual(record.items, [{ description: "Chi phí điều trị", quantity: 1, unitPriceVnd: source.amountVnd }]);
    assert.equal(record.amountVnd, source.amountVnd);
    if (record.amountVnd !== request.requestedAmountVnd) mismatches++;
  }
  assert.equal(mismatches, 4, "four requests intentionally overstate the Hospital cost");
});

function assertHospitalRecord(row) {
  const d = row.data;
  assert.match(row.id, UUID_RE, "row id is a UUID");
  assert.equal(d.kind, "hospital-prescription/v1");
  assert.match(d.patientSubject, UUID_RE);
  assert.match(d.requestId, UUID_RE);
  assert.match(d.prescriptionCode, /^DT-[0-9A-Z]{25}$/);
  // Decode independently of the seed encoder and compare the underlying UUID value.
  const value = [...d.prescriptionCode.slice(3)].reduce((number, digit) => number * 36n + BigInt(parseInt(digit, 36)), 0n);
  assert.equal(value, BigInt(`0x${d.requestId.replaceAll("-", "")}`));
  assert.ok(isText(d.patientName, 160));
  assert.ok(isText(d.createdBy?.subject, 160));
  assert.ok(isText(d.createdBy?.displayName, 160));
  assert.ok(Number.isFinite(Date.parse(d.issuedAt)));
  assert.ok(Number.isFinite(Date.parse(d.expiresAt)));
  assert.equal(d.dispensed, false);
  assert.match(d.admissionId, UUID_RE);
  assert.match(d.noteId, UUID_RE);
  assert.ok(Number.isInteger(d.validDays) && d.validDays >= 1 && d.validDays <= 30);
  assert.equal(d.reviewConfirmed, true);
  assert.ok(d.overrideReason === "" || isText(d.overrideReason, 500));
  assert.ok(Array.isArray(d.items) && d.items.length >= 1 && d.items.length <= 20);
  for (const item of d.items) {
    assert.deepEqual(Object.keys(item).sort(), ["instructions", "name", "quantity", "strength"]);
    assert.ok(isText(item.name, 160));
    assert.ok(isText(item.strength, 80));
    assert.ok(isText(item.instructions, 240));
    assert.ok(Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 1000);
    assert.ok(HOSPITAL_DRUGS.some(entry => entry.name === item.name && entry.strength === item.strength), `${item.name}: in catalog`);
  }
  assert.equal(new Set(d.items.map(item => `${item.name}|${item.strength}`)).size, d.items.length, "no duplicate medicine");
}

test("hospital prescriptions follow the schema prescription-verify reads", () => {
  const issuedAt = new Date();
  const records = plannedHospitalPrescriptions(datasets, "production", issuedAt);
  assert.equal(records.length, datasets.hospital.prescriptions.length);
  for (const [index, record] of records.entries()) {
    const source = datasets.hospital.prescriptions[index];
    const patient = datasets.clinic.patients.find(row => row.subject === source.subject);
    assert.equal(record.patientSubject, source.subject);
    assert.equal(record.patientName, patient.patientName);
    assert.deepEqual(record.items, source.items);
    assert.equal(record.issuedAt, issuedAt.toISOString());
    assert.ok(Date.parse(record.expiresAt) > Date.now(), "expires in the future");
    assert.equal(Date.parse(record.expiresAt), issuedAt.getTime() + record.validDays * 86400000);
    assertHospitalRecord({ id: randomUUID(), data: record });
  }
  const demoIndex = datasets.hospital.prescriptions.findIndex(row => row.prescriptionCode === DEMO_PRESCRIPTION_CODE);
  assert.equal(demoPrescriptionCode(datasets, "production"), records[demoIndex].prescriptionCode);
  assert.deepEqual(plannedHospitalPrescriptions(datasets, "production", issuedAt), records);
  assert.notEqual(plannedHospitalPrescriptions(datasets, "tenant-b", issuedAt)[demoIndex].requestId, records[demoIndex].requestId);
});

// An in-memory stand-in for the gateway: per-application data, object storage
// with quarantine, and a workflow engine with idempotent starts. Data pages at
// 40 rows so the cursor loop is exercised too.
function fakeGateway(hospitalDataToken = "token-junctura-hospital") {
  const records = new Map(), objects = new Map(), executions = new Map();
  const recordTokens = new Map(plannedRecords(datasets).map(({ app, collection }) => [collection, `token-${app}`]));
  for (const collection of ["don-thuoc", HOSPITAL_PRESCRIPTION_COLLECTION, HOSPITAL_COST_COLLECTION]) {
    recordTokens.set(collection, hospitalDataToken);
  }
  const calls = { recordPosts: 0, objectPuts: 0, completes: 0, cancels: 0, starts: 0 };
  let executionNo = 0;
  const fetchImpl = async (url, init = {}) => {
    const target = new URL(url), path = target.pathname;
    if (path === "/identity/realms/junctura/protocol/openid-connect/token") {
      const body = init.body;
      return new Response(JSON.stringify({ access_token: `token-for-${body.get("client_id")}` }), { status: 200 });
    }
    const match = path.match(/^\/v2\/data\/([a-z][a-z0-9_-]*)$/);
    if (match) {
      const key = match[1], rows = records.get(key) ?? [];
      assert.equal(init.headers.Authorization, `Bearer ${recordTokens.get(key)}`, `${init.method} ${key} uses the owning token`);
      if (init.method === "POST") {
        calls.recordPosts++;
        const data = JSON.parse(init.body).data;
        if (key === HOSPITAL_PRESCRIPTION_COLLECTION || key === HOSPITAL_COST_COLLECTION) {
          assert.equal(init.headers["Idempotency-Key"], data.requestId);
        }
        rows.push({ id: randomUUID(), collection: key, data });
        records.set(key, rows);
        return new Response(JSON.stringify(rows.at(-1)), { status: 201 });
      }
      const limit = Number(target.searchParams.get("limit") ?? 100), start = Number(target.searchParams.get("cursor") ?? 0);
      const page = rows.slice(start, start + limit);
      return new Response(JSON.stringify({ items: page,
        nextCursor: start + limit < rows.length ? String(start + limit) : null }), { status: 200 });
    }
    const recordPath = path.match(/^\/v2\/data\/hospital_prescriptions_v1\/([^/]+)$/);
    if (recordPath) {
      assert.equal(init.headers.Authorization, `Bearer ${hospitalDataToken}`);
      const row = records.get(HOSPITAL_PRESCRIPTION_COLLECTION).find(row => row.id === recordPath[1]);
      const etag = `"${row.version ?? 1}"`;
      if (init.method === "PATCH") {
        assert.equal(init.headers["If-Match"], etag);
        row.data = JSON.parse(init.body).data;
        row.version = (row.version ?? 1) + 1;
      }
      return new Response(JSON.stringify(row), { headers: { ETag: etag } });
    }
    if (path.startsWith("/v2/objects/")) {
      const uuid = path.slice("/v2/objects/".length);
      const bytes = Buffer.from(await init.body);
      calls.objectPuts++;
      if (bytes.includes(Buffer.from("EICAR", "ascii"))) return new Response(JSON.stringify({ error: "malware_detected" }), { status: 422 });
      const created = !objects.has(uuid);
      objects.set(uuid, bytes);
      return new Response(undefined, { status: created ? 201 : 200 });
    }
    if (path === "/v1/workflows/definitions") {
      return new Response(JSON.stringify({ items: [
        { id: "def-1", key: "junctura_chuyen_tuyen", version: "1", name: "Chuyển tuyến" },
        { id: "def-2", key: "junctura_xac_minh_don_thuoc", version: "1", name: "Xác minh đơn thuốc" },
        { id: "def-3", key: "junctura_xac_minh_chi_phi", version: "1", name: "Xác minh chi phí" },
      ] }), { status: 200 });
    }
    if (path === "/v1/workflows/executions" && init.method === "POST") {
      calls.starts++;
      const key = init.headers["Idempotency-Key"];
      assert.match(key, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
      const definitionId = JSON.parse(init.body).definitionId;
      let execution = executions.get(key);
      if (!execution) {
        execution = { id: `exec-${++executionNo}`, definitionId, status: "running" };
        executions.set(key, execution);
        return new Response(JSON.stringify(execution), { status: 201 });
      }
      return new Response(JSON.stringify(execution), { status: 200 });
    }
    let match2 = path.match(/^\/v1\/workflows\/executions\/(.+)\/complete$/);
    if (match2) {
      calls.completes++;
      const execution = [...executions.values()].find(value => value.id === match2[1]);
      execution.status = "completed";
      return new Response(JSON.stringify(execution), { status: 200 });
    }
    match2 = path.match(/^\/v1\/workflows\/executions\/(.+)$/);
    if (match2 && init.method === "DELETE") {
      calls.cancels++;
      const execution = [...executions.values()].find(value => value.id === match2[1]);
      execution.status = "cancelled";
      return new Response(undefined, { status: 200 });
    }
    throw new Error(`unexpected ${init.method ?? "GET"} ${path}`);
  };
  return { fetchImpl, records, objects, executions, calls };
}

const clientsOf = fetchImpl => Object.fromEntries(SEED_APPS.map(app =>
  [app, createClient({ base: "http://127.0.0.1:8080", token: `token-${app}`, fetchImpl })]));

test("the seed uses a unit token for Hospital records and creates no duplicates on rerun", async () => {
  const unit = HOSPITAL_DEPLOYMENT.unit;
  const unitToken = mockJwt({ junctura_unit: unit, scope: "hospital-data-unit" });
  const gateway = fakeGateway(unitToken), log = [], tokenRequests = [];
  const directory = temp(), base = "https://gateway.example.test";
  for (const app of APPS.filter(app => SEED_APPS.includes(app.name))) {
    writeFileSync(join(directory, `${app.name}.env`), renderAppEnv(app, { baseUrl: base, tenant: "production", appId: "a", clientSecret: secret }));
  }
  const configs = readAppEnvs(directory, "production");
  const seedClients = await createSeedClients(configs, async (url, init) => {
    const path = new URL(url).pathname;
    if (path === "/identity/realms/junctura/protocol/openid-connect/token") {
      assert.equal(init.method, "POST");
      assert.equal(init.body.get("grant_type"), "client_credentials");
      const clientId = init.body.get("client_id"), scope = init.body.get("scope");
      tokenRequests.push([clientId, scope]);
      const app = configs.find(config => config.clientId === clientId).app;
      return Response.json({ access_token: scope === "hospital-data-unit" ? unitToken : `token-${app}` });
    }
    if (!path.startsWith("/v2/data/")) assert.notEqual(init.headers.Authorization, `Bearer ${unitToken}`);
    return gateway.fetchImpl(url, init);
  });
  assert.deepEqual(tokenRequests, [
    ["health-hospital", "hospital-data-unit"], ["health-clinic", null], ["health-hospital", null], ["health-insurance", null],
  ]);
  const legacyDemo = datasets.hospital.prescriptions.find(row => row.prescriptionCode === DEMO_PRESCRIPTION_CODE);
  const keycloakSubject = randomUUID();
  const mapped = Object.fromEntries(Object.entries(datasets).map(([name, dataset]) =>
    [name, withSubjects(dataset, { [legacyDemo.subject]: keycloakSubject })]));
  const first = await seedDemo({ tenant: "production", datasets: mapped, ...seedClients, log: message => log.push(message) });
  assert.equal(first["junctura-clinic"].recordsCreated, 62);
  assert.equal(first["junctura-clinic"].objectsCreated, 12, "12 referral documents");
  assert.equal(first["junctura-clinic"].quarantined, 1, "the EICAR file is quarantined as expected");
  assert.equal(first["junctura-hospital"].recordsCreated, 28);
  const costs = gateway.records.get(HOSPITAL_COST_COLLECTION);
  assert.deepEqual(costs.map(row => row.data), plannedHospitalCosts(mapped));
  const insuranceRequest = mapped.insurance.claimRequests.find(row => row.subject === keycloakSubject);
  assert.equal(costs.find(row => row.data.claimId === insuranceRequest.claimId).data.patientSubject, keycloakSubject);
  assert.equal(first["junctura-hospital"].prescriptionsCreated, 16, "one Hospital-schema record per seeded prescription");
  assert.equal(gateway.records.get(HOSPITAL_PRESCRIPTION_COLLECTION)?.length, 16, "written to hospital_prescriptions_v1");
  const demoCode = demoPrescriptionCode(mapped);
  const demo = gateway.records.get(HOSPITAL_PRESCRIPTION_COLLECTION).find(row => row.data.prescriptionCode === demoCode);
  assertHospitalRecord(demo);
  assert.equal(demo.data.patientSubject, keycloakSubject);
  assert.ok(log.includes(`Mã đơn demo cho bước Pharmacy: ${demo.data.prescriptionCode}`));
  assert.equal(gateway.records.get("don-thuoc")?.length, 16, "the demo don-thuoc collection is kept");
  assert.equal(first["junctura-hospital"].objectsCreated, 18, "16 prescriptions and 2 lab results");
  assert.equal(first["junctura-insurance"].recordsCreated, 12);
  assert.equal(first["junctura-insurance"].workflow.completed, 1);
  assert.equal(first["junctura-clinic"].workflow.cancelled, 1);
  assert.equal(first["junctura-clinic"].workflow.running, 2, "pending outcomes stay running");
  const starts = gateway.calls.starts, completes = gateway.calls.completes, cancels = gateway.calls.cancels;
  const storedCount = gateway.executions.size;

  const second = await seedDemo({ tenant: "production", datasets: mapped, ...seedClients });
  for (const app of SEED_APPS) {
    assert.equal(second[app].recordsCreated, 0, `${app}: rerun creates no record`);
    assert.equal(second[app].workflow.created, 0, `${app}: rerun starts nothing new`);
  }
  assert.equal(second["junctura-hospital"].prescriptionsCreated, 0, "rerun writes no duplicate Hospital prescription");
  assert.equal(second["junctura-hospital"].prescriptionsExisting, 16, "existing Hospital prescriptions are kept");
  assert.equal(gateway.records.get(HOSPITAL_COST_COLLECTION).length, 12, "rerun keeps one cost per request");
  assert.equal(demo.version, undefined, "a valid prescription is left untouched");
  assert.equal(second["junctura-clinic"].objectsCreated, 0, "identical bytes are replaced, not created");
  assert.equal(gateway.calls.starts, starts + 9, "starts replay through the idempotency key");
  assert.equal(gateway.executions.size, storedCount, "no new execution is created");
  assert.equal(gateway.calls.completes, completes, "completed executions are not completed again");
  assert.equal(gateway.calls.cancels, cancels, "cancelled executions are not cancelled again");
  assert.ok(log.every(message => !message.includes("token-") && !message.includes("Bearer")), "no token in the log");
  const stored = [...gateway.executions.values()];
  assert.equal(stored.filter(execution => execution.status === "completed").length, 4);
  assert.equal(stored.filter(execution => execution.status === "cancelled").length, 1);
  assert.equal(stored.filter(execution => execution.status === "running").length, 4);

  demo.data.issuedAt = "2026-01-01T00:00:00.000Z";
  demo.data.expiresAt = "2026-01-08T00:00:00.000Z";
  const prior = demo.data;
  await seedDemo({ tenant: "production", datasets: mapped, ...seedClients });
  assert.equal(demo.version, 2);
  assert.ok(Date.parse(demo.data.expiresAt) > Date.now());
  assert.deepEqual({ ...demo.data, issuedAt: prior.issuedAt, expiresAt: prior.expiresAt }, prior);
  assert.equal(gateway.records.get(HOSPITAL_PRESCRIPTION_COLLECTION).length, 16);

  demo.data.patientSubject = randomUUID();
  await assert.rejects(seedDemo({ tenant: "production", datasets: mapped, ...seedClients }), /không khớp/);
  assert.equal(demo.version, 2, "a different patient's record is never overwritten");
});

test("a 422 malware_detected is the expected quarantine outcome, not an error", async () => {
  const gateway = fakeGateway();
  const stats = await seedDemo({ tenant: "production", datasets, clients: clientsOf(gateway.fetchImpl) });
  assert.equal(stats["junctura-clinic"].quarantined, 1);
  assert.ok(![...gateway.objects.keys()].some(uuid => uuid === objectUuid("production", "junctura-clinic", EICAR_CODE)),
    "the quarantined file is never published");
});

test("Hospital seed never writes to a collection it could not list", async () => {
  for (const status of [403, 200]) {
    const gateway = fakeGateway();
    const clients = clientsOf((url, init) => {
      if (new URL(url).pathname !== `/v2/data/${HOSPITAL_PRESCRIPTION_COLLECTION}`) return gateway.fetchImpl(url, init);
      assert.equal(init.method, "GET");
      return new Response("{}", { status });
    });
    await assert.rejects(seedDemo({ tenant: "production", datasets, clients }), status === 403 ? /403/ : /không hợp lệ/);
  }
});

test("the seed reports how to fix a missing Hospital unit or scope before calling Core", async () => {
  const hospital = { app: "junctura-hospital", clientId: "health-hospital", clientSecret: secret,
    issuer: "https://gateway.example.test/identity/realms/junctura" };
  await assert.rejects(createSeedClients([hospital], () => assert.fail("Keycloak must not be called without the unit")),
    /Thiếu JUNCTURA_UNIT.*demo:setup/);

  for (const [response, message] of [
    [Response.json({ error: "invalid_scope", hint: secret }, { status: 400 }), /hospital-data-unit.*400.*demo:setup/],
    [Response.json({ access_token: mockJwt({}) }), /junctura_unit.*demo:setup/],
    [Response.json({ access_token: mockJwt({ junctura_unit: "wrong-unit" }) }), /junctura_unit.*demo:setup/],
    [Response.json({ access_token: mockJwt({ junctura_unit: [HOSPITAL_DEPLOYMENT.unit] }) }), /junctura_unit.*demo:setup/],
    [Response.json({ access_token: "opaque" }), /junctura_unit.*demo:setup/],
  ]) {
    const requests = [];
    await assert.rejects(createSeedClients([{ ...hospital, unit: HOSPITAL_DEPLOYMENT.unit }], async (url, init) => {
      requests.push([url, init.body?.get("scope")]);
      return response;
    }), error => {
      assert.match(error.message, message);
      assert.ok(!error.message.includes(secret));
      return true;
    });
    assert.deepEqual(requests, [[`${hospital.issuer}/protocol/openid-connect/token`, "hospital-data-unit"]]);
  }
});

test("secrets never appear in logs or error messages", async () => {
  const config = { issuer: "http://127.0.0.1:8080/identity/realms/junctura",
    clientId: "health-clinic", clientSecret: secret };
  const token = await fetchClientToken({ ...config, fetchImpl: fakeGateway().fetchImpl });
  assert.equal(token, "token-for-health-clinic");
  const failing = async () => new Response(JSON.stringify({ error: "invalid_grant", hint: secret }), { status: 400 });
  await assert.rejects(fetchClientToken({ ...config, fetchImpl: failing }), error => {
    assert.match(error.message, /400/);
    assert.ok(!error.message.includes(secret), "no secret in the token error");
    return true;
  });
  const badClient = createClient({ base: "http://127.0.0.1:8080", token: "t", fetchImpl: async () =>
    new Response(JSON.stringify({ error: "invalid_query", echo: secret }), { status: 400 }) });
  await assert.rejects(badClient.listAllRecords("benh-nhan"), error => {
    assert.ok(!error.message.includes(secret), "response bodies are never echoed");
    assert.match(error.message, /invalid_query/);
    return true;
  });
  const log = [];
  const gateway = fakeGateway();
  await seedDemo({ tenant: "production", datasets, clients: clientsOf(gateway.fetchImpl), log: message => log.push(message) });
  assert.ok(log.join("\n").split("\n").every(line => !line.includes(secret) && !line.includes("token-")));
});

test("env files must exist, carry the required keys and match the requested tenant", () => {
  const directory = temp();
  assert.throws(() => readAppEnv(directory, "junctura-clinic", "production"), /demo:setup/, "missing env file");
  writeFileSync(join(directory, "junctura-clinic.env"), renderAppEnv(APPS[0],
    { baseUrl: "http://127.0.0.1:8080", tenant: "tenant-a", appId: "a", clientSecret: secret }));
  const clinic = readAppEnv(directory, "junctura-clinic", "tenant-a");
  assert.equal(clinic.clientId, "health-clinic");
  assert.equal(clinic.issuer, "http://127.0.0.1:8080/identity/realms/junctura");
  assert.throws(() => readAppEnv(directory, "junctura-clinic", "production"), /tenant-a/, "a tenant mismatch stops the command");
  assert.throws(() => readAppEnvs(directory, "tenant-a"), /junctura-hospital\.env/, "every owning app needs credentials");
  writeFileSync(join(directory, "junctura-hospital.env"), "JUNCTURA_URL=x\n");
  assert.throws(() => readAppEnvs(directory, "tenant-a"), /JUNCTURA_TENANT/, "missing keys are reported");
  writeFileSync(join(directory, "junctura-hospital.env"), renderAppEnv(APPS[1],
    { baseUrl: "http://127.0.0.1:8080", tenant: "tenant-a", appId: "a", clientSecret: secret }));
  writeFileSync(join(directory, "junctura-insurance.env"), renderAppEnv(APPS[4],
    { baseUrl: "http://127.0.0.1:8080", tenant: "tenant-a", appId: "a", clientSecret: secret }));
  const configs = readAppEnvs(directory, "tenant-a");
  assert.deepEqual(configs.map(config => config.app), SEED_APPS);
  assert.equal(new Set(configs.map(config => config.clientSecret)).size, 1, "secrets are read, not printed");
  assert.equal(readSubjects(directory), null, "subjects.json is optional");
  writeFileSync(join(directory, "subjects.json"), '{"seeded":"real"}');
  assert.deepEqual(readSubjects(directory), { seeded: "real" });
});

test("arguments: tenant default production, dry-run, help, unknown rejected", () => {
  assert.deepEqual(parseArgs([]), { tenant: "production", dryRun: false, isolated: false, help: false });
  assert.deepEqual(parseArgs(["--dry-run"]), { tenant: "production", dryRun: true, isolated: false, help: false });
  assert.deepEqual(parseArgs(["--tenant", "tenant-b"]), { tenant: "tenant-b", dryRun: false, isolated: false, help: false });
  assert.deepEqual(parseArgs(["--help"]), { tenant: "production", dryRun: false, isolated: false, help: true });
  assert.throws(() => parseArgs(["--tenant", "Bad Tenant"]), /Invalid/);
  assert.throws(() => parseArgs(["--nope"]), /Unknown/);
});

test("the dry-run plan is pure: counts only, no network and no patient data", () => {
  const lines = dryRunPlan(datasets, "production");
  const text = lines.join("\n");
  assert.match(text, /junctura-clinic/);
  assert.match(text, /benh-nhan: 50 bản ghi/);
  assert.match(text, /chuyen-tuyen: 12 bản ghi/);
  assert.match(text, /don-thuoc: 16 bản ghi/);
  assert.match(text, /hospital_costs_v1: 12 bản ghi \(khóa theo requestId\)/);
  assert.match(text, /yeu-cau-thanh-toan: 12 bản ghi/);
  assert.match(text, /malware_detected/);
  assert.match(text, /hospital_prescriptions_v1: 16 bản ghi/);
  assert.match(text, /mã đơn demo: DT-[0-9A-Z]{25}/);
  assert.match(text, /Tổng: 118 bản ghi, 43 tệp, 9 hồ sơ quy trình/);
  assert.ok(!/\b\d+\s+VND\b/.test(text), "no amounts, no record content");
  assert.equal(DEFAULT_TENANT, "production");
});

test("the summary table reports counts per application without patient data", () => {
  const table = renderSummary({
    "junctura-clinic": { recordsCreated: 62, recordsExisting: 0, prescriptionsCreated: 0, prescriptionsExisting: 0,
      objectsCreated: 12, objectsExisting: 0, quarantined: 1,
      workflow: { created: 4, replayed: 0, completed: 1, cancelled: 1, running: 2 } },
    "junctura-hospital": { recordsCreated: 28, recordsExisting: 0, prescriptionsCreated: 16, prescriptionsExisting: 0,
      objectsCreated: 18, objectsExisting: 0, quarantined: 0,
      workflow: { created: 3, replayed: 0, completed: 2, cancelled: 0, running: 1 } },
    "junctura-insurance": { recordsCreated: 12, recordsExisting: 0, prescriptionsCreated: 0, prescriptionsExisting: 0,
      objectsCreated: 12, objectsExisting: 0, quarantined: 0,
      workflow: { created: 2, replayed: 0, completed: 1, cancelled: 0, running: 1 } },
  });
  assert.match(table, /junctura-clinic/);
  assert.match(table, /62\/0/);
  assert.match(table, /16\/0/);
  assert.ok(!/Nguyễn|Trần/.test(table), "no patient data in the summary");
});
