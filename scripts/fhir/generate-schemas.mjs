// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const sourceUrl = "https://hl7.org/fhir/R4/fhir.schema.json";
export const selectionDir = new URL("../../schemas/fhir/selection/", import.meta.url);
export const generatedDir = new URL("../../schemas/fhir/generated/", import.meta.url);
export const packagedProfiles = new URL("../../contracts/fhir/profiles.json", import.meta.url);
export const readJson = file => JSON.parse(readFileSync(file, "utf8"));

// R4 cardinalities/required bindings omitted by the published JSON Schema.
// The medication[x] choice is restricted to the selected CodeableConcept.
const requiredFields = {
  Annotation: ["text"],
  Bundle: ["type"],
  Encounter: ["status"],
  MedicationDispense: ["status", "medicationCodeableConcept"],
  MedicationRequest: ["status", "intent", "medicationCodeableConcept"],
  ServiceRequest: ["status", "intent"],
};
const textOnlyConcepts = new Set([
  "AllergyIntolerance.code",
  "Condition.code",
  "MedicationDispense.medicationCodeableConcept",
  "MedicationRequest.medicationCodeableConcept",
  "ServiceRequest.reasonCode",
]);
const requestStatus = ["draft", "active", "on-hold", "revoked", "completed", "entered-in-error", "unknown"];
const requestIntent = ["proposal", "plan", "directive", "order", "original-order", "reflex-order", "filler-order", "instance-order", "option"];
const bindings = {
  "ServiceRequest.status": requestStatus,
  "ServiceRequest.intent": requestIntent,
  "ServiceRequest.priority": ["routine", "urgent", "asap", "stat"],
  "MedicationRequest.status": ["active", "on-hold", "cancelled", "completed", "entered-in-error", "stopped", "draft", "unknown"],
  "MedicationRequest.intent": requestIntent.filter(code => code !== "directive"),
  "MedicationDispense.status": ["preparation", "in-progress", "cancelled", "on-hold", "completed", "entered-in-error", "stopped", "declined", "unknown"],
};

const bundles = {
  "allergy-list": { Patient: [1, 1], AllergyIntolerance: [0] },
  "referral-summary": { Patient: [1, 1], Encounter: [1], Condition: [1], ServiceRequest: [1, 1] },
  "transfer-summary": { Patient: [1, 1], Encounter: [1], Condition: [1], ServiceRequest: [1, 1], AllergyIntolerance: [0], MedicationRequest: [0] },
  "prescription-verify": { Patient: [1, 1], MedicationRequest: [1] },
};
const forbidden = new Set(["extension", "modifierExtension", "contained"]);
const draft = "https://json-schema.org/draft/2020-12/schema";

export function assertR4(official) {
  if (official?.id !== "http://hl7.org/fhir/json-schema/4.0" || !official.definitions?.Patient) {
    throw new Error("Expected the official FHIR R4 JSON Schema");
  }
}

export function selectResource(official, paths, resourceType, bundleResources) {
  const tree = new Map();
  for (const path of paths) {
    const [root, ...fields] = path.split(".");
    if (root !== resourceType || !fields.length || fields.some(field => !field || forbidden.has(field))) {
      throw new Error(`Invalid selection: ${path}`);
    }
    let branch = tree;
    for (const field of fields) {
      if (!branch.has(field)) branch.set(field, new Map());
      branch = branch.get(field);
    }
  }
  const project = (node, branch, path, definition, binding) => {
    if (node.$ref) {
      const name = node.$ref.split("/").at(-1);
      return project(official.definitions[name], branch, path, name, binding);
    }
    if (definition === "ResourceList" && bundleResources && path === "Bundle.entry.resource" && !branch.size) {
      return { oneOf: bundleResources.map(name => ({ $ref: `#/$defs/${name}` })) };
    }
    if (node.type === "array") {
      return { type: "array", minItems: 1, items: project(node.items, branch, path, undefined, binding) };
    }
    if (node.properties) {
      const required = [...new Set([...(node.required ?? []), ...(requiredFields[definition] ?? []),
        ...(textOnlyConcepts.has(path) ? ["text"] : [])])];
      for (const field of required) {
        if (!branch.has(field)) throw new Error(`${path}.${field}: required field missing from selection`);
      }
      const properties = {};
      for (const [field, children] of branch) {
        if (!Object.hasOwn(node.properties, field)) throw new Error(`${path}.${field}: unknown FHIR field`);
        properties[field] = project(node.properties[field], children, `${path}.${field}`, undefined, bindings[`${definition}.${field}`]);
      }
      return { type: "object", additionalProperties: false, properties, required: required.sort() };
    }
    if (branch.size || (!node.type && !node.enum && !Object.hasOwn(node, "const"))) {
      throw new Error(`${path}: selection must end at a supported FHIR field`);
    }
    const values = node.enum ?? binding ?? (Object.hasOwn(node, "const") ? [node.const] : undefined);
    const type = ["integer", "unsignedInt", "positiveInt"].includes(definition) ? "integer" : node.type ?? typeof values[0];
    return {
      type,
      ...(values ? { enum: values } : {}),
      ...(type === "string" && node.pattern ? { pattern: node.pattern } : {}),
      ...(definition === "positiveInt" ? { minimum: 1 } : {}),
      ...(definition === "unsignedInt" ? { minimum: 0 } : {}),
    };
  };
  return project(official.definitions[resourceType], tree, resourceType, resourceType);
}

function requireSelected(schema, path, fields) {
  for (const field of fields) {
    if (!Object.hasOwn(schema.properties, field)) throw new Error(`${path}.${field}: required field missing from selection`);
  }
  schema.required = [...new Set([...schema.required, ...fields])].sort();
}

function bundleRules(schema, counts) {
  const entry = schema.properties.entry;
  if (!entry?.items?.properties?.resource || !schema.properties.type?.enum?.includes("collection")) {
    throw new Error("Bundle profile requires entry.resource and the collection type");
  }
  const resource = entry.items;
  requireSelected(resource, "Bundle.entry", ["resource"]);
  requireSelected(schema, "Bundle", ["entry"]);
  schema.properties.type.enum = ["collection"];
  entry.allOf = Object.entries(counts).filter(([, [min]]) => min > 0).map(([name, [min, max]]) => ({
    contains: { properties: { resource: { $ref: `#/$defs/${name}` } }, required: ["resource"] },
    minContains: min,
    ...(max === undefined ? {} : { maxContains: max }),
  }));
}

const ordered = value => {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
  }
  return value;
};
export const serializeSchema = value => JSON.stringify(ordered(value), null, 2) + "\n";

export function generateSchemas(official, selections = selectionDir) {
  assertR4(official);
  const profiles = {};
  for (const file of readdirSync(selections).filter(name => name.endsWith(".json")).sort()) {
    const paths = readJson(new URL(file, selections));
    const [resource, capability] = file.slice(0, -5).split(".");
    const type = paths[0]?.split(".")[0];
    if (!type || type.toLowerCase() !== resource || !Object.hasOwn(official.definitions, type)) {
      throw new Error(`${file}: selection must name its FHIR resource`);
    }
    const counts = type === "Bundle" ? bundles[capability] : undefined;
    const profile = `${resource}.${capability}`;
    profiles[profile] = { $schema: draft, ...selectResource(official, paths, type, counts && Object.keys(counts)) };
    if (counts) bundleRules(profiles[profile], counts);
    if (type === "Patient") requireSelected(profiles[profile], profile, ["id"]);
    if (type === "Organization") requireSelected(profiles[profile], profile, ["id", "name", "type"]);
    if (capability === "prescription-verify" && type === "Patient") {
      const patient = profiles[profile];
      requireSelected(patient, profile, ["birthDate", "name"]);
      requireSelected(patient.properties.name.items, `${profile}.name`, ["text"]);
      patient.properties.birthDate.maxLength = 4;
    }
    if (type === "MedicationRequest") requireSelected(profiles[profile], profile, ["id"]);
    if (type === "MedicationDispense") requireSelected(profiles[profile], profile, ["id", "authorizingPrescription"]);
  }
  for (const [capability, counts] of Object.entries(bundles)) {
    profiles[`bundle.${capability}`].$defs = Object.fromEntries(Object.keys(counts).map(type => {
      const selected = profiles[`${type.toLowerCase()}.${capability}`];
      if (!selected) throw new Error(`${capability}: missing selection for ${type}`);
      const { $schema, ...schema } = selected;
      return [type, schema];
    }));
  }
  return profiles;
}

async function downloadOfficial() {
  const dir = mkdtempSync(join(tmpdir(), "junctura-fhir-"));
  try {
    const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`FHIR R4 download: HTTP ${response.status}`);
    const file = join(dir, "fhir.schema.json");
    writeFileSync(file, await response.text());
    return readJson(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source, ...extra] = process.argv.slice(2);
  if (!source || extra.length || (source.startsWith("-") && source !== "--download")) {
    throw new Error("Usage: node scripts/fhir/generate-schemas.mjs <fhir.schema.json|--download>");
  }
  const official = source === "--download" ? await downloadOfficial() : readJson(source);
  const profiles = generateSchemas(official);
  for (const [name, profile] of Object.entries(profiles)) {
    writeFileSync(new URL(`${name}.json`, generatedDir), serializeSchema(profile));
  }
  writeFileSync(packagedProfiles, serializeSchema(profiles));
  console.log(`Đã sinh ${Object.keys(profiles).length} lược đồ FHIR R4 (4.0.1).`);
}
