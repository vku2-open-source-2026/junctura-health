// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
// Prepares a running local Junctura DX-OS stack for the Junctura Health demo:
//   npm run demo:setup [-- --tenant production] [--domain junctura.studio] [--dry-run | --consents]
// 1. demo accounts from seed/data/accounts.json (one shared demo password, kept locally)
// 2. the six applications, each with a backend client and a browser (PKCE) client
// 3. the capabilities from contracts/, validated, approved and published
// 4. one grant per provider/consumer pair of the contracts
// Everything goes through the real Gateway with Junctura's separation of duties
// (owner proposes, independent approver approves), using the operator helper of the
// Junctura DX-OS checkout next to this repository. Nothing is copied from it.
// Safe to run again: existing accounts, applications, capabilities and grants are kept.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildManifest } from "../contracts/index.mjs";
import { webToken } from "../scripts/suite-acceptance.mjs";
import { loadData } from "../seed/generate.mjs";
import { DEMO_CONSENTS, plannedConsentOptions, stableUuid } from "./seed-plan.mjs";
import {
  APPS, capabilityKey, DEMO_CONTRACTS, HOSPITAL_DEPLOYMENTS, appByName, appStaff, appWebOrigins, compareVersions, DEFAULT_TENANT, existingGrant, HOSPITAL_DATA_SCOPE, HOSPITAL_DEPLOYMENT,
  HOSPITAL_UNIT_CLAIM, internalOrigins, mergeDeploymentUnits, mergeWebClient, namesFor, parseArgs, parseEnv, planGrants,
  portalAppOrigin, PORTAL, portalClient, portalOrigins, PORTAL_APP, providers, publicOrigin, renderAppEnv, ROOT,
  scopedApp, staffPrincipals, supersededGrants, userRepresentation, webClient,
} from "./plan.mjs";

const OUT = namesFor().outDir;
const CONSOLE_CLIENT = "junctura-console";
const readEnv = path => existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
const step = message => console.log(`• ${message}`);
const secretFile = (path, text) => writeFileSync(path, text, { mode: 0o600 });

export function resolveDxos(env = process.env, root = ROOT) {
  const directory = resolve(root, env.JUNCTURA_DXOS_DIR || "../junctura-dxos");
  const helper = join(directory, "scripts", "lib", "demo-stack.mjs");
  if (!existsSync(helper)) throw new Error(`Junctura DX-OS not found at ${directory}: clone it next to this repository or set JUNCTURA_DXOS_DIR`);
  if (!existsSync(join(directory, ".env"))) throw new Error(`${directory} has no .env: run "npm run setup" and "npm run local:up" there first`);
  return { directory, helper };
}

// One demo password for every demo account: DEMO_PASSWORD, or a random one that is
// generated once and kept in .junctura/demo/accounts.env (never printed or committed).
export function demoPassword(env, file) {
  if (env.DEMO_PASSWORD) return env.DEMO_PASSWORD;
  const saved = readEnv(file).DEMO_PASSWORD;
  if (saved) return saved;
  const generated = randomBytes(12).toString("base64url");
  secretFile(file, `# Shared password of the local demo accounts. Private - never commit.\nDEMO_PASSWORD=${generated}\n`);
  return generated;
}

const TENANT_LINE = /^JUNCTURA_TENANT=(.*)$/m;

/** Reads only the JUNCTURA_TENANT line of an env file; no other key is looked at or printed. */
export function envTenant(file) {
  const match = readFileSync(file, "utf8").match(TENANT_LINE);
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : undefined;
}

/**
 * Guard against mixing tenants in one output directory: when an application env file is
 * already there and belongs to another tenant, stop with a clear message (suggesting
 * --isolated) before anything is written to Keycloak or the database. Runs without
 * --isolated keep their behaviour when the directory matches the requested tenant.
 */
export function guardOutDir(directory, tenant) {
  for (const app of [...APPS, PORTAL_APP]) {
    const file = join(directory, `${app.name}.env`);
    if (!existsSync(file)) continue;
    const existing = envTenant(file);
    if (existing && existing !== tenant) {
      throw new Error(`${file} thuộc tenant "${existing}" trong khi lệnh chạy cho tenant "${tenant}": dùng --isolated (kèm --tenant ${tenant}) để nạp tenant thứ hai vào thư mục riêng, hoặc chạy lại với --tenant ${existing}`);
    }
  }
}

export async function ensureAccounts(stack, accounts, password, names = namesFor({})) {
  const { admin, must, group, roles, tenant } = stack;
  const subjects = {};
  let created = 0;
  for (const account of accounts) {
    const username = names.username(account);
    const find = async () => (await (await admin(`users?username=${encodeURIComponent(username)}&exact=true`)).json())[0]?.id;
    let id = await find();
    if (!id) {
      // Without --isolated a partial import keeps the seeded subject as the Keycloak user
      // id; with --isolated Keycloak issues a fresh id for the tenant-prefixed username.
      const user = userRepresentation(account, tenant, password, { fixedId: !names.isolated, username });
      const imported = await admin("partialImport", { ifResourceExists: "SKIP", users: [user] });
      id = imported.ok ? await find() : undefined;
      if (!id) {
        const { id: _seeded, ...plain } = user;
        id = stack.idFrom(await must(await admin("users", plain), [201], `Create ${username}`));
      }
      created++;
    } else {
      await must(await admin(`users/${id}/reset-password`, { type: "password", value: password, temporary: false }, "PUT"), [204], `Set password of ${username}`);
      // A user left over from another tenant run would sign in with that tenant's claim.
      const current = await (await admin(`users/${id}`)).json();
      if (current.attributes?.tenant_id?.join(",") !== tenant) {
        await must(await admin(`users/${id}`, { ...current, attributes: { ...current.attributes, tenant_id: [tenant] } }, "PUT"), [204], `Set tenant of ${username}`);
      }
    }
    await must(await admin(`users/${id}/groups/${group.id}`, undefined, "PUT"), [204], `Add ${username} to ${tenant}`);
    await must(await admin(`users/${id}/role-mappings/realm`, roles), [204], `Assign roles to ${username}`);
    subjects[account.subject] = id;
  }
  return { subjects, created };
}

// Core requires the login subject and verified patient subject to use separate identifiers.
export async function ensurePatientBindings({ admin, must, sql, tenant, issuer }, q, accounts, subjects) {
  const profile = await (await must(await admin("users/profile"), [200], "Read managed patient subject attribute")).json();
  const attribute = profile.attributes?.find(item => item.name === "subject_id");
  if (["view", "edit"].some(action => attribute?.permissions?.[action]?.join(",") !== "admin")) {
    throw new Error("Run npm run directory:provision in DX-OS before binding demo patients.");
  }
  for (const account of accounts.filter(item => item.role === "patient")) {
    const login = subjects[account.subject];
    const userPath = `users/${encodeURIComponent(login)}`;
    const user = await (await must(await admin(userPath), [200], "Read demo patient account")).json();
    if (user.id !== login || user.attributes?.tenant_id?.join(",") !== tenant) {
      throw new Error(`Demo patient ${account.username} does not belong to tenant ${tenant}`);
    }
    const lookup = `SELECT subject_id FROM app_private.subject_bindings
      WHERE tenant_id=${q(tenant)} AND issuer=${q(issuer)} AND login_subject=${q(login)};`;
    const existing = await sql(lookup);
    const subjectId = existing || stableUuid("health-demo-subject", tenant, login);
    const assigned = user.attributes?.subject_id ?? [];
    if (assigned.length && (assigned.length !== 1 || assigned[0] !== subjectId)) {
      throw new Error(`Demo patient ${account.username} has a conflicting subject assignment`);
    }
    if (!existing) {
      await sql(`INSERT INTO app_private.subject_bindings(tenant_id,issuer,subject_id,login_subject)
        VALUES(${[tenant, issuer, subjectId, login].map(q).join(",")}) ON CONFLICT DO NOTHING;`);
      if (await sql(lookup) !== subjectId) throw new Error(`Cannot verify the subject binding for ${account.username}`);
    }
    if (!assigned.length) {
      await must(await admin(userPath, { ...user, attributes: { ...user.attributes, subject_id: [subjectId] } }, "PUT"),
        [204], "Assign verified demo patient subject");
      const saved = await (await must(await admin(userPath), [200], "Verify demo patient subject attribute")).json();
      if (saved.attributes?.subject_id?.join(",") !== subjectId) throw new Error(`Subject assignment was not stored for ${account.username}`);
    }
  }
}

const HOSPITAL_UNIT_ATTRIBUTE = "hospital_data_unit";

async function ensureHospitalDataScope({ admin, must }, clientId, unit) {
  const read = async (path, label) => (await must(await admin(path), [200], label)).json();
  const clients = await read(`clients?clientId=${encodeURIComponent(clientId)}`, "Tìm client backend của Hospital");
  const client = clients.find(client => client.clientId === clientId);
  if (!client) throw new Error(`Thiếu client backend của Hospital (${clientId}) trong Keycloak`);

  const findScope = async () => (await read("client-scopes", "Đọc danh sách scope Keycloak"))
    .find(scope => scope.name === HOSPITAL_DATA_SCOPE);
  let scope = await findScope();
  if (!scope) {
    await must(await admin("client-scopes", { name: HOSPITAL_DATA_SCOPE, protocol: "openid-connect",
      attributes: { "include.in.token.scope": "true" } }), [201, 409], `Tạo scope ${HOSPITAL_DATA_SCOPE}`);
    scope = await findScope();
  }
  if (!scope?.id) throw new Error(`Không tìm thấy scope ${HOSPITAL_DATA_SCOPE} trong Keycloak`);
  if (scope.protocol !== "openid-connect") throw new Error(`Scope ${HOSPITAL_DATA_SCOPE} phải dùng OpenID Connect`);

  const clientPath = `clients/${client.id}`;
  const defaultPath = `${clientPath}/default-client-scopes`;
  const defaults = await read(defaultPath, "Đọc scope mặc định của Hospital");
  if (defaults.some(item => item.id === scope.id)) {
    await must(await admin(`${defaultPath}/${scope.id}`, undefined, "DELETE"), [204, 404], `Gỡ ${HOSPITAL_DATA_SCOPE} khỏi scope mặc định`);
  }

  const mapper = { name: HOSPITAL_DATA_SCOPE, protocol: "openid-connect", protocolMapper: "oidc-usermodel-attribute-mapper",
    config: { "user.attribute": HOSPITAL_UNIT_ATTRIBUTE, "claim.name": HOSPITAL_UNIT_CLAIM, "jsonType.label": "String",
      "access.token.claim": "true", "introspection.token.claim": "true", multivalued: "false", "aggregate.attrs": "false" } };
  const mappersPath = `client-scopes/${scope.id}/protocol-mappers/models`;
  const mappers = await read(mappersPath, `Đọc mapper của ${HOSPITAL_DATA_SCOPE}`);
  const existing = mappers.find(item => item.name === mapper.name || item.config?.["claim.name"] === HOSPITAL_UNIT_CLAIM);
  if (!existing) {
    await must(await admin(mappersPath, mapper), [201], `Tạo mapper cho ${HOSPITAL_UNIT_CLAIM}`);
  } else if (existing.protocolMapper !== mapper.protocolMapper || existing.protocol !== mapper.protocol
    || Object.entries(mapper.config).some(([key, value]) => (existing.config?.[key] ?? "false") !== value)) {
    await must(await admin(`${mappersPath}/${existing.id}`, { ...mapper, id: existing.id, name: existing.name }, "PUT"), [204],
      `Cập nhật mapper cho ${HOSPITAL_UNIT_CLAIM}`);
  }

  // Keycloak requires a managed attribute when unmanaged user attributes are disabled.
  const profile = await read("users/profile", "Đọc cấu hình hồ sơ người dùng Keycloak");
  const profileAttributes = profile.attributes ?? [];
  const managed = profileAttributes.find(attribute => attribute.name === HOSPITAL_UNIT_ATTRIBUTE);
  if (["view", "edit"].some(action => managed?.permissions?.[action]?.join(",") !== "admin")) {
    const attribute = { ...managed, name: HOSPITAL_UNIT_ATTRIBUTE, permissions: { view: ["admin"], edit: ["admin"] } };
    const attributes = managed ? profileAttributes.map(item => item === managed ? attribute : item) : [...profileAttributes, attribute];
    await must(await admin("users/profile", { ...profile, attributes }, "PUT"), [200], `Khai báo thuộc tính ${HOSPITAL_UNIT_ATTRIBUTE}`);
  }

  const account = await read(`${clientPath}/service-account-user`, "Đọc tài khoản dịch vụ của Hospital");
  // The default DX-OS mapper reads junctura_unit. Keep it empty for the app-wide bearer.
  const { [HOSPITAL_UNIT_CLAIM]: defaultUnit, ...attributes } = account.attributes ?? {};
  const currentUnit = attributes[HOSPITAL_UNIT_ATTRIBUTE];
  if (defaultUnit !== undefined || currentUnit?.length !== 1 || currentUnit[0] !== unit) {
    attributes[HOSPITAL_UNIT_ATTRIBUTE] = [unit];
    await must(await admin(`users/${account.id}`, { ...account, attributes }, "PUT"), [204], "Đặt đơn vị cho tài khoản dịch vụ của Hospital");
  }

  const optionalPath = `${clientPath}/optional-client-scopes`;
  const optional = await read(optionalPath, "Đọc scope tùy chọn của Hospital");
  if (!optional.some(item => item.id === scope.id)) {
    await must(await admin(`${optionalPath}/${scope.id}`, undefined, "PUT"), [204], `Gắn scope tùy chọn ${HOSPITAL_DATA_SCOPE}`);
  }
}

export async function ensureApplication(stack, lib, app, owner, approver, out = OUT, domain = null) {
  const { admin, must, sql, tenant, issuer } = stack;
  const { q } = lib;
  const row = await sql(`SELECT a.app_id||'|'||a.state||'|'||coalesce(e.resource_subject,'') FROM app_private.applications a
    JOIN app_private.enrollments e ON (e.tenant_id,e.issuer,e.oauth_client_id)=(a.tenant_id,a.issuer,a.oauth_client_id)
    WHERE a.tenant_id=${q(tenant)} AND a.issuer=${q(issuer)} AND a.oauth_client_id=${q(app.clientId)};`);
  let appId, subject, clientSecret;
  if (row) {
    let state;
    [appId, state, subject] = row.split("|");
    if (state !== "active") throw new Error(`${app.clientId} exists but is ${state}; reactivate it in the Console or use another tenant`);
    const client = (await (await admin(`clients?clientId=${app.clientId}`)).json())[0];
    if (!client) throw new Error(`${app.clientId} is registered but its Keycloak client is missing`);
    clientSecret = (await (await must(await admin(`clients/${client.id}/client-secret`), [200], `Read ${app.clientId} secret`)).json()).value;
    step(`${app.displayName} already enrolled`);
  } else {
    const enrolled = await lib.enrollApplication(stack, { clientId: app.clientId, origin: app.origin, displayName: app.displayName }, owner, approver);
    appId = enrolled.app.appId; subject = enrolled.subject; clientSecret = enrolled.clientSecret;
  }
  const hospital = HOSPITAL_DEPLOYMENTS.find(item => item.app === app.name);
  if (hospital) await ensureHospitalDataScope(stack, app.clientId, hospital.unit);
  await ensureWebClient(stack, webClient(app, await stack.mappersFor(), appWebOrigins(app, domain)));
  secretFile(join(out, `${app.name}.env`), renderAppEnv(app, { baseUrl: stack.base, tenant, appId, clientSecret }));
  if (app.name === PORTAL_APP.name) {
    const config = { juncturaUrl: "", issuer, clientId: app.webClientId };
    writeFileSync(join(out, "workspace.config.json"), `${JSON.stringify(config, null, 2)}\n`);
  }
  return { appId, subject };
}

export async function ensureCapability(stack, contract, providerAppId, owner, approver) {
  const { api, must } = stack;
  const manifest = buildManifest(contract, providerAppId);
  const versions = `/v1/capabilities/${encodeURIComponent(manifest.capabilityId)}/versions`, path = `${versions}/${contract.version}`;
  let response = await api(path, owner.token);
  if (response.status === 404) response = await must(await api(versions, owner.token, manifest), [201], `Register ${contract.slug}`);
  else await must(response, [200], `Read ${contract.slug}`);
  let etag = response.headers.get("etag"), value = await response.json();
  if (value.state === "published") { step(`${contract.title} already published`); return value; }
  if (value.state !== "draft") throw new Error(`${contract.slug}@${contract.version} is ${value.state}; publish a new contract version instead`);
  step(`Validate, approve and publish ${contract.title}`);
  const validated = await must(await api(`${path}/validate`, owner.token, {}, { "If-Match": etag }), [200], `Validate ${contract.slug}`);
  etag = validated.headers.get("etag") ?? etag;
  value = { ...value, ...(await validated.json()) };
  const decision = await must(await api("/v1/approvals", approver.token, { resourceType: "capability-version",
    resourceId: `${manifest.capabilityId}@${contract.version}`, resourceDigest: value.digest, resourceRevision: value.revision,
    requesterSubject: owner.id, requesterAppId: providerAppId, decision: "approve", expiresAt: new Date(Date.now() + 120000).toISOString() }), [201], `Approve ${contract.slug}`);
  return (await must(await api(`${path}/publish`, owner.token, { approvalId: (await decision.json()).approvalId }, { "If-Match": etag }), [200], `Publish ${contract.slug}`)).json();
}

const RETIRE_REASON = "Đã có phiên bản mới thay thế; đưa bản cũ vào lưu trữ để tránh gọi nhầm";

/**
 * Retires what a newer contract version replaced: revokes the grants bound to an older version of the
 * same capability, then deprecates that older version. Run after the new version and its grants exist,
 * so a caller never has a gap. Nothing is deleted, past calls keep their history.
 */
export async function retireSuperseded(stack, published, edges, owner) {
  const { api, must } = stack;
  for (const edge of supersededGrants(edges, published)) {
    const read = await must(await api(`/v1/trust/grants/${edge.grantId}`, owner.token), [200], `Read grant ${edge.grantId}`);
    step(`Revoke superseded grant ${edge.capabilityId.split(":").pop()}@${edge.version}`);
    await must(await api(`/v1/trust/grants/${edge.grantId}/revoke`, owner.token, { reason: RETIRE_REASON }, { "If-Match": read.headers.get("etag") }), [200], `Revoke grant ${edge.grantId}`);
  }
  const newest = new Map(Object.values(published).map(item => [item.capabilityId, item.version]));
  let cursor;
  do {
    const page = await (await must(await api(`/v1/capabilities?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, owner.token), [200], "List capabilities")).json();
    for (const item of page.items) {
      if (item.state !== "published" || !newest.has(item.capabilityId) || compareVersions(item.version, newest.get(item.capabilityId)) >= 0) continue;
      const path = `/v1/capabilities/${encodeURIComponent(item.capabilityId)}/versions/${item.version}`;
      const read = await must(await api(path, owner.token), [200], `Read ${item.capabilityId}@${item.version}`);
      step(`Deprecate superseded ${item.capabilityId.split(":").pop()}@${item.version}`);
      await must(await api(`${path}/deprecate`, owner.token, { reason: RETIRE_REASON }, { "If-Match": read.headers.get("etag") }), [200], `Deprecate ${item.capabilityId}@${item.version}`);
    }
    cursor = page.nextCursor;
  } while (cursor);
}

export async function ensureGrant(stack, grant, enrolled, published, edges, owner, approver) {
  const { api, must } = stack;
  const provider = enrolled[grant.provider], consumer = enrolled[grant.consumer], capability = published[capabilityKey(grant)];
  const label = `${appByName(grant.provider).key} → ${appByName(grant.consumer).key} (${grant.slug})`;
  if (existingGrant(edges, { providerAppId: provider.appId, consumerAppId: consumer.appId, capabilityId: capability.capabilityId, version: grant.version })) {
    step(`Grant ${label} already present`); return;
  }
  step(`Grant ${label}`);
  const created = await must(await api("/v1/trust/grants", owner.token, {
    providerAppId: provider.appId, consumerAppId: consumer.appId,
    capabilities: [{ capabilityId: capability.capabilityId, version: capability.version, manifestDigest: capability.digest }],
    operations: grant.operations, permissions: capability.manifest.requiredPermissions, subjectIds: [consumer.subject],
    expiresAt: new Date(Date.now() + grant.days * 86_400_000).toISOString(), delegationAllowed: false, acceptDelegation: false,
  }), [201], `Propose grant ${label}`);
  const proposal = await created.json();
  const decision = await must(await api("/v1/approvals", approver.token, { resourceType: "grant", resourceId: proposal.grantId,
    resourceDigest: proposal.digest, resourceRevision: proposal.revision, requesterSubject: owner.id, requesterAppId: provider.appId,
    decision: "approve", expiresAt: new Date(Date.now() + 120000).toISOString() }), [201], `Approve grant ${label}`);
  await must(await api(`/v1/trust/grants/${proposal.grantId}/activate`, approver.token, { approvalId: (await decision.json()).approvalId },
    { "If-Match": created.headers.get("etag") }), [200], `Activate grant ${label}`);
}

/**
 * Creates a public web client, or adds the origins it lacks to the existing one (never
 * removes any), so a second run with --domain opens the subdomain without a new client.
 */
export async function ensureWebClient(stack, desired) {
  const { admin, must } = stack;
  const existing = (await (await admin(`clients?clientId=${encodeURIComponent(desired.clientId)}`)).json())[0];
  if (!existing) {
    await must(await admin("clients", desired), [201], `Create ${desired.clientId}`);
    step(`${desired.clientId} created`);
    return "created";
  }
  const merged = mergeWebClient(existing, desired);
  if (merged) {
    await must(await admin(`clients/${existing.id}`, merged, "PUT"), [204], `Update ${desired.clientId} origins`);
    step(`${desired.clientId} origins updated`);
  }
  // A client update does not create the missing mappers used by delegated calls and patient binding.
  const present = new Set((existing.protocolMappers ?? []).map(mapper => mapper.name));
  const missing = (desired.protocolMappers ?? []).filter(mapper =>
    (mapper.protocolMapper === "oidc-audience-mapper" || mapper.name === "subject-id") && !present.has(mapper.name));
  for (const mapper of missing) {
    await must(await admin(`clients/${existing.id}/protocol-mappers/models`, mapper), [201], `Add ${mapper.name} to ${desired.clientId}`);
    step(`${desired.clientId}: ${mapper.name} added`);
  }
  if (!merged && !missing.length) step(`${desired.clientId} already present`);
  return merged || missing.length ? "updated" : "unchanged";
}

/** The portal's public web client, with the tenant mapper of the realm. */
export async function ensurePortalClient(stack, origins = portalOrigins()) {
  return ensureWebClient(stack, portalClient(await stack.mappersFor(), origins));
}

const assignment = (item, { unit, subject, role }) =>
  item.unit === unit && item.targetType === "subject" && item.target === subject && item.role === role;

/**
 * Puts an application in the pack's deployment units without dropping the ones it
 * already has (DX-OS refuses to remove a unit that still has assignments). Only
 * sends PATCH when something is actually missing, with the current If-Match. When
 * the owning or a deployment unit is not installed in the directory, DX-OS answers
 * `404 not_found`; the run warns and skips instead of failing the rest of the setup.
 */
export async function ensureDeployment(stack, appId, owner, { ownerUnit, units }) {
  const { api, must } = stack;
  const path = `/v1/applications/${encodeURIComponent(appId)}`;
  for (let attempt = 1; ; attempt++) {
    const response = await must(await api(path, owner.token), [200], `Read application ${appId}`);
    const app = await response.json();
    const current = app.deploymentUnits;
    if (!Array.isArray(current)) throw new Error(`Application ${appId} returned no deployment units list`);
    if (app.ownerUnit === ownerUnit && units.every(unit => current.includes(unit))) return app;

    const etag = response.headers.get("etag");
    if (!etag) throw new Error(`Application ${appId} returned no ETag`);
    const deploymentUnits = mergeDeploymentUnits(current, units);
    const patched = await api(path, owner.token, { ownerUnit, deploymentUnits }, { "If-Match": etag }, "PATCH");
    if (patched.status === 412 && attempt < 3) continue;
    if (patched.status === 404 && (await patched.clone().json().catch(() => null))?.error === "not_found") {
      await must(await api(path, owner.token), [200], `Confirm application ${appId} is still accessible`);
      console.warn(`⚠ Bỏ qua gắn đơn vị cho ${appId}: kiểm tra các đơn vị trong thư mục (${[ownerUnit, ...deploymentUnits].join(", ")}) và cài pack/units.json nếu còn thiếu`);
      return null;
    }
    await must(patched, [200], `Deploy application ${appId} in ${ownerUnit}`);
    step(`Application ${appId} deployed in ${deploymentUnits.join(", ")}`);
    return patched.json();
  }
}

/**
 * Grants one member role per staff subject in a unit, skipping people who already
 * hold the exact assignment. A pending revocation answers `409 resource_conflict`
 * until the Core worker finishes; the same POST is retried with backoff (bounded).
 * A missing unit or directory member answers `404 not_found`; warn and skip.
 */
export async function ensureAssignments(stack, appId, owner, { unit, members, role, attempts = 30, delay = 500 }) {
  const { api, must } = stack;
  const path = `/v1/applications/${encodeURIComponent(appId)}/assignments`;
  const readAssignments = async () => {
    const listed = await must(await api(path, owner.token), [200], `Read assignments of ${appId}`);
    const { items } = await listed.json();
    if (!Array.isArray(items)) throw new Error(`Application ${appId} returned no assignments list`);
    return items;
  };
  let current = await readAssignments();
  let created = 0;
  for (const subject of new Set(members)) {
    const desired = { unit, subject, role };
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const existing = current.find(item => assignment(item, desired));
      if (existing?.enabled === true && existing.synchronized === true) break;
      if (existing?.enabled !== false || existing.synchronized !== false) {
        const response = await api(path, owner.token, { unit, targetType: "subject", target: subject, role });
        const error = [404, 409].includes(response.status) ? (await response.clone().json().catch(() => null))?.error : undefined;
        if (response.status === 404 && error === "not_found") {
          current = await readAssignments();
          console.warn(`⚠ Bỏ qua phân công ${role} cho ${subject}: kiểm tra đơn vị ${unit} và tư cách thành viên trong thư mục`);
          break;
        }
        if (response.status !== 409 || error !== "resource_conflict") {
          const granted = await must(response, [200], `Assign ${role} for ${subject} in ${unit}`);
          const item = await granted.json();
          if (!assignment(item, desired) || item.enabled !== true || item.synchronized !== true) {
            throw new Error(`Assignment ${role} for ${subject} in ${unit} was not confirmed`);
          }
          created++;
          step(`Assigned ${role} for ${subject} in ${unit}`);
          break;
        }
      }
      if (attempt === attempts) throw new Error(`Assign ${role} for ${subject} in ${unit} stayed in resource_conflict (409) after ${attempts} attempts`);
      await new Promise(resolve => setTimeout(resolve, delay));
      current = await readAssignments();
    }
  }
  return { created };
}

/**
 * Adds staff subjects to a directory unit when they are not members yet. Existing
 * members are left alone so their group assignments in the unit are kept.
 * The same PUT answers 409 while an earlier write still reconciles; it is retried.
 */
export async function ensureUnitMembers(stack, operator, { unit, members, attempts = 15, delay = 2000 }) {
  const { api, must } = stack;
  const base = `/v1/directory/units/${encodeURIComponent(unit)}/members`;
  const present = new Set();
  for (let cursor = null, page = 0; page < 20; page++) {
    const query = new URLSearchParams({ limit: "100", ...(cursor ? { cursor } : {}) });
    const response = await api(`${base}?${query}`, operator.token);
    if (response.status === 404) {
      console.warn(`⚠ Bỏ qua thêm thành viên: đơn vị ${unit} chưa có trong thư mục`);
      return { added: 0 };
    }
    const body = await (await must(response, [200], `Read members of ${unit}`)).json();
    for (const item of body.items ?? []) if (typeof item?.subject === "string") present.add(item.subject);
    cursor = body.nextCursor ?? null;
    if (!cursor) break;
  }
  let added = 0;
  for (const subject of new Set(members)) {
    if (present.has(subject)) continue;
    for (let attempt = 1; ; attempt++) {
      const response = await api(`${base}/${encodeURIComponent(subject)}`, operator.token, { groups: [] }, {}, "PUT");
      if (response.status === 409 && attempt < attempts) { await new Promise(resolve => setTimeout(resolve, delay)); continue; }
      await must(response, [200, 201], `Add ${subject} to ${unit}`);
      break;
    }
    added++;
    step(`Added ${subject} to directory unit ${unit}`);
  }
  return { added };
}

export async function ensureHospitalAccess(stack, enrolled, owner, accounts, subjects, operator, deployment = HOSPITAL_DEPLOYMENT) {
  const { app, ownerUnit, unit, role } = deployment;
  const members = appStaff(accounts, app).map(account => {
    const subject = subjects[account.subject];
    if (typeof subject !== "string" || !subject) throw new Error(`Missing Keycloak subject for ${account.username}`);
    return subject;
  });
  const { appId } = enrolled[app];
  if (operator) await ensureUnitMembers(stack, operator, { unit, members });
  const deployed = await ensureDeployment(stack, appId, owner, { ownerUnit, units: [unit] });
  if (deployed) await ensureAssignments(stack, appId, owner, { unit, members, role });
}

export async function ensureDemoConsents(request) {
  const { options } = await request("/api/options");
  const planned = plannedConsentOptions(options);
  let { consents } = await request("/api/consents");
  const active = ({ option, purposes }) => consents.some(item => item.state === "active" &&
    (item.optionId === option.id || (option.consumerAppId && option.capabilityId &&
      item.consumerAppId === option.consumerAppId && item.capabilityId === option.capabilityId &&
      (!option.unit || item.unit === option.unit))) &&
    purposes.every(purpose => item.purposes?.includes(purpose)));
  for (const choice of planned) {
    if (active(choice)) continue;
    const response = await request("/api/consents", {
      optionId: choice.option.id, days: 90, purposes: choice.purposes,
    });
    if (response.status === 409) {
      ({ consents } = await request("/api/consents"));
      if (active(choice)) continue;
    }
    if (response.status !== 201) throw new Error(`Cấp đồng thuận ${choice.option.id}: HTTP ${response.status}`);
  }
  return planned.length;
}

async function setupConsents(options, names, local) {
  guardOutDir(names.outDir, options.tenant);
  const myHealth = appByName("junctura-myhealth");
  const config = readEnv(join(names.outDir, `${myHealth.name}.env`));
  const password = local.DEMO_PASSWORD ?? readEnv(join(names.outDir, "accounts.env")).DEMO_PASSWORD;
  if (config.JUNCTURA_TENANT !== options.tenant || !config.JUNCTURA_ISSUER || !password) {
    throw new Error("Chạy demo:setup cho cùng tenant trước khi cấp đồng thuận.");
  }
  const origin = options.domain ? publicOrigin(myHealth.key, options.domain) : `http://127.0.0.1:${myHealth.webPort}`;
  for (const username of DEMO_CONSENTS.patients) {
    const token = await webToken(config.JUNCTURA_ISSUER, {
      clientId: myHealth.webClientId, username: names.username({ username }), password, redirectUri: `${origin}/callback`,
    });
    const count = await ensureDemoConsents(async (path, body) => {
      const headers = { authorization: `Bearer ${token}` };
      if (body) headers["content-type"] = "application/json";
      const response = await fetch(new URL(path, origin), { method: body ? "POST" : "GET", headers,
        body: body && JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(30_000) });
      if (body) return response;
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    });
    step(`${username}: ${count} lựa chọn đồng thuận đang có hiệu lực`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) { console.log(`Usage: npm run demo:setup [-- --tenant ${DEFAULT_TENANT}] [--isolated] [--domain junctura.studio] [--dry-run | --consents]\nSee demo/README.md.`); return; }
  const names = namesFor(options);
  if (options.dryRun) {
    console.log(JSON.stringify({ tenant: options.tenant, apps: APPS.map(app => scopedApp(app, names)),
      deployments: HOSPITAL_DEPLOYMENTS, grants: planGrants(), consents: DEMO_CONSENTS }, null, 2));
    return;
  }
  const local = { ...readEnv(join(ROOT, ".env")), ...process.env };
  if (options.consents) {
    await setupConsents(options, names, local);
    return;
  }
  const dxos = resolveDxos(local);
  for (const [key, value] of Object.entries(readEnv(join(dxos.directory, ".env")))) process.env[key] ??= value;
  mkdirSync(names.outDir, { recursive: true, mode: 0o700 });
  // Before anything is written to Keycloak or the database: refuse to mix tenants.
  guardOutDir(names.outDir, options.tenant);
  const password = demoPassword(local, join(names.outDir, "accounts.env"));

  // The operator helper talks to the stack's own database container, so run from its directory.
  process.chdir(dxos.directory);
  const lib = await import(pathToFileURL(dxos.helper).href);
  const stack = await lib.connectDemoStack({ tenant: options.tenant });
  await stack.ensureManagementClient();
  step("Demo owner and independent approver");
  const owner = await stack.human("owner", lib.OWNER_PERMISSIONS);
  const approver = await stack.human("approver", lib.APPROVER_PERMISSIONS);

  const accounts = loadData("accounts.json").users;
  step(`Demo accounts (${accounts.length})`);
  const { subjects, created } = await ensureAccounts(stack, accounts, password, names);
  await ensurePatientBindings(stack, lib.q, accounts, subjects);
  step("Verified subjects for the demo patient accounts");
  const moved = Object.entries(subjects).filter(([seeded, actual]) => seeded !== actual).length;
  writeFileSync(join(names.outDir, "subjects.json"), `${JSON.stringify(subjects, null, 2)}\n`);
  // The health administrator reviews grants and emergency access in the Console.
  const administrator = accounts.find(account => account.role === "health-admin");
  await stack.sql(`INSERT INTO app_private.principals(tenant_id,issuer,subject,management_client,permissions)
    VALUES(${lib.q(options.tenant)},${lib.q(stack.issuer)},${lib.q(subjects[administrator.subject])},${lib.q(CONSOLE_CLIENT)},ARRAY[${lib.APPROVER_PERMISSIONS.map(lib.q).join(",")}]::text[])
    ON CONFLICT (tenant_id,issuer,subject,management_client) DO UPDATE SET permissions=EXCLUDED.permissions, enabled=true;`);
  // Staff accounts open the signed-in workspace of the portal (patients never do there):
  // one principal per staff account on the portal's web client, audit.read only.
  for (const principal of staffPrincipals(accounts)) {
    await stack.sql(`INSERT INTO app_private.principals(tenant_id,issuer,subject,management_client,permissions)
      VALUES(${lib.q(options.tenant)},${lib.q(stack.issuer)},${lib.q(subjects[principal.subject])},${lib.q(principal.managementClient)},ARRAY[${principal.permissions.map(lib.q).join(",")}]::text[])
      ON CONFLICT (tenant_id,issuer,subject,management_client) DO UPDATE SET permissions=EXCLUDED.permissions, enabled=true;`);
  }

  const apps = APPS.map(app => scopedApp(app, names));
  const enrolled = {};
  for (const app of apps) enrolled[app.name] = await ensureApplication(stack, lib, app, owner, approver, names.outDir, options.domain);
  // Containers get the directory of public app IDs and demo subject mappings, with their own credentials supplied separately.
  const appDirectory = join(names.outDir, "app-ids", "demo");
  mkdirSync(appDirectory, { recursive: true, mode: 0o755 });
  for (const [app, { appId }] of Object.entries(enrolled)) {
    writeFileSync(join(appDirectory, `${app}.env`), `JUNCTURA_APP_ID=${appId}\n`, { mode: 0o644 });
  }
  writeFileSync(join(appDirectory, "subjects.json"), `${JSON.stringify(subjects, null, 2)}\n`, { mode: 0o644 });
  // Hospital calls DX-OS on behalf of its physicians: delegated token exchange needs
  // the app in a deployment unit and each physician assigned a role there.
  // Assignments target directory members only; a separate principal holds directory.write.
  const directoryOperator = await stack.human("directory", ["directory.write"]);
  for (const deployment of HOSPITAL_DEPLOYMENTS) {
    step(`${appByName(deployment.app).displayName}: deployment unit and staff assignments`);
    await ensureHospitalAccess(stack, enrolled, owner, accounts, subjects, directoryOperator, deployment);
  }
  // The portal signs staff in with the realm but is not a Junctura application.
  step(PORTAL.displayName);
  await ensurePortalClient(stack, portalOrigins(options.domain));
  // The portal's backend is a real Junctura application (its own backend client)
  // that stores notice-board entries, notes and attachments through /v2/data and
  // /v2/objects. It reuses the portal web client, publishes no capability and
  // needs no grant; the web client of the portal stays untouched.
  step(`${PORTAL_APP.displayName} (backend)`);
  try {
    enrolled[PORTAL_APP.name] = await ensureApplication(stack, lib, { ...PORTAL_APP, clientId: names.clientId(PORTAL_APP), origin: portalAppOrigin(names.isolated ? names.tenant : undefined) }, owner, approver, names.outDir, options.domain);
  } catch (error) {
    if (!/is revoked/.test(error.message)) throw error;
    console.warn(`⚠ Bỏ qua ${PORTAL_APP.displayName} (backend): ${error.message}`);
  }
  const published = {};
  for (const contract of DEMO_CONTRACTS) published[capabilityKey(contract)] = await ensureCapability(stack, contract, enrolled[contract.provider].appId, owner, approver);
  const graph = await (await stack.must(await stack.api("/v1/trust/graph", approver.token), [200], "Read trust graph")).json();
  for (const grant of planGrants()) await ensureGrant(stack, grant, enrolled, published, graph.edges, owner, approver);
  const latest = await (await stack.must(await stack.api("/v1/trust/graph", approver.token), [200], "Read trust graph")).json();
  await retireSuperseded(stack, published, latest.edges, owner);

  console.log(`\n✔ Junctura Health demo is ready on ${stack.base} (${options.tenant}${names.isolated ? ", isolated" : ""}).`);
  console.log(`  Accounts: ${accounts.length} (${created} new). Shared password: ${local.DEMO_PASSWORD ? "DEMO_PASSWORD from your environment" : join(names.outDir, "accounts.env")}`);
  console.log(`  Application credentials: ${join(names.outDir, "<app>.env")} (private)`);
  console.log(`  Portal: ${options.domain ? publicOrigin(PORTAL.key, options.domain) : `http://localhost:${PORTAL.webPort}`} - sign in with a demo staff account (config: portal/public/config.json)`);
  console.log("  When MyHealth is running: rerun with --consents and the same tenant, isolation and domain options.");
  console.log(`  Subjects: ${join(names.outDir, "subjects.json")}${moved ? ` - ${moved} differ from the seed; load data with withSubjects()` : " - identical to the seed"}`);
  console.log("\n  To let Junctura call the provider applications, in the Junctura DX-OS directory:");
  console.log(`    npm run provider:pki -- ${providers().map(app => app.key).join(" ")}`);
  console.log(`    add to .env:  C4A_ENABLED=true`);
  console.log(`                  C4A_INTERNAL_PROVIDER_ORIGINS=${JSON.stringify(internalOrigins(undefined, providers().map(app => scopedApp(app, names))))}`);
  if (names.isolated) console.log(`  Isolated tenant: provider hosts carry the tenant (${apps.map(app => app.providerHost).join(", ")}); make sure the provider PKI issues a certificate for each of them.`);
  console.log("    docker compose -f compose.yaml -f compose.providers.yaml up -d core");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    const offline = error.cause && error.message === "fetch failed";
    console.error(`✖ ${offline ? 'Cannot reach Junctura: start it with "npm run local:up" in the Junctura DX-OS directory' : error.message}`);
    process.exitCode = 1;
  });
}
