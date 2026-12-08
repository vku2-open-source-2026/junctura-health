// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const typeOf = value => value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
const escapePointer = key => key.replaceAll("~", "~0").replaceAll("/", "~1");

function resolveRef(root, ref) {
  if (!ref.startsWith("#/")) throw new Error(`Unsupported schema reference: ${ref}`);
  return ref.slice(2).split("/").reduce((node, part) => {
    const key = part.replaceAll("~1", "/").replaceAll("~0", "~");
    if (!node || !Object.hasOwn(node, key)) throw new Error(`Unresolved schema reference: ${ref}`);
    return node[key];
  }, root);
}

// Keywords used in the reduced profiles and the published R4 draft-06 schema.
export function validateJsonSchema(schema, value, path = "", root = schema) {
  const issues = [];
  const fail = message => issues.push({ path: path || "/", message });
  const check = (child, entry, suffix = "") => validateJsonSchema(child, entry, path + suffix, root);
  if (schema.$ref) return check(resolveRef(root, schema.$ref), value);
  if (schema.type && (schema.type === "integer" ? !Number.isInteger(value) : typeOf(value) !== schema.type)) {
    fail(`expected ${schema.type}`);
    return issues;
  }
  if (typeof value === "number" && !Number.isFinite(value)) fail("expected a finite number");
  if (Object.hasOwn(schema, "const") && value !== schema.const) fail(`expected ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) fail(`expected one of ${schema.enum.join(", ")}`);
  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) fail("pattern mismatch");
    if (schema.maxLength !== undefined && [...value].length > schema.maxLength) fail(`expected at most ${schema.maxLength} characters`);
  }
  if (typeof value === "number" && schema.minimum !== undefined && value < schema.minimum) fail(`expected at least ${schema.minimum}`);
  if (schema.oneOf) {
    const type = value?.resourceType;
    const matchesType = schema.oneOf.find(branch => {
      const resourceType = (branch.$ref ? resolveRef(root, branch.$ref) : branch).properties?.resourceType;
      return type !== undefined && (resourceType?.const === type || resourceType?.enum?.includes(type));
    });
    if (matchesType) {
      // Both resource unions use unique resourceType discriminators.
      issues.push(...check(matchesType, value));
    } else if (schema.oneOf.filter(branch => check(branch, value).length === 0).length !== 1) {
      fail("expected exactly one schema branch to match");
    }
  }
  for (const constraint of schema.allOf ?? []) issues.push(...check(constraint, value));
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) fail(`expected at least ${schema.minItems} items`);
    if (schema.items) value.forEach((entry, index) => issues.push(...check(schema.items, entry, `/${index}`)));
    if (schema.contains) {
      const count = value.filter(entry => check(schema.contains, entry).length === 0).length;
      if (count < (schema.minContains ?? 1) || count > (schema.maxContains ?? Infinity)) {
        const type = schema.contains.properties.resource.$ref.split("/").at(-1);
        fail(`unexpected number of ${type} entries`);
      }
    }
  }
  if (object(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) issues.push({ path: `${path}/${escapePointer(key)}`, message: "required" });
    }
    for (const [key, entry] of Object.entries(value)) {
      const entryPath = `/${escapePointer(key)}`;
      if (Object.hasOwn(schema.properties ?? {}, key)) issues.push(...check(schema.properties[key], entry, entryPath));
      else if (schema.additionalProperties === false) issues.push({ path: path + entryPath, message: "unknown property" });
    }
  }
  return issues;
}
