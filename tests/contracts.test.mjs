// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { APPS, CONTRACTS, PURPOSE, buildManifest, checkContext, getContract, validateValue } from "../contracts/index.mjs";
import { toCoreSchema } from "../contracts/fhir/core-schema.mjs";

const PROVIDER = "11111111-1111-4111-8111-111111111111";
const example = slug => JSON.parse(readFileSync(new URL(`../contracts/examples/${slug}.json`, import.meta.url), "utf8"));

// Junctura's own manifest validator, from a sibling checkout (local) or the copy CI checks out.
// Imported at test time only, never copied into this repository.
const coreDir = resolve(process.env.JUNCTURA_DXOS_DIR || "../junctura-dxos");
const capabilityDir = resolve(coreDir, "src/modules/capability");
const coreManifest = resolve(capabilityDir, "registry/manifest.mjs");

test("eight contracts, one file each, with consistent metadata", () => {
  const files = readdirSync(new URL("../contracts/capabilities/", import.meta.url)).filter(name => name.endsWith(".json")).sort();
  assert.deepEqual(CONTRACTS.map(c => `${c.slug}.json`), files);
  assert.deepEqual(CONTRACTS.map(c => c.slug).sort(),
    ["allergy-list", "claim-verify", "pre-visit-summary", "prescription-dispensed", "prescription-verify", "referral-summary", "transfer-summary", "vaccination-history"]);
  for (const c of CONTRACTS) {
    assert.match(c.version, /^\d+\.\d+\.\d+$/, c.slug);
    assert.ok(APPS.includes(c.provider), `${c.slug}: provider`);
    assert.ok(c.consumers.length && c.consumers.every(app => APPS.includes(app) && (app !== c.provider || c.slug === "transfer-summary")), `${c.slug}: consumers`);
    assert.ok(c.purposes.length && c.purposes.every(p => PURPOSE.test(p)), `${c.slug}: purposes`);
    assert.equal(typeof c.emergencyAccess, "boolean");
    assert.equal(c.sideEffects.kind, c.slug === "prescription-dispensed" ? "idempotent" : "none", c.slug);
    assert.ok(Object.isFrozen(c) && Object.isFrozen(c.outputSchema));
  }
});

test("every contract has an 8000 ms timeout within the Core limits", () => {
  for (const { slug, timeoutMs } of CONTRACTS) {
    assert.ok(timeoutMs >= 100 && timeoutMs <= 10000, slug);
    assert.equal(timeoutMs, 8000, slug);
  }
});

test("pre-visit summary retains the allergy recording state", () => {
  const slug = "pre-visit-summary", schema = getContract(slug).outputSchema;
  assert.ok(schema.required.includes("allergyState"));
  assert.match(schema.properties.allergyState.description, /none-known/);
  assert.match(schema.properties.allergyState.description, /not-recorded/);
  const output = example(slug).output;
  assert.equal(output.allergyState, "recorded");
  delete output.allergyState;
  assert.ok(validateValue(schema, output).some(issue => issue.path === "/allergyState"));
});

test("every example input and output matches its schema", () => {
  for (const c of CONTRACTS) {
    const { input, output } = example(c.slug);
    assert.deepEqual(validateValue(c.inputSchema, input), [], `${c.slug}: input`);
    assert.deepEqual(validateValue(c.outputSchema, output), [], `${c.slug}: output`);
  }
});

test("validation rejects unknown fields, missing fields and out-of-bound values", () => {
  const c = getContract("claim-verify");
  assert.deepEqual(validateValue(c.outputSchema, { matches: true, checkedAt: "2026-11-02T04:00:00.000Z", diagnosis: "x" }),
    [{ path: "/diagnosis", message: "unknown property" }], "insurance never receives extra data");
  assert.deepEqual(validateValue(c.inputSchema, { claimId: "HS-1" }), [{ path: "/amountVnd", message: "required" }]);
  assert.equal(validateValue(c.inputSchema, { claimId: "HS-1", amountVnd: -1 }).length, 1);
  assert.equal(validateValue(c.inputSchema, { claimId: "", amountVnd: 1 }).length, 1);
  const summary = getContract("pre-visit-summary"), output = structuredClone(example("pre-visit-summary").output);
  output.recentEncounters = Array(4).fill(output.recentEncounters[0]);
  assert.deepEqual(validateValue(summary.outputSchema, output), [{ path: "/recentEncounters", message: "expected 0-3 items" }]);
});

test("purpose, data subject and emergency rules", () => {
  const subject = "6f1c2c1e-0000-4000-8000-000000000001";
  assert.deepEqual(checkContext("allergy-list", { purpose: "dispensing", dataSubject: subject }), { allowed: true });
  assert.deepEqual(checkContext("allergy-list", { purpose: "treatment", dataSubject: subject, emergency: true }), { allowed: true });
  assert.equal(checkContext("allergy-list", { purpose: "marketing", dataSubject: subject }).reason, "purpose_not_allowed");
  assert.equal(checkContext("allergy-list", { purpose: "treatment" }).reason, "data_subject_required");
  assert.equal(checkContext("vaccination-history", { purpose: "treatment", dataSubject: subject, emergency: true }).reason, "emergency_not_allowed");
  assert.equal(checkContext("claim-verify", undefined).reason, "data_subject_required");
  assert.throws(() => getContract("unknown"), RangeError);
});

test("built manifests have the provider's identifiers", () => {
  const manifest = buildManifest("referral-summary", PROVIDER);
  assert.equal(manifest.capabilityId, `urn:junctura:capability:${PROVIDER}:referral-summary`);
  assert.deepEqual(manifest.requiredPermissions, [`urn:junctura:permission:${PROVIDER}:referral-summary`]);
  assert.equal(manifest.invocation.path, "/capabilities/referral-summary");
  assert.throws(() => buildManifest("referral-summary", "NOT-A-UUID"), TypeError);
  manifest.inputSchema.properties.extra = { type: "null" };
  assert.ok(!("extra" in getContract("referral-summary").inputSchema.properties), "manifests are copies");
});

test("referral-summary 3.0.0 exposes the FHIR profile and denies emergency access", () => {
  const contract = getContract("referral-summary");
  assert.equal(contract.fhirProfile, "bundle.referral-summary");
  assert.equal(contract.version, "3.0.0");
  assert.equal(contract.emergencyAccess, false);
  assert.ok(contract.outputSchema.$schema);
  assert.ok(contract.outputSchema.$defs);
  assert.deepEqual(buildManifest(contract, PROVIDER).outputSchema, toCoreSchema(contract.outputSchema));
});

test("Core projection expands refs and merges allOf objects and resourceType alternatives", () => {
  const schema = {
    $schema: "FHIR",
    $defs: {
      Base: { type: "object", properties: { reference: { type: "string", pattern: ".*" } }, required: ["reference"] },
    },
    title: "Resource",
    description: "Projected description",
    allOf: [
      { $ref: "#/$defs/Base" },
      {
        oneOf: [
          { properties: { resourceType: { const: "Patient" }, name: { type: "string", description: "" } }, required: ["resourceType", "name"] },
          { properties: { resourceType: { enum: ["Condition"] }, code: { type: "string", format: "code" } }, required: ["resourceType", "code"] },
        ],
      },
    ],
  };
  const projected = toCoreSchema(schema);
  assert.deepEqual(projected, {
    type: "object",
    description: "Projected description",
    properties: {
      code: { type: "string", maxLength: 65536 },
      name: { type: "string", maxLength: 65536 },
      reference: { type: "string", maxLength: 65536 },
      resourceType: { type: "string", maxLength: 65536 },
    },
    required: ["reference", "resourceType"],
    additionalProperties: false,
  });
  assert.equal(JSON.stringify(projected), JSON.stringify(toCoreSchema(structuredClone(schema))));
  assert.ok([projected, projected.properties, projected.required, ...Object.values(projected.properties)].every(Object.isFrozen));
  assert.throws(() => toCoreSchema({ type: "array" }), /array schema requires items/);
  assert.throws(() => toCoreSchema({ type: "date" }), /unsupported payload schema type "date"/);
  assert.throws(() => toCoreSchema({ $ref: "#/$defs/Missing" }), /unresolved FHIR reference/);
});

test("Core projection accepts every example and rejects unknown fields", () => {
  for (const { slug } of CONTRACTS) {
    const manifest = buildManifest(slug, PROVIDER);
    const payloads = example(slug);
    for (const side of ["input", "output"]) {
      const schema = manifest[`${side}Schema`];
      const value = payloads[side];
      assert.deepEqual(validateValue(schema, value), [], `${slug} ${side}`);
      assert.deepEqual(validateValue(schema, { ...value, extra: true }), [
        { path: "/extra", message: "unknown property" },
      ], `${slug} ${side}`);
    }
  }
  const bundle = example("referral-summary").output;
  bundle.entry[0].resource.extra = true;
  assert.deepEqual(validateValue(buildManifest("referral-summary", PROVIDER).outputSchema, bundle), [
    { path: "/entry/0/resource/extra", message: "unknown property" },
  ]);
});

test("all manifests pass the real Core validators", {
  skip: existsSync(coreDir) ? false : `junctura-dxos checkout not found at ${coreDir} (set JUNCTURA_DXOS_DIR)`,
}, async t => {
  const { validateManifest, validatePayloadSchema } = await import(pathToFileURL(coreManifest).href);
  const { resolveCompatibility } = await import(pathToFileURL(resolve(capabilityDir, "compatibility/compatibility.mjs")).href);
  for (const { slug } of CONTRACTS) {
    await t.test(slug, async t => {
      const manifest = buildManifest(slug, PROVIDER);
      for (const side of ["inputSchema", "outputSchema"]) {
        await t.test(side, t => {
          const schema = manifest[side];
          const issues = validatePayloadSchema(schema);
          t.diagnostic(`validatePayloadSchema: ${JSON.stringify(issues)}`);
          assert.deepEqual(issues, []);
          if (typeof resolveCompatibility === "function") {
            const result = resolveCompatibility(schema, schema);
            t.diagnostic(`resolveCompatibility: ${JSON.stringify(result)}`);
            assert.equal(result.status, "compatible");
          } else {
            t.diagnostic("resolveCompatibility is unavailable in this Core checkout");
          }
        });
      }
      assert.deepEqual(validateManifest(manifest), []);
    });
  }
});
