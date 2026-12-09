// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import profiles from "./profiles.json" with { type: "json" };
import { validateJsonSchema } from "./validate.mjs";

const hl7Catalog = {
  systems: {
    "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical": { "active": "Đang theo dõi" },
    "http://terminology.hl7.org/CodeSystem/condition-clinical": { "active": "Đang diễn tiến" },
    "http://terminology.hl7.org/CodeSystem/discharge-disposition": { "other-hcf": "Chuyển đến cơ sở y tế khác" },
    "http://terminology.hl7.org/CodeSystem/organization-type": { "prov": "Cơ sở cung cấp dịch vụ y tế" },
    "http://terminology.hl7.org/CodeSystem/v3-ActCode": { "AMB": "Ngoại trú", "IMP": "Nội trú" },
  },
};

const normalizeName = name => name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

export function getDrugGroup(name, drugs) {
  const normalized = normalizeName(name);
  return drugs.find(drug => normalizeName(drug.name) === normalized)?.group;
}

export function matchesDrugAllergy(name, allergy, drugs) {
  const allergen = normalizeName(allergy);
  if (!allergen) return false;
  if (normalizeName(name) === allergen) return true;

  const group = getDrugGroup(name, drugs);
  return group !== undefined && normalizeName(group) === normalizeName(getDrugGroup(allergy, drugs) ?? allergy);
}

export function getProfile(name) {
  if (!Object.hasOwn(profiles, name)) throw new RangeError(`Unknown FHIR profile: ${name}`);
  return structuredClone(profiles[name]);
}

function checkCodes(schema, value, path, catalog, root = schema) {
  if (schema.$ref) return checkCodes(root.$defs[schema.$ref.split("/").at(-1)], value, path, catalog, root);
  if (schema.oneOf) {
    const branch = schema.oneOf.find(({ $ref }) =>
      root.$defs[$ref.split("/").at(-1)].properties.resourceType.enum.includes(value.resourceType));
    return checkCodes(branch, value, path, catalog, root);
  }
  if (schema.items) {
    return value.flatMap((entry, index) => checkCodes(schema.items, entry, `${path}/${index}`, catalog, root));
  }
  if (Object.hasOwn(schema.properties ?? {}, "system") && Object.hasOwn(schema.properties, "code")) {
    const { system, code } = value;
    if (!Object.hasOwn(hl7Catalog.systems, system)) return [{ path: `${path}/system`, message: "unsupported coding system" }];
    const codes = Object.hasOwn(catalog.systems, system) ? catalog.systems[system] : {};
    if (typeof code !== "string" || !Object.hasOwn(codes, code)) return [{ path: `${path}/code`, message: "code missing from catalog" }];
  }
  return Object.entries(schema.properties ?? {}).flatMap(([field, child]) =>
    Object.hasOwn(value, field) ? checkCodes(child, value[field], `${path}/${field}`, catalog, root) : []);
}

export function validateResource(profile, resource, { catalog = hl7Catalog, path = "" } = {}) {
  const schema = typeof profile === "string" ? getProfile(profile) : profile;
  const issues = validateJsonSchema(schema, resource, path);
  return issues.length ? issues : checkCodes(schema, resource, path, catalog);
}

export function validateOfficial(resource, official) {
  if (official?.id !== "http://hl7.org/fhir/json-schema/4.0" || !official.definitions?.Patient) {
    throw new TypeError("Expected the official FHIR R4 JSON Schema");
  }
  return validateJsonSchema(official, resource);
}

function resourceTools(type, defaultCapability) {
  function read(resource, capability = defaultCapability) {
    const issues = validateResource(`${type.toLowerCase()}.${capability}`, resource);
    if (issues.length) throw new TypeError(issues.map(issue => `${issue.path}: ${issue.message}`).join("\n"));
    return structuredClone(resource);
  }
  return [(fields, capability) => read({ ...fields, resourceType: type }, capability), read];
}

export const [buildPatient, readPatient] = resourceTools("Patient", "minimal");
export const [buildOrganization, readOrganization] = resourceTools("Organization", "minimal");
export const [buildAllergyIntolerance, readAllergyIntolerance] = resourceTools("AllergyIntolerance", "allergy-list");
export const [buildCondition, readCondition] = resourceTools("Condition", "referral-summary");
export const [buildEncounter, readEncounter] = resourceTools("Encounter", "referral-summary");
export const [buildServiceRequest, readServiceRequest] = resourceTools("ServiceRequest", "referral-summary");
export const [buildMedicationRequest, readMedicationRequest] = resourceTools("MedicationRequest", "prescription-verify");
export const [buildMedicationDispense, readMedicationDispense] = resourceTools("MedicationDispense", "prescription-dispensed");
const [buildCollection, readCollection] = resourceTools("Bundle");

export const buildBundle = (resources, capability) => buildCollection({
  type: "collection",
  entry: resources.map(resource => ({ resource })),
}, capability);
export const readBundle = readCollection;
