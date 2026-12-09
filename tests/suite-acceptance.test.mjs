// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  APPS,
  PACK_WORKFLOW_ID,
  RESULT_END,
  RESULT_START,
  appEnvText,
  classifyCapability,
  composeNamedVolumes,
  parseKeyValues,
  planScenario,
  redactText,
  renderReport,
  resolvePackContract,
  selectConsentOptions,
  validateComposeStorage,
  validateSuiteDocument,
  workspaceEnvText,
} from "../scripts/suite-acceptance.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const readJson = path => JSON.parse(read(path));

test("the suite document, Compose services and results page agree", () => {
  const problems = validateSuiteDocument({
    suite: readJson("../suite.json"),
    compose: read("../compose.suite.yaml"),
    doc: read("../docs/SUITE-ACCEPTANCE.md"),
  });
  assert.deepEqual(problems, []);
});

test("suite ports stay off the shared demo range and never repeat", () => {
  assert.equal(new Set(APPS.map(app => app.port)).size, APPS.length);
  for (const app of APPS) assert.ok(app.port < 5180 || app.port > 5185, app.key);
  const duplicate = APPS.map((app, index) => index === 1 ? { ...app, port: APPS[0].port } : app);
  assert.ok(validateSuiteDocument({
    suite: readJson("../suite.json"),
    compose: read("../compose.suite.yaml"),
    doc: read("../docs/SUITE-ACCEPTANCE.md"),
    apps: duplicate,
  }).some(problem => problem.includes("duplicate port")));
});

test("an app env file keeps the credentials and points at the local gateway", () => {
  const source = parseKeyValues([
    "# private",
    "JUNCTURA_APP_ID=11111111-1111-1111-1111-111111111111",
    "JUNCTURA_APP_CLIENT_ID=health-clinic",
    "JUNCTURA_APP_CLIENT_SECRET=keep-me-private",
    "JUNCTURA_WEB_CLIENT_ID=health-clinic-web",
    "JUNCTURA_ISSUER=https://old.invalid/identity/realms/junctura",
    "JUNCTURA_TENANT=production",
    "PROVIDER_PORT=8443",
  ].join("\n"));
  const text = appEnvText(source, {
    publicUrl: "http://127.0.0.1:18080",
    issuerInternal: "http://127.0.0.1:18081/identity/realms/junctura",
  });
  const written = parseKeyValues(text);
  assert.equal(written.JUNCTURA_URL, "http://127.0.0.1:18080");
  assert.equal(written.JUNCTURA_APP_CLIENT_SECRET, "keep-me-private");
  assert.equal(written.JUNCTURA_ISSUER, "https://old.invalid/identity/realms/junctura");
  assert.equal(written.JUNCTURA_ISSUER_INTERNAL, "http://127.0.0.1:18081/identity/realms/junctura");
  assert.throws(() => appEnvText({ ...source, JUNCTURA_TENANT: "a\nb" }, {}), /single line/);
});

test("the fallback workspace env uses the portal backend without same-client mode", () => {
  const text = workspaceEnvText({
    JUNCTURA_URL: "http://127.0.0.1:18080",
    JUNCTURA_APP_CLIENT_ID: "health-portal-backend",
    JUNCTURA_APP_CLIENT_SECRET: "portal-secret",
    JUNCTURA_TENANT: "production",
    JUNCTURA_ISSUER: "http://127.0.0.1:18080/identity/realms/junctura",
  }, { publicUrl: "http://127.0.0.1:18080", issuerInternal: "http://127.0.0.1:18081/identity/realms/junctura" });
  const written = parseKeyValues(text);
  assert.equal(written.JUNCTURA_APP_CLIENT_ID, "health-portal-backend");
  assert.equal(written.OIDC_ISSUER, "http://127.0.0.1:18080/identity/realms/junctura");
  assert.equal(written.OIDC_PORTAL_MODE, undefined);
  assert.throws(() => workspaceEnvText({ JUNCTURA_ISSUER: "x" }, {}), /missing/);
});

test("the scenario plan uses the seeded records and creates safe synthetic input", () => {
  const clinic = readJson("../seed/legacy/clinic.json");
  const hospital = readJson("../seed/legacy/hospital.json");
  const insurance = readJson("../seed/legacy/insurance.json");
  const accounts = readJson("../seed/legacy/accounts.json");
  const patient = accounts.users.find(item => item.username === "benhnhan.an");
  const scenario = planScenario({ clinic, hospital, insurance, accounts }, { runId: "test-run", now: new Date("2026-12-01T00:00:00Z") });
  const referral = clinic.referrals.find(item => item.subject === patient.subject);
  const chosenPrescription = hospital.prescriptions.find(item => item.subject === patient.subject && item.dispensed === false)
    ?? hospital.prescriptions.find(item => item.dispensed === false)
    ?? hospital.prescriptions[0];
  const claim = insurance.claimRequests.find(item => item.subject === patient.subject) ?? insurance.claimRequests[0];
  assert.equal(scenario.hospital.referralId, referral.referralId);
  assert.equal(scenario.hospital.patientSubject, patient.subject);
  assert.match(scenario.pharmacy.prescriptionCode, /^DT-[0-9A-Z]{25}$/);
  assert.notEqual(scenario.pharmacy.prescriptionCode, chosenPrescription.prescriptionCode);
  assert.equal(planScenario({ clinic, hospital, insurance, accounts }, { runId: "test-run", tenant: "production" }).pharmacy.prescriptionCode, "DT-EE4G64BXZE5HY6PT5TIZ8X4C7");
  assert.equal(scenario.pharmacy.patient, chosenPrescription.subject);
  assert.equal(scenario.insurance.claimId, claim.claimId);
  assert.equal(scenario.myhealth.username, "benhnhan.an");
  assert.match(scenario.clinic.patient.insuranceNo, /^[A-Z]{2}\d{13}$/);
  assert.match(scenario.clinic.patient.phone, /^09\d{8}$/);
  assert.ok(scenario.clinic.patient.patientName.length <= 80);
  assert.equal(JSON.stringify(scenario).includes("secret"), false);
});

test("the consent plan selects the capability of each consuming app", () => {
  const options = [
    { id: "junctura-clinic:allergy-list", capabilitySlug: "allergy-list", purposes: [{ value: "treatment" }] },
    { id: "junctura-hospital:referral-summary", capabilitySlug: "referral-summary", purposes: [{ value: "referral_intake" }] },
    { id: "junctura-pharmacy:prescription-verify", capabilitySlug: "prescription-verify", purposes: [{ value: "dispensing" }] },
    { id: "junctura-insurance:claim-verify", capabilitySlug: "claim-verify", purposes: [{ value: "claim_review" }] },
  ];
  const selected = selectConsentOptions(options);
  assert.deepEqual(selected.map(item => item.key), ["hospital", "pharmacy", "insurance"]);
  assert.deepEqual(selected.map(item => item.option.id), [
    "junctura-hospital:referral-summary",
    "junctura-pharmacy:prescription-verify",
    "junctura-insurance:claim-verify",
  ]);
  assert.deepEqual(selectConsentOptions([options[0]]), []);
  assert.deepEqual(selectConsentOptions(null), []);
});

test("capability outcomes are classified with a reason", () => {
  assert.equal(classifyCapability({ status: "ok" }).outcome, "PASS");
  for (const status of ["unavailable", "not-authorized", "no-consent"]) {
    const result = classifyCapability({ status });
    assert.equal(result.outcome, "SKIP");
    assert.match(result.detail, /PKI|grant/);
  }
  assert.equal(classifyCapability({ status: "failed" }).outcome, "FAIL");
  assert.equal(classifyCapability(undefined).outcome, "FAIL");
});

test("redaction keeps tokens and passwords out of evidence", () => {
  const text = "Bearer abc.def.ghi password=hunter2 token: eyJhbGciOi.eyJzdWIiOi.sig";
  const redacted = redactText(`${text}\nsecond line`);
  assert.doesNotMatch(redacted, /hunter2|eyJhbGciOi/);
  assert.doesNotMatch(redacted, /\n/);
  assert.match(redacted, /\[redacted/);
});

test("the pack contract reads the sender and receiver units from pack/", () => {
  const pack = readJson("../pack/pack.json");
  const units = readJson("../pack/units.json");
  const contract = resolvePackContract({ pack, units });
  assert.equal(contract.workflowId, PACK_WORKFLOW_ID);
  assert.equal(contract.senderUnit, "tram-y-te-y");
  assert.equal(contract.receiverUnit, "benh-vien-a");
  assert.deepEqual(resolvePackContract({ pack, units, workflowId: "thanhtoan" }), {
    workflowId: "thanhtoan",
    senderUnit: "benh-vien-a",
    receiverUnit: "so-y-te-x",
  });
  assert.deepEqual(pack.workflows.find(item => item.id === PACK_WORKFLOW_ID).senderUnitTypes, ["tram-y-te", "benh-vien"]);
  assert.throws(() => resolvePackContract({ pack, units, workflowId: "khong-co" }), /no workflow/);
  assert.throws(() => resolvePackContract({ pack, units: { units: [] } }), /sender type/);
});

test("compose.suite.yaml's named volumes are detected so the check can FAIL", () => {
  const withVolume = [
    "services:",
    "  clinic:",
    "    volumes:",
    "      - ${HEALTH_DIR:-.}:/junctura-health:ro",
    "      - clinic-data:/data",
    "      - type: volume",
    "        source: clinic-data",
    "        target: /data-old",
    "      - legacy-data:/legacy",
    "  hospital:",
    "    volumes:",
    "      - ${HEALTH_DIR:-.}:/junctura-health:ro",
    "volumes:",
    "  clinic-data:",
    "  myhealth-data:",
  ].join("\n");
  const found = composeNamedVolumes(withVolume);
  assert.ok(found.some(item => item.includes("clinic-data")), found.join(", "));
  assert.ok(found.some(item => item.includes("myhealth-data")), found.join(", "));
  assert.ok(found.includes("service volume legacy-data"));
  assert.ok(found.includes("service volume (long syntax)"));
  assert.ok(!found.some(item => item.includes("junctura-health")), "bind mounts are not data volumes");
  assert.deepEqual(validateComposeStorage(withVolume), found);

  const clean = [
    "services:",
    "  clinic:",
    "    volumes:",
    "      - ${HEALTH_DIR:-.}:/junctura-health:ro",
    "  workspace:",
    "    build:",
    "      context: .",
  ].join("\n");
  assert.deepEqual(composeNamedVolumes(clean), []);
  assert.deepEqual(composeNamedVolumes(read("../compose.suite.yaml")), []);
});

test("the report renders every check and escapes table cells", () => {
  const block = renderReport({
    runId: "run-1",
    environment: "node=v24",
    stages: "3\tClinic\tPASS\tPOST + GET\n3\tHospital\tSKIP\tPKI",
    runs: [{
      label: "scenario",
      checks: [
        { check: "pipe | check", outcome: "PASS", detail: "ok", ms: 1 },
        { check: "bad", outcome: "FAIL", detail: "expected", ms: 2 },
        { check: "later", outcome: "SKIP", detail: "PKI", ms: 3 },
      ],
    }],
    verifies: [{ label: "recreate", checks: [{ check: "re-read", outcome: "PASS", detail: "still there", ms: 4 }] }],
  });
  assert.ok(block.startsWith(RESULT_START));
  assert.ok(block.endsWith(RESULT_END));
  assert.match(block, /pipe \\\| check/);
  assert.match(block, /Đạt: 2/);
  assert.match(block, /Không đạt: 1/);
  assert.match(block, /Bỏ qua: 1/);
  assert.match(block, /re-read/);
  assert.match(block, /### Kiểm tra không đạt/);
});
