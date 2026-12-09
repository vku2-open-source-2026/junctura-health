// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readJson, serializeSchema } from "./generate-schemas.mjs";

export const catalogOutput = new URL("../../contracts/fhir/demo-codes.json", import.meta.url);

export function buildCatalogs() {
  const { sources, drugs, allergyGroups, diagnoses, hl7 } =
    readJson(new URL("../../schemas/fhir/catalog/demo-codes.source.json", import.meta.url));
  const atcDrugs = Object.fromEntries(drugs.map(({ atc, name }) => [atc, name]));
  assert.equal(Object.keys(atcDrugs).length, drugs.length, "Duplicate ATC drug");
  for (const { atc } of drugs) assert.match(atc, /^[A-Z]\d{2}[A-Z]{2}\d{2}$/);
  for (const prefix of Object.keys(allergyGroups)) {
    assert.match(prefix, /^[A-Z]\d{2}[A-Z]{1,2}$/);
    assert.ok(drugs.some(({ atc }) => atc.startsWith(prefix)), `Unused ATC group: ${prefix}`);
  }
  for (const code of Object.keys(diagnoses)) assert.match(code, /^[A-Z]\d{2}(\.\d{1,2})?$/);
  return serializeSchema({
    description: "Danh mục con cho demo với nhãn do nhóm tự viết.",
    sources,
    drugs: Object.keys(atcDrugs).sort().map(atc => ({ atc, name: atcDrugs[atc] })),
    allergyGroups,
    systems: {
      "http://www.whocc.no/atc": { ...allergyGroups, ...atcDrugs },
      "http://hl7.org/fhir/sid/icd-10": diagnoses,
      ...hl7,
    },
  });
}

export function checkCatalogs() {
  assert.equal(readFileSync(catalogOutput, "utf8"), buildCatalogs(), "Run node scripts/fhir/build-catalogs.mjs");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [flag, ...extra] = process.argv.slice(2);
  assert.ok(!extra.length && (flag === undefined || flag === "--check"), "Usage: node scripts/fhir/build-catalogs.mjs [--check]");
  if (flag === "--check") checkCatalogs();
  else writeFileSync(catalogOutput, buildCatalogs());
  console.log("✔ contracts/fhir/demo-codes.json");
}
