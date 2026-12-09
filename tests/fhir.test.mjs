// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  buildAllergyIntolerance, buildBundle, buildMedicationRequest, buildPatient, getDemoCatalog,
  readAllergyIntolerance, readBundle, validateOfficial, validateResource,
} from "../contracts/fhir/index.mjs";
import { generateSchemas, generatedDir, readJson, selectResource, serializeSchema } from "../scripts/fhir/generate-schemas.mjs";

const read = path => readJson(new URL(path, import.meta.url));
const allergyExample = read("../contracts/examples/allergy-list.json");
const verifyExample = read("../contracts/examples/prescription-verify.json");
const referralExample = read("../contracts/examples/referral-summary.json");
const clinic = read("../seed/legacy/clinic.json");
const source = process.env.FHIR_R4_SCHEMA;
const official = source ? readJson(source) : undefined;
const patientProfile = "patient.minimal";
const allergyProfile = "bundle.allergy-list";
const allergyBundle = () => structuredClone(allergyExample.output);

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

test("terminology rejects unknown systems or codes and accepts a catalog from JSON", () => {
  const bundle = allergyBundle();
  const coding = bundle.entry[1].resource.code.coding[0];
  assert.deepEqual(validateResource(allergyProfile, bundle), []);
  coding.system = "https://example.test/codes";
  const catalog = JSON.parse('{"systems":{"https://example.test/codes":{"J01C":"Invalid system"},"http://www.whocc.no/atc":{"J01C":"Penicillin"},"http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical":{"active":"Active"}}}');
  assert.match(validateResource(allergyProfile, bundle, { catalog })[0].message, /unsupported coding system/);
  coding.system = "http://www.whocc.no/atc";
  assert.deepEqual(validateResource(allergyProfile, bundle, { catalog }), []);
  coding.code = "J01-ZZZ";
  assert.match(validateResource(allergyProfile, bundle)[0].message, /code missing from catalog/);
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
  assert.equal(rx.medicationCodeableConcept.coding[0].code, "J01CA04");
});

test("An's draft prescription matches his penicillin allergy prefix in the shared catalog", () => {
  const seed = read("../seed/data/an.json");
  const pick = type => seed.find(({ resourceType }) => resourceType === type);
  const patient = pick("Patient");
  const allergy = pick("AllergyIntolerance");
  const rx = pick("MedicationRequest");
  const [group] = allergy.code.coding;
  const [drug] = rx.medicationCodeableConcept.coding;
  assert.equal(patient.name[0].text, "Nguyễn Văn An");
  assert.equal(allergy.patient.reference, `Patient/${patient.id}`);
  assert.equal(rx.subject.reference, allergy.patient.reference);
  assert.equal(rx.status, "draft");
  assert.equal(group.system, drug.system);
  assert.equal(group.code, "J01C");
  assert.equal(drug.code, "J01CA04");
  assert.ok(Object.hasOwn(getDemoCatalog().allergyGroups, group.code));
  assert.ok(drug.code.startsWith(group.code));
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

test("the ATC and ICD-10 subsets contain exactly the codes used by the FHIR seed", () => {
  const resources = [...read("../seed/data/an.json"), ...read("../seed/data/binh.json")];
  const { systems } = getDemoCatalog();
  for (const system of ["http://www.whocc.no/atc", "http://hl7.org/fhir/sid/icd-10"]) {
    const used = new Set(resources.flatMap(resource =>
      [resource.code, resource.medicationCodeableConcept, ...(resource.reasonCode ?? [])]
        .flatMap(concept => concept?.coding ?? [])
        .filter(coding => coding.system === system)
        .map(coding => coding.code)));
    assert.deepEqual(used, new Set(Object.keys(systems[system])));
  }
});
