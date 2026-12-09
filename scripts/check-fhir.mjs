// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CONTRACTS, validateValue } from "../contracts/index.mjs";
import { getProfile, validateOfficial, validateResource } from "../contracts/fhir/index.mjs";
import { generateSchemas, generatedDir, packagedProfiles, readJson, selectionDir, serializeSchema } from "./fhir/generate-schemas.mjs";
import { checkCatalogs } from "./fhir/build-catalogs.mjs";

checkCatalogs();

const source = process.argv[2] ?? process.env.FHIR_R4_SCHEMA;
assert.ok(process.argv.length <= 3 && !source?.startsWith("-"), "Usage: node scripts/check-fhir.mjs [fhir.schema.json]");
const official = source ? readJson(source) : undefined;
const names = readdirSync(selectionDir).filter(name => name.endsWith(".json")).sort();
const generatedNames = readdirSync(generatedDir).filter(name => name.endsWith(".json")).sort();
assert.deepEqual(generatedNames, names, "Phải có đúng một tệp lược đồ sinh cho mỗi tệp chọn trường");
const generated = Object.fromEntries(names.map(name => [name.slice(0, -5), readJson(new URL(name, generatedDir))]));
assert.equal(readFileSync(packagedProfiles, "utf8"), serializeSchema(generated), "Lược đồ trong gói khác lược đồ đã sinh");
if (official) {
  const fresh = generateSchemas(official);
  for (const [name, profile] of Object.entries(fresh)) {
    assert.equal(readFileSync(new URL(`${name}.json`, generatedDir), "utf8"), serializeSchema(profile), `${name}: lược đồ cần sinh lại`);
  }
  console.log(`FHIR R4 4.0.1: đã đối chiếu đường dẫn và lược đồ của ${names.length} profile.`);
} else {
  console.log("FHIR R4 4.0.1: dùng lược đồ đã sinh. Bỏ qua đối chiếu đường dẫn trường, sinh lại lược đồ và kiểm ví dụ theo lược đồ chính thức. Đặt FHIR_R4_SCHEMA để chạy các bước này.");
}

const examplesDir = new URL("../contracts/examples/", import.meta.url);
const examples = readdirSync(examplesDir).filter(name => name.endsWith(".json")).sort();
assert.deepEqual(examples, CONTRACTS.map(({ slug }) => `${slug}.json`));
let total = 0;
let fhirTotal = 0;
for (const contract of CONTRACTS) {
  const { slug, fhirProfile, ...schemas } = contract;
  const raw = readJson(new URL(`../contracts/capabilities/${slug}.json`, import.meta.url));
  const example = readJson(new URL(`${slug}.json`, examplesDir));
  const references = ["inputSchema", "outputSchema"].filter(direction => raw[direction].$ref);
  assert.equal(references.length, fhirProfile ? 1 : 0, `${slug}: số profile tham chiếu`);
  if (fhirProfile) {
    const ref = raw[references[0]].$ref;
    assert.equal(ref, `../../schemas/fhir/generated/${fhirProfile}.json`, slug);
    assert.ok(fhirProfile.endsWith(`.${slug}`), slug);
    assert.deepEqual(schemas[references[0]], getProfile(fhirProfile), slug);
  }
  for (const [index, sample] of [example, ...(example.additionalExamples ?? [])].entries()) {
    for (const payload of ["input", "output"]) {
      const direction = `${payload}Schema`;
      const label = `${slug} [${index + 1}] ${payload}`;
      assert.deepEqual(validateValue(schemas[direction], sample[payload]), [], label);
      if (direction === references[0]) {
        fhirTotal++;
        if (official) assert.deepEqual(validateOfficial(sample[payload], official), [], `${label}: FHIR R4`);
      }
    }
    total++;
  }
}
console.log(`Đã kiểm ${total} ví dụ hợp đồng, gồm ${fhirTotal} payload FHIR theo profile rút gọn và danh mục demo${official ? ", đồng thời đối chiếu lược đồ chính thức" : ""}.`);

const seedProfiles = {
  Patient: "patient.minimal",
  Organization: "organization.minimal",
  Encounter: "encounter.transfer-summary",
  Condition: "condition.referral-summary",
  AllergyIntolerance: "allergyintolerance.allergy-list",
  ServiceRequest: "servicerequest.transfer-summary",
  MedicationRequest: "medicationrequest.transfer-summary",
};
const seedDir = new URL("../seed/data/", import.meta.url);
const seed = readdirSync(seedDir).filter(name => name.endsWith(".json")).sort().flatMap(name => {
  const entries = readJson(new URL(name, seedDir));
  assert.ok(Array.isArray(entries) && entries.length > 0, name);
  return entries;
});
assert.deepEqual(new Set(seed.map(({ resourceType }) => resourceType)), new Set(Object.keys(seedProfiles)));
const identities = new Set();
for (const resource of seed) {
  const { resourceType, id } = resource;
  assert.match(id, /^[A-Za-z0-9.-]{1,64}$/);
  const label = `${resourceType}/${id}`;
  assert.ok(!identities.has(label), `ID trùng: ${label}`);
  identities.add(label);
  assert.deepEqual(validateResource(seedProfiles[resourceType], resource), [], label);
  if (official) assert.deepEqual(validateOfficial(resource, official), [], `${label}: FHIR R4`);
}

function checkReferences(value) {
  if (value && typeof value === "object") {
    if ("reference" in value) assert.ok(identities.has(value.reference), `Tham chiếu seed bị thiếu: ${value.reference}`);
    for (const field of Object.values(value)) checkReferences(field);
  }
}
checkReferences(seed);
console.log(`Đã kiểm ${seed.length} resource seed FHIR theo profile rút gọn, danh mục demo và tham chiếu nội bộ${official ? ", đồng thời đối chiếu lược đồ chính thức" : ""}.`);
