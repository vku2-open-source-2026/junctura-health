// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0

// Bounds required by the Core payload profile when the source has no bound.
const BOUNDS = {
  array: { minItems: 0, maxItems: 1000 },
  string: { minLength: 0, maxLength: 65536 },
  integer: { minimum: Number.MIN_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER },
  number: { minimum: -1e100, maximum: 1e100 },
};
const TYPES = new Set(["object", "array", "string", "integer", "number", "boolean", "null"]);
const PROPERTY_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

function fail(path, message) {
  throw new TypeError(`${path || "/"}: ${message}`);
}

function merge(left, right, union, path) {
  const { type } = left;
  if (type !== right.type) fail(path, `cannot merge ${type} and ${right.type} schemas`);
  const result = { type };
  const description = left.description ?? right.description;
  if (description !== undefined) result.description = description;

  if (type === "object") {
    result.properties = { ...left.properties, ...right.properties };
    for (const [name, child] of Object.entries(left.properties)) {
      if (Object.hasOwn(right.properties, name)) {
        result.properties[name] = merge(child, right.properties[name], union, `${path}/properties/${name}`);
      }
    }
    result.required = union
      ? left.required.filter(name => right.required.includes(name))
      : [...new Set([...left.required, ...right.required])];
  }
  if (type === "array") {
    if (left.items && right.items) result.items = merge(left.items, right.items, union, `${path}/items`);
    else if (left.items || right.items) result.items = left.items ?? right.items;
  }
  for (const key of Object.keys(BOUNDS[type] ?? {})) {
    const a = left[key], b = right[key];
    if (a !== undefined && b !== undefined) {
      const useMin = key.startsWith("min") === union;
      result[key] = useMin ? Math.min(a, b) : Math.max(a, b);
    } else if (!union && (a !== undefined || b !== undefined)) {
      result[key] = a ?? b;
    }
  }
  return result;
}

export function toCoreSchema(schema) {
  const activeRefs = new Set();
  let nodes = 0;

  function project(source, path, inheritedType) {
    if (!isObject(source)) fail(path, "expected a schema object");
    if (source.$ref !== undefined) {
      const name = /^#\/\$defs\/([^/]+)$/.exec(source.$ref)?.[1]?.replaceAll("~1", "/").replaceAll("~0", "~");
      if (!name || !Object.hasOwn(schema.$defs ?? {}, name)) fail(path, `unresolved FHIR reference ${source.$ref}`);
      if (activeRefs.has(name)) fail(path, `cyclic FHIR reference ${source.$ref}`);
      activeRefs.add(name);
      const target = project(schema.$defs[name], path, inheritedType);
      activeRefs.delete(name);
      const { $ref, ...siblings } = source;
      return merge(project(siblings, path, target.type), target, false, path);
    }

    const alternatives = source.oneOf?.map(branch => project(branch, path, "object"));
    if (alternatives && (!alternatives.length || alternatives.some(branch => branch.properties?.resourceType?.type !== "string"))) {
      fail(path, "expected oneOf object branches with a string resourceType");
    }
    const parts = source.allOf ?? [];
    const union = alternatives?.reduce((left, right) => merge(left, right, true, path));
    const declaredType = source.type === undefined && source.properties !== undefined ? "object" : source.type;
    const first = declaredType === undefined && !union && inheritedType === undefined && parts.length
      ? project(parts[0], path)
      : undefined;
    const type = declaredType === undefined ? (union?.type ?? inheritedType ?? first?.type) : declaredType;
    if (!TYPES.has(type)) fail(path, `unsupported payload schema type ${JSON.stringify(type)}`);

    let result = { type };
    const { description } = source;
    if (typeof description === "string" && description.length >= 1 && description.length <= 1024 && description.isWellFormed()) {
      result.description = description;
    }
    if (type === "object") {
      result.properties = Object.fromEntries(Object.entries(source.properties ?? {}).map(([name, child]) => [
        name, project(child, `${path}/properties/${name}`, name === "resourceType" ? "string" : undefined),
      ]));
      result.required = source.required ?? [];
    }
    if (type === "array" && source.items !== undefined) {
      result.items = project(source.items, `${path}/items`);
    }
    for (const key of Object.keys(BOUNDS[type] ?? {})) {
      if (Object.hasOwn(source, key)) result[key] = source[key];
    }
    if (union) result = merge(result, union, false, path);
    if (first) result = merge(result, first, false, path);
    for (const part of parts.slice(first ? 1 : 0)) {
      result = merge(result, project(part, path, type), false, path);
    }
    return result;
  }

  function finish(projected, path, depth) {
    if (depth > 32) fail(path, "Core schema exceeds 32 levels");
    if (++nodes > 4096) fail(path, "Core schema exceeds 4096 nodes");
    const { type, description } = projected;
    const result = { type };
    if (description !== undefined) result.description = description;
    if (type === "object") {
      const names = Object.keys(projected.properties).sort();
      if (names.length > 64) fail(path, "Core object schema exceeds 64 properties");
      result.properties = Object.freeze(Object.fromEntries(names.map(name => {
        const childPath = `${path}/properties/${name}`;
        if (!PROPERTY_NAME.test(name)) fail(childPath, "invalid Core property name");
        return [name, finish(projected.properties[name], childPath, depth + 1)];
      })));
      result.required = Object.freeze([...new Set(projected.required)].sort());
      for (const name of result.required) {
        if (!Object.hasOwn(result.properties, name)) fail(path, `required property is undeclared: ${name}`);
      }
      result.additionalProperties = false;
    }
    if (type === "array") {
      if (!projected.items) fail(path, "array schema requires items");
      result.items = finish(projected.items, `${path}/items`, depth + 1);
    }
    if (Object.hasOwn(BOUNDS, type)) {
      const [[minKey, minLimit], [maxKey, maxLimit]] = Object.entries(BOUNDS[type]);
      const min = projected[minKey] ?? minLimit, max = projected[maxKey] ?? maxLimit;
      const valid = type === "number" ? Number.isFinite : Number.isSafeInteger;
      if (!valid(min) || !valid(max) || min > max || min < minLimit || max > maxLimit) {
        fail(path, `invalid Core bounds ${minKey}=${min}, ${maxKey}=${max}`);
      }
      if (type === "integer" || type === "number" || Object.hasOwn(projected, minKey)) result[minKey] = min;
      result[maxKey] = max;
    }
    return Object.freeze(result);
  }

  return finish(project(schema, ""), "", 1);
}
