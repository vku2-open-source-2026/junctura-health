// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  buildAllergyIntolerance, buildBundle, buildMedicationRequest, buildPatient, getDrugGroup, matchesDrugAllergy,
  readAllergyIntolerance, readBundle, validateOfficial, validateResource,
} from "../contracts/fhir/index.mjs";
import { generateSchemas, generatedDir, readJson, selectResource, serializeSchema } from "../scripts/fhir/generate-schemas.mjs";

const read = path => readJson(new URL(path, import.meta.url));
const allergyExample = read("../contracts/examples/allergy-list.json");
const verifyExample = read("../contracts/examples/prescription-verify.json");
const referralExample = read("../contracts/examples/referral-summary.json");
const transferExample = read("../contracts/examples/transfer-summary.json");
const dispenseExample = read("../contracts/examples/prescription-dispensed.json");
const drugs = read("../schemas/registry/data/drugs.json");
const clinic = read("../seed/legacy/clinic.json");
const source = process.env.FHIR_R4_SCHEMA;
const official = source ? readJson(source) : undefined;
const patientProfile = "patient.minimal";
const allergyProfile = "bundle.allergy-list";
const allergyBundle = () => structuredClone(allergyExample.output);
const whoSystems = [
  ["http://www.wh", "occ.no/atc"].join(""),
  ["http://hl7.org/fhir/sid", "icd-10"].join("/"),
];

test("projecting the same official fields is byte-stable even if selection order differs", () => {
  const schema = official ?? { definitions: { Patient: {
    properties: { resourceType: { const: "Patient" }, id: { type: "string" } },
    required: ["resourceType"],
  } } };
  const fields = ["Patient.id", "Patient.resourceType"];
  const first = serializeSchema(selectResource(schema, fields, "Patient"));
  const second = serializeSchema(selectResource(schema, [...fields].reverse(), "Patient"));
  assert.equal(first, second);
});

test("full generation is byte-stable and agrees with committed output", { skip: !official && "Đặt FHIR_R4_SCHEMA để sinh từ lược đồ chính thức" }, () => {
  const first = generateSchemas(official);
  const second = generateSchemas(official);
  assert.deepEqual(Object.keys(first), Object.keys(second));
  for (const [name, profile] of Object.entries(first)) {
    const bytes = serializeSchema(profile);
    assert.equal(bytes, serializeSchema(second[name]));
    assert.equal(bytes, readFileSync(new URL(`${name}.json`, generatedDir), "utf8"));
  }
});

test("required fields and unknown FHIR paths fail generation", () => {
  const schema = official ?? { definitions: { MedicationRequest: {
    properties: { resourceType: { const: "MedicationRequest" }, subject: {}, intent: {}, medicationCodeableConcept: {} },
    required: ["subject", "resourceType"],
  } } };
  assert.throws(() => selectResource(schema, ["MedicationRequest.resourceType"], "MedicationRequest"), /subject.*required/);
  assert.throws(() => selectResource(schema, [
    "MedicationRequest.resourceType", "MedicationRequest.subject", "MedicationRequest.intent", "MedicationRequest.medicationCodeableConcept",
  ], "MedicationRequest"), /status.*required/);
  const r4 = official ?? { definitions: { Patient: { properties: { resourceType: { const: "Patient" } }, required: ["resourceType"] } } };
  assert.throws(() => selectResource(r4, ["Patient.resourceType", "Patient.unknown"], "Patient"), /unknown FHIR field/);
  assert.throws(() => selectResource(r4, ["Patient.resourceType", "Patient.extension.url"], "Patient"), /Invalid selection/);
});

test("unknown and unselected FHIR fields are rejected, even in nested objects", () => {
  const patient = buildPatient({ id: "P0001", name: [{ family: "Nguyễn" }] });
  assert.deepEqual(validateResource(patientProfile, patient), []);
  patient.name[0].invented = "An";
  assert.match(validateResource(patientProfile, patient)[0].path, /name\/0\/invented$/);
  delete patient.name[0].invented;
  patient.name[0].prefix = ["Mr"];
  assert.deepEqual(validateResource(patientProfile, patient), [{ path: "/name/0/prefix", message: "unknown property" }]);
  if (official) {
    assert.deepEqual(validateOfficial(patient, official), []);
    patient.name[0].invented = "An";
    assert.ok(validateOfficial(patient, official).some(issue => issue.path === "/name/0/invented"));
  }
});

test("HL7 terminology accepts supported systems and rejects unknown systems and codes", () => {
  const bundle = allergyBundle();
  const coding = bundle.entry[1].resource.clinicalStatus.coding[0];
  const { system } = coding;
  const catalog = JSON.parse(JSON.stringify({ systems: { [system]: { active: "Active" } } }));
  assert.deepEqual(validateResource(allergyProfile, bundle, { catalog }), []);
  for (const unsupported of [...whoSystems, "https://example.test/codes"]) {
    coding.system = unsupported;
    catalog.systems[unsupported] = { active: "Active" };
    assert.match(validateResource(allergyProfile, bundle, { catalog })[0].message, /unsupported coding system/);
  }
  coding.system = system;
  coding.code = "unknown";
  assert.match(validateResource(allergyProfile, bundle)[0].message, /code missing from catalog/);
});

test("drug, allergy and diagnosis concepts require text and reject coding", () => {
  const withResource = (example, type) => example.output.entry.find(({ resource }) => resource.resourceType === type).resource;
  const cases = [
    ["allergyintolerance.allergy-list", withResource(allergyExample, "AllergyIntolerance"), "code"],
    ["allergyintolerance.transfer-summary", withResource(transferExample, "AllergyIntolerance"), "code"],
    ["condition.referral-summary", withResource(referralExample, "Condition"), "code"],
    ["condition.transfer-summary", withResource(transferExample, "Condition"), "code"],
    ["medicationrequest.prescription-verify", withResource(verifyExample, "MedicationRequest"), "medicationCodeableConcept"],
    ["medicationrequest.transfer-summary", withResource(verifyExample, "MedicationRequest"), "medicationCodeableConcept"],
    ["medicationdispense.prescription-dispensed", dispenseExample.input, "medicationCodeableConcept"],
    ["servicerequest.referral-summary", withResource(referralExample, "ServiceRequest"), "reasonCode"],
    ["servicerequest.transfer-summary", withResource(transferExample, "ServiceRequest"), "reasonCode"],
  ];
  for (const [profile, sample, field] of cases) {
    const resource = structuredClone(sample);
    const concept = field === "reasonCode" ? resource[field][0] : resource[field];
    assert.deepEqual(validateResource(profile, resource), [], profile);
    for (const system of whoSystems) {
      concept.coding = [{ system, code: "example" }];
      assert.ok(validateResource(profile, resource).some(issue => issue.path.endsWith("/coding")), profile);
    }
    delete concept.coding;
    delete concept.text;
    assert.ok(validateResource(profile, resource).some(issue => issue.path.endsWith("/text")), profile);
  }
});

test("resource readers and builders preserve valid data, with required bindings and bundle cardinality", () => {
  const [patient, allergy] = allergyBundle().entry.map(({ resource }) => resource);
  const { resourceType, ...fields } = allergy;
  assert.equal(resourceType, "AllergyIntolerance");
  assert.deepEqual(readAllergyIntolerance(buildAllergyIntolerance(fields)), allergy);
  assert.deepEqual(readBundle(buildBundle([patient, allergy], "allergy-list"), "allergy-list"), allergyBundle());
  assert.deepEqual(validateResource(allergyProfile, buildBundle([patient], "allergy-list")), []);
  assert.throws(() => buildBundle([patient, patient], "allergy-list"), /number of Patient/);
  assert.throws(() => buildBundle([allergy], "allergy-list"), /number of Patient/);

  const [rx, subject] = verifyExample.output.entry.map(({ resource }) => structuredClone(resource));
  assert.throws(() => buildMedicationRequest({ ...rx, intent: "directive" }), /intent/);
  const { status, ...withoutStatus } = rx;
  assert.equal(status, "draft");
  assert.throws(() => buildMedicationRequest(withoutStatus), /status.*required/);
  assert.deepEqual(buildMedicationRequest(rx), rx);
  assert.throws(() => buildBundle([rx, { ...subject, birthDate: "1968-01-01" }], "prescription-verify"), /birthDate/);
  assert.throws(() => buildBundle([rx, { ...subject, birthDate: "0000" }], "prescription-verify"), /birthDate/);
  assert.throws(() => buildBundle([rx, { ...subject, name: [{}] }], "prescription-verify"), /text.*required/);
});

test("FHIR examples use the synthetic patients and distinguish the draft amoxicillin prescription", () => {
  const [an, binh] = clinic.patients;
  for (const [patient, example] of [[an, allergyExample], [binh, allergyExample.additionalExamples[0]]]) {
    const [identity, allergy] = example.output.entry.map(({ resource }) => resource);
    assert.equal(identity.id, patient.patientId);
    assert.equal(allergy.code.text, patient.allergies[0].substance);
    assert.equal(allergy.reaction[0].manifestation[0].text, patient.allergies[0].reaction);
  }
  const seedReferral = clinic.referrals.find(({ subject }) => subject === an.subject);
  assert.equal(referralExample.input.referralId, seedReferral.referralId);
  const [rx, identity] = verifyExample.output.entry.map(({ resource }) => resource);
  assert.equal(identity.name[0].text, an.patientName);
  assert.equal(identity.birthDate, String(an.birthYear));
  assert.equal(rx.status, "draft");
  assert.equal(rx.medicationCodeableConcept.text, "Amoxicillin");
});

test("An's draft prescription matches his penicillin allergy by registry group", () => {
  const seed = read("../seed/data/an.json");
  const pick = type => seed.find(({ resourceType }) => resourceType === type);
  const patient = pick("Patient");
  const allergy = pick("AllergyIntolerance");
  const rx = pick("MedicationRequest");
  const drug = rx.medicationCodeableConcept.text;
  assert.equal(patient.name[0].text, "Nguyễn Văn An");
  assert.equal(allergy.patient.reference, `Patient/${patient.id}`);
  assert.equal(rx.subject.reference, allergy.patient.reference);
  assert.equal(rx.status, "draft");
  assert.equal(drug, "Amoxicillin");
  assert.equal(getDrugGroup(drug, drugs), "penicillin");
  assert.equal(allergy.code.text.toLowerCase(), "penicillin");
  assert.ok(matchesDrugAllergy(drug, allergy.code.text, drugs));
  assert.equal(rx.id, verifyExample.input.medicationRequestId);
  assert.equal(rx.requester.reference, `Organization/${verifyExample.input.hospitalId}`);
});

test("Bình's FHIR transfer connects A to B and refers back to the original referral", () => {
  const seed = read("../seed/data/binh.json");
  const patient = seed.find(({ resourceType }) => resourceType === "Patient");
  const requests = seed.filter(({ resourceType }) => resourceType === "ServiceRequest");
  const [initial, transfer] = requests;
  assert.equal(patient.name[0].text, "Trần Thị Bình");
  assert.equal(initial.requester.reference, "Organization/tram-y-te-y");
  assert.equal(transfer.requester.reference, initial.performer[0].reference);
  assert.equal(transfer.requester.reference, "Organization/benh-vien-a");
  assert.equal(transfer.performer[0].reference, "Organization/benh-vien-b");
  assert.equal(transfer.basedOn[0].reference, `ServiceRequest/${initial.id}`);
  assert.equal(transfer.reasonCode[0].text, "qua-tai");
  const encounter = seed.find(resource => resource.serviceProvider?.reference === transfer.requester.reference);
  assert.equal(encounter.status, "finished");
  assert.equal(encounter.hospitalization.dischargeDisposition.coding[0].code, "other-hcf");
  const rx = seed.find(({ resourceType }) => resourceType === "MedicationRequest");
  assert.equal(rx.requester.reference, transfer.performer[0].reference);
});

test("drug group lookup and allergy matching normalize case and accents", () => {
  assert.equal(getDrugGroup("  ÁMOXICILLIN ", drugs), "penicillin");
  assert.equal(getDrugGroup("SALBUTAMOL DANG HIT", drugs), "beta-2-agonist");
  assert.equal(getDrugGroup("Unknown", drugs), undefined);
  assert.ok(matchesDrugAllergy("Amoxicillin", "PÉNICILLIN", drugs));
  assert.ok(matchesDrugAllergy("Ámoxicillin", "AMOXICILLIN", drugs));
  const withAmpicillin = [...drugs, { id: "ampicillin", name: "Ampicillin", group: "penicillin" }];
  assert.ok(matchesDrugAllergy("Amoxicillin", "Ampicillin", withAmpicillin));
  assert.ok(matchesDrugAllergy("Thuốc mẫu", "THUOC MAU", drugs));
  assert.ok(!matchesDrugAllergy("Amoxicillin", "Aspirin", drugs));
  assert.ok(!matchesDrugAllergy("Unknown", "Penicillin", drugs));
});
