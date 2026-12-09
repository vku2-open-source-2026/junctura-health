// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
// What the demo environment consists of, derived from the shared contracts and the
// synthetic accounts. Pure data and functions (no network, no files) so the plan is
// testable; demo/setup.mjs applies it to a running Junctura stack.
import { CONTRACTS } from "../contracts/index.mjs";

// The portal also imports the app catalog from this module in the browser.
const paths = globalThis.process?.getBuiltinModule?.("node:path");
const urls = globalThis.process?.getBuiltinModule?.("node:url");
export const ROOT = urls && paths.resolve(urls.fileURLToPath(new URL("..", import.meta.url)));

export const DEFAULT_TENANT = "production";
export const PROVIDER_PORT = 8443;
const TENANT = /^[a-z][a-z0-9-]{0,62}$/;
export const GRANT_DAYS = 90;
const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const LOGOUT_URIS = "post.logout.redirect.uris";

// One Junctura application per repository. `clientId` is the backend (service
// account) client, `webClientId` the public PKCE client its browser UI signs in with.
export const APPS = Object.freeze([
  { name: "junctura-clinic", key: "clinic", displayName: "Trạm Y tế phường Hòa Khánh Bắc", webPort: 5181 },
  { name: "junctura-hospital", key: "hospital", displayName: "Bệnh viện A", webPort: 5182 },
  { name: "junctura-myhealth", key: "myhealth", displayName: "Sổ sức khỏe của tôi", webPort: 5183 },
  { name: "junctura-pharmacy", key: "pharmacy", displayName: "Nhà thuốc", webPort: 5184 },
  { name: "junctura-insurance", key: "insurance", displayName: "Bảo hiểm y tế", webPort: 5185 },
  { name: "junctura-hospital-b", key: "hospital-b", displayName: "Bệnh viện B", webPort: 5186, apiPort: 5196, providerPort: 8447 },
].map(app => Object.freeze({ providerPort: PROVIDER_PORT, ...app, clientId: `health-${app.key}`, webClientId: `health-${app.key}-web`,
  providerHost: `${app.key}.provider.internal`, origin: `https://${app.key}.provider.internal:${app.providerPort ?? PROVIDER_PORT}` })));

export const appByName = name => {
  const app = APPS.find(item => item.name === name);
  if (!app) throw new RangeError(`Unknown application ${name}`);
  return app;
};

// The retired public portal from when Layer 2 lived in this repository (PKCE, no application
// enrollment and no backend client). Layer 2 is now Junctura Workspace; this entry stays for
// the legacy portal and demo history. Patients use the MyHealth app instead.
export const PORTAL = Object.freeze({
  name: "junctura-health-portal", key: "health", displayName: "Cổng Junctura Health", webClientId: "health-portal-web", webPort: 5180,
});

/**
 * Backend of the portal: a real Junctura application (not one of the five Layer 3 apps)
 * that keeps notices, case notes and attachments in `/v2/data` and `/v2/objects`.
 * Its own backend client `health-portal-backend`; the web client stays `health-portal-web`.
 * It publishes no capability and receives no grant.
 */
export const PORTAL_APP = Object.freeze({ ...PORTAL, clientId: "health-portal-backend" });

/**
 * Provider origin the portal backend is enrolled with. Junctura only accepts an HTTPS origin
 * with a dotted host, and the portal provides no capability, so it gets an internal name like
 * the provider apps, whatever the domain. With a tenant argument (an isolated run) the tenant
 * goes into the host, e.g. https://health-portal-demo.provider.internal:8443.
 */
export const portalAppOrigin = tenant => `https://${PORTAL.key}-portal${tenant ? `-${tenant}` : ""}.provider.internal:${PROVIDER_PORT}`;

/**
 * Names and paths of one demo run. Default (no --isolated): the shared directory,
 * the plain usernames and the plain client ids, exactly as before. With --isolated
 * and a tenant, everything the second tenant writes lives under
 * `.junctura/demo/<tenant>/`, human usernames are prefixed with the tenant and the
 * backend clients get a `-<tenant>` suffix, so nothing of the first tenant is
 * touched. `root` is only a parameter for the tests.
 */
export function namesFor({ tenant, isolated = false, root = ROOT } = {}) {
  if (isolated && !tenant) throw new Error("--isolated bắt buộc kèm --tenant <t> (vd --tenant demo)");
  if (tenant !== undefined && !TENANT.test(tenant)) throw new Error("Invalid --tenant");
  return {
    tenant, isolated,
    outDir: paths.join(root, ".junctura", "demo", ...(isolated ? [tenant] : [])),
    username: account => isolated ? `${tenant}.${account.username}` : account.username,
    clientId: app => isolated ? `${app.clientId}-${tenant}` : app.clientId,
  };
}

/**
 * Application view of one run: without --isolated the application stays untouched;
 * with --isolated the backend client and the provider host carry the tenant
 * (`health-clinic-demo`, `clinic-demo.provider.internal`). The provider origin
 * identifies one running application instance, so the same host in two tenants
 * would be ambiguous; the public PKCE web client stays shared between tenants.
 */
export function scopedApp(app, names) {
  if (!names.isolated) return app;
  return { ...app, clientId: `${app.clientId}-${names.tenant}`,
    providerHost: `${app.key}-${names.tenant}.provider.internal`,
    origin: `https://${app.key}-${names.tenant}.provider.internal:${app.providerPort}` };
}

/** Public HTTPS origin of a browser app on its own subdomain, e.g. https://clinic.junctura.studio. */
export const publicOrigin = (key, domain) => `https://${key}.${domain}`;

const localOrigins = port => [`http://localhost:${port}`, `http://127.0.0.1:${port}`];

/** Browser origins of an application's web client: its local port, plus its subdomain when a domain is given. */
export const appWebOrigins = (app, domain) => [...localOrigins(app.webPort), ...(domain ? [publicOrigin(app.key, domain)] : [])];

/** Browser origins of the portal: its local port, plus health.<domain> when a domain is given. */
export const portalOrigins = domain => appWebOrigins(PORTAL, domain);

function publicWebClient({ clientId, name }, protocolMappers, origins) {
  const bases = origins.map(origin => origin.replace(/\/+$/, ""));
  return {
    clientId, name, enabled: true, protocol: "openid-connect", publicClient: true,
    // The public origin when there is one: Keycloak links back to it from its error page.
    baseUrl: `${bases.at(-1)}/`,
    standardFlowEnabled: true, directAccessGrantsEnabled: false, redirectUris: bases.map(base => `${base}/*`), webOrigins: bases,
    attributes: { "pkce.code.challenge.method": "S256", [LOGOUT_URIS]: bases.map(base => `${base}/*`).join("##") },
    protocolMappers,
  };
}

/** Applications that publish at least one capability, in a stable order. */
export const providers = (contracts = DEMO_CONTRACTS) => APPS.filter(app => contracts.some(c => c.provider === app.name));

/**
 * Where the Hospital application is deployed in the directory units installed by the
 * pack (`pack/units.json`): the health authority owns it, the hospital unit carries the
 * staff assignments that delegated token exchange checks. Editor lets a physician read
 * and write records inside that unit.
 */
export const HOSPITAL_DEPLOYMENT = Object.freeze({
  app: "junctura-hospital",
  ownerUnit: "so-y-te-x",
  unit: "benh-vien-a",
  role: "editor",
});
export const HOSPITAL_DEPLOYMENTS = Object.freeze([
  HOSPITAL_DEPLOYMENT,
  Object.freeze({ ...HOSPITAL_DEPLOYMENT, app: "junctura-hospital-b", unit: "benh-vien-b" }),
]);
const [HOSPITAL_A, HOSPITAL_B] = HOSPITAL_DEPLOYMENTS.map(({ app }) => app);

export const DEMO_CONTRACTS = Object.freeze(CONTRACTS.flatMap(contract => {
  switch (contract.slug) {
    case "transfer-summary":
      return [
        { ...contract, consumers: [HOSPITAL_B] },
        { ...contract, provider: HOSPITAL_B, consumers: [HOSPITAL_A] },
      ];
    case "prescription-verify":
    case "prescription-dispensed":
      return [contract, { ...contract, provider: HOSPITAL_B }];
    case "allergy-list":
    case "referral-summary":
      return [{ ...contract, consumers: [...contract.consumers, HOSPITAL_B] }];
    default:
      return [contract];
  }
}));
export const capabilityKey = ({ provider, slug }) => `${provider}:${slug}`;
export const HOSPITAL_DATA_SCOPE = "hospital-data-unit";
export const HOSPITAL_UNIT_CLAIM = "junctura_unit";

/** Staff accounts seeded for one application; patients never get application access. */
export const appStaff = (accounts, app) => accounts.filter(account => account.app === app && account.role !== "patient");

/**
 * Deployment units of an application: the existing ones plus the requested ones,
 * never removed (DX-OS refuses to drop a unit that still has assignments), sorted
 * and de-duplicated so a repeated run converges.
 */
export function mergeDeploymentUnits(existing, units) {
  const values = [...(Array.isArray(existing) ? existing : []), ...(Array.isArray(units) ? units : [])]
    .filter(unit => typeof unit === "string" && unit);
  return [...new Set(values)].sort();
}

/** One grant per (capability, consumer) pair of the contracts. */
export function planGrants(contracts = DEMO_CONTRACTS) {
  return contracts.flatMap(contract => contract.consumers.map(consumer => ({
    slug: contract.slug, version: contract.version, provider: contract.provider, consumer, operations: ["discover", "invoke"], days: GRANT_DAYS,
  })));
}

/** Exact origins Core must allow as internal providers (C4A_INTERNAL_PROVIDER_ORIGINS). */
export const internalOrigins = (contracts = DEMO_CONTRACTS, apps = providers(contracts)) => apps.map(app => app.origin);

/** Public PKCE Keycloak client of an application's browser UI, for the given origins. */
/**
 * Puts the application's backend client in the access token audience of its browser
 * client, so DX-OS accepts the browser login for delegated calls by that backend.
 */
export const audienceMapper = clientId => ({
  name: `audience-${clientId}`, protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", consentRequired: false,
  config: { "included.client.audience": clientId, "access.token.claim": "true", "id.token.claim": "false", "introspection.token.claim": "true" },
});

export const webClient = (app, protocolMappers, origins = appWebOrigins(app)) =>
  publicWebClient({ clientId: app.webClientId, name: `${app.displayName} (web)` }, [...protocolMappers, audienceMapper(app.clientId)], origins);

/** Public PKCE Keycloak client of the portal, for the given browser origins. */
export const portalClient = (protocolMappers, origins = portalOrigins()) =>
  publicWebClient({ clientId: PORTAL.webClientId, name: `${PORTAL.displayName} (web)` }, protocolMappers, origins);

/**
 * One portal principal per staff account (every role except patient): the desk reads
 * the audit trail through the portal's web client, so it needs `audit.read` there.
 * Patients never sign in to the portal and get no principal.
 */
export function staffPrincipals(accounts) {
  return accounts.filter(account => account.role !== "patient").map(account => ({
    username: account.username,
    subject: account.subject,
    managementClient: PORTAL.webClientId,
    permissions: ["audit.read"],
  }));
}

/**
 * Adds the redirect URIs, web origins and post-logout URIs of `desired` that an existing
 * Keycloak client lacks, and never removes any (other environments may still use them).
 * Returns the updated representation, or null when nothing is missing.
 */
export function mergeWebClient(existing, desired) {
  const logout = client => String(client.attributes?.[LOGOUT_URIS] ?? "").split("##").filter(Boolean);
  let changed = false;
  const union = (have = [], want = []) => {
    const out = [...have];
    for (const value of want) if (!out.includes(value)) { out.push(value); changed = true; }
    return out;
  };
  const redirectUris = union(existing.redirectUris, desired.redirectUris);
  const webOrigins = union(existing.webOrigins, desired.webOrigins);
  const logoutUris = union(logout(existing), logout(desired));
  const baseUrl = existing.baseUrl || desired.baseUrl;
  if (baseUrl !== existing.baseUrl) changed = true;
  // A client left over from another tenant run keeps that tenant in its hardcoded claim.
  const protocolMappers = (existing.protocolMappers ?? []).map(mapper => {
    const want = desired.protocolMappers?.find(item => item.name === mapper.name)?.config?.["claim.value"];
    if (want === undefined || mapper.config?.["claim.value"] === want) return mapper;
    changed = true;
    return { ...mapper, config: { ...mapper.config, "claim.value": want } };
  });
  if (!changed) return null;
  return { ...existing, ...(baseUrl ? { baseUrl } : {}), redirectUris, webOrigins, protocolMappers, attributes: { ...existing.attributes, [LOGOUT_URIS]: logoutUris.join("##") } };
}

// "BS. Phạm Minh Quang" -> first name "Quang", last name "BS. Phạm Minh" (Vietnamese order).
export function splitName(displayName) {
  const parts = displayName.trim().split(/\s+/);
  return parts.length === 1 ? { firstName: parts[0], lastName: parts[0] } : { firstName: parts.at(-1), lastName: parts.slice(0, -1).join(" ") };
}

/** Keycloak user representation for one synthetic account. By default it asks for the
 * seeded subject as the Keycloak user id; an isolated run lets Keycloak issue a fresh
 * id for the tenant-prefixed username (`fixedId: false`) so realm-wide ids never clash. */
export function userRepresentation(account, tenant, password, { fixedId = true, username = account.username } = {}) {
  return {
    ...(fixedId ? { id: account.subject } : {}),
    username, enabled: true, emailVerified: true,
    email: `${username}@junctura.invalid`, ...splitName(account.displayName),
    attributes: { tenant_id: [tenant] },
    credentials: [{ type: "password", value: password, temporary: false }],
  };
}

const line = (key, value) => {
  if (/[\r\n]/.test(String(value))) throw new TypeError(`${key} must be a single line`);
  return `${key}=${value}`;
};

/** Private environment file of one application (written under .junctura/demo/, never committed). */
export function renderAppEnv(app, { baseUrl, tenant, appId, clientSecret }) {
  const hospital = HOSPITAL_DEPLOYMENTS.find(({ app: name }) => name === app.name);
  return [
    `# ${app.name}: Junctura credentials for the local demo. Private - never commit or ship to a browser.`,
    line("JUNCTURA_URL", baseUrl),
    line("JUNCTURA_TENANT", tenant),
    ...(hospital ? [line("JUNCTURA_UNIT", hospital.unit)] : []),
    line("JUNCTURA_APP_ID", appId),
    line("JUNCTURA_APP_CLIENT_ID", app.clientId),
    line("JUNCTURA_APP_CLIENT_SECRET", clientSecret),
    line("JUNCTURA_WEB_CLIENT_ID", app.webClientId),
    ...(app.name === PORTAL_APP.name ? [line("OIDC_WEB_CLIENT_ID", app.webClientId)] : []),
    line("JUNCTURA_ISSUER", `${baseUrl}/identity/realms/junctura`),
    ...(app.webPort === undefined ? [] : [line("WEB_PORT", app.webPort)]),
    ...(app.apiPort === undefined ? [] : [line("API_PORT", app.apiPort)]),
    ...(app.providerHost === undefined ? [] : [line("PROVIDER_HOST", app.providerHost), line("PROVIDER_PORT", app.providerPort)]),
    "",
  ].join("\n");
}

/** Minimal KEY=VALUE reader (comments and blank lines ignored, optional quotes). */
export function parseEnv(text) {
  const values = {};
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || raw.trimStart().startsWith("#")) continue;
    values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return values;
}

export function parseArgs(argv) {
  const options = { tenant: DEFAULT_TENANT, domain: null, isolated: false, help: false };
  let tenantGiven = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--tenant") { options.tenant = argv[++i]; tenantGiven = true; }
    else if (arg === "--domain") options.domain = argv[++i];
    else if (arg === "--consents") options.consents = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--isolated") options.isolated = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error(`Unknown argument ${arg}`);
  }
  if (options.isolated && !tenantGiven) throw new Error("--isolated bắt buộc kèm --tenant <t> (vd --tenant demo)");
  if (!TENANT.test(options.tenant ?? "")) throw new Error("Invalid --tenant");
  if (options.domain !== null && !DOMAIN.test(options.domain ?? "")) throw new Error("Invalid --domain (expected a host name such as junctura.studio)");
  return options;
}

/** Orders two `major.minor.patch` strings: negative when `a` is older than `b`. */
export const compareVersions = (a, b) => {
  const [x, y] = [a, b].map(value => value.split(".").map(Number));
  return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]);
};

/**
 * Grants still pending or active for a capability version that a newer published version replaced.
 * `published` maps a provider and contract slug to the version the demo just ensured.
 */
export const supersededGrants = (edges, published) => edges.filter(edge => ["active", "pending"].includes(edge.state) &&
  Object.values(published).some(item => item.capabilityId === edge.capabilityId && compareVersions(edge.version, item.version) < 0));

/** A grant is already in place when the trust graph shows it pending or active. */
export const existingGrant = (edges, { providerAppId, consumerAppId, capabilityId, version }) => edges.find(edge =>
  edge.providerAppId === providerAppId && edge.consumerAppId === consumerAppId && edge.capabilityId === capabilityId &&
  edge.version === version && ["active", "pending"].includes(edge.state));
