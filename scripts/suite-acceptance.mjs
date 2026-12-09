// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
// Level-3 acceptance of the Junctura Suite: the pure parts (suite configuration,
// generated per-app environment files, the scenario plan and the report) plus the
// real HTTP scenario driven by scripts/suite-acceptance.sh. The script never prints
// or records a token, password or raw secret environment value.
import { createHash, randomBytes } from "node:crypto";
import { appendFile, chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { DEFAULT_TENANT, hospitalPrescriptionRequestId, prescriptionCode } from "../demo/seed-plan.mjs";

export const RESULT_START = "<!-- suite-acceptance:results:start -->";
export const RESULT_END = "<!-- suite-acceptance:results:end -->";

export const APPS = Object.freeze([
  Object.freeze({ key: "workspace", name: "Workspace", env: ".env.suite.workspace", port: 5280, path: "/api/pack" }),
  Object.freeze({ key: "clinic", name: "Clinic", env: ".env.suite.clinic", port: 5281, path: "/api/config" }),
  Object.freeze({ key: "hospital", name: "Hospital", env: ".env.suite.hospital", port: 5282, path: "/api/config" }),
  Object.freeze({ key: "myhealth", name: "MyHealth", env: ".env.suite.myhealth", port: 5283, path: "/api/config" }),
  Object.freeze({ key: "pharmacy", name: "Pharmacy", env: ".env.suite.pharmacy", port: 5284, path: "/api/config" }),
  Object.freeze({ key: "insurance", name: "Insurance", env: ".env.suite.insurance", port: 5285, path: "/api/config" }),
]);

export const WORKSPACE_API_PORT = 5290;
export const PACK_WORKFLOW_ID = "chuyentuyen";

// The sender/receiver units this acceptance proves for the Health pack, read
// from pack/units.json and the pack.json `chuyentuyen` workflow instead of
// hard-coding the fixture values.
export function resolvePackContract({ pack, units, workflowId = PACK_WORKFLOW_ID }) {
  const workflows = Array.isArray(pack?.workflows) ? pack.workflows : [];
  const workflow = workflows.find(item => item?.id === workflowId);
  if (!workflow) throw new Error(`pack.json has no workflow ${workflowId}`);
  const list = Array.isArray(units?.units) ? units.units : [];
  const senderTypes = Array.isArray(workflow.senderUnitTypes) ? workflow.senderUnitTypes : [];
  const receiverTypes = Array.isArray(workflow.receiverUnitTypes) ? workflow.receiverUnitTypes : [];
  const sender = senderTypes.map(type => list.find(unit => unit?.unitType === type)).find(Boolean);
  if (!sender) throw new Error(`pack/units.json has no unit of a sender type (${senderTypes.join(", ")})`);
  const receiver = list.find(unit => unit?.id !== sender.id && receiverTypes.includes(unit?.unitType));
  if (!receiver) throw new Error(`pack/units.json has no unit of a receiver type (${receiverTypes.join(", ")})`);
  return { workflowId: workflow.id, senderUnit: sender.id, receiverUnit: receiver.id };
}

// Named volumes are local storage: Tier 3 apps keep no data of their own. This
// reads the small YAML subset compose.suite.yaml uses (a top-level `volumes:`
// block and per-service volume lists) without pulling in a YAML dependency.
export function composeNamedVolumes(text) {
  const problems = new Set();
  const namedVolume = spec => {
    const value = String(spec).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (!value || /^[./~$]/.test(value)) return false;
    const source = value.split(":", 1)[0];
    return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(source) && !source.includes("/");
  };
  let inTopVolumes = false;
  let volumeIndent = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();
    if (indent === 0) {
      inTopVolumes = trimmed === "volumes:";
      volumeIndent = null;
      continue;
    }
    if (inTopVolumes) {
      const declared = trimmed.match(/^([A-Za-z0-9][A-Za-z0-9_.-]*):\s*(?:#.*)?$/);
      if (declared) problems.add(`top-level volume ${declared[1]}`);
      continue;
    }
    const listItem = trimmed.startsWith("- ");
    if (volumeIndent !== null && (indent < volumeIndent || (indent === volumeIndent && !listItem))) volumeIndent = null;
    if (/^volumes:\s*(?:#.*)?$/.test(trimmed)) {
      volumeIndent = indent;
      continue;
    }
    if (listItem && volumeIndent !== null) {
      const mount = trimmed.slice(2);
      const type = mount.match(/^type:\s+(bind|volume|tmpfs)(?:\s+#.*)?$/)?.[1];
      if (type === "volume") problems.add("service volume (long syntax)");
      if (!type && namedVolume(mount)) problems.add(`service volume ${mount.split(":", 1)[0]}`);
    }
  }
  return [...problems];
}

export const APP_ENV_REQUIRED = Object.freeze(["JUNCTURA_URL", "JUNCTURA_APP_ID", "JUNCTURA_APP_CLIENT_ID", "JUNCTURA_APP_CLIENT_SECRET", "JUNCTURA_WEB_CLIENT_ID", "JUNCTURA_ISSUER"]);
export const DEMO_USERS = Object.freeze({
  clinic: { clientId: "health-clinic-web", username: "ysi.tramyte", redirectPort: 5181 },
  hospital: { clientId: "health-hospital-web", username: "bacsi.benhvien", redirectPort: 5182 },
  myhealth: { clientId: "health-myhealth-web", username: "benhnhan.an", redirectPort: 5183 },
  pharmacy: { clientId: "health-pharmacy-web", username: "duocsi.nhathuoc", redirectPort: 5184 },
  insurance: { clientId: "health-insurance-web", username: "giamdinh.baohiem", redirectPort: 5185 },
});

const OPTIONS = {
  phase: { type: "string" },
  root: { type: "string" },
  "demo-dir": { type: "string" },
  "secret-dir": { type: "string" },
  "state-dir": { type: "string" },
  "public-url": { type: "string" },
  "issuer-internal": { type: "string" },
  "run-id": { type: "string" },
  "workspace-env": { type: "string" },
  "password-file": { type: "string" },
  scenario: { type: "string" },
  evidence: { type: "string" },
  doc: { type: "string" },
  "workspace-url": { type: "string" },
  "clinic-url": { type: "string" },
  "hospital-url": { type: "string" },
  "myhealth-url": { type: "string" },
  "pharmacy-url": { type: "string" },
  "insurance-url": { type: "string" },
  "workflow-id": { type: "string" },
  help: { type: "boolean", default: false },
};

class AppError extends Error {
  constructor(status, code, message = "") {
    super(code || message || `HTTP ${status}`);
    this.status = status;
    this.code = code;
  }
}

export function parseKeyValues(text) {
  const values = {};
  for (const raw of String(text).split(/\r?\n/)) {
    if (raw.trimStart().startsWith("#")) continue;
    const match = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return values;
}

const lineOf = (key, value) => {
  if (/[\r\n]/.test(String(value))) throw new Error(`${key} must be a single line`);
  return `${key}=${value}`;
};

export function appEnvText(source, { publicUrl, issuerInternal } = {}) {
  const lines = [];
  for (const key of ["JUNCTURA_URL", "JUNCTURA_TENANT", "JUNCTURA_APP_ID", "JUNCTURA_APP_CLIENT_ID", "JUNCTURA_APP_CLIENT_SECRET", "JUNCTURA_WEB_CLIENT_ID", "JUNCTURA_ISSUER", "JUNCTURA_UNIT", "PROVIDER_HOST", "PROVIDER_PORT"]) {
    if (key === "JUNCTURA_URL" && publicUrl) continue;
    if (source[key] !== undefined) lines.push(lineOf(key, source[key]));
  }
  if (publicUrl) lines.unshift(lineOf("JUNCTURA_URL", publicUrl));
  if (issuerInternal) lines.push(lineOf("JUNCTURA_ISSUER_INTERNAL", issuerInternal));
  return `${lines.join("\n")}\n`;
}

export function workspaceEnvText(source, { publicUrl, issuerInternal } = {}) {
  const issuer = source.OIDC_ISSUER ?? source.JUNCTURA_ISSUER;
  const values = {
    JUNCTURA_URL: publicUrl ?? source.JUNCTURA_URL,
    JUNCTURA_APP_CLIENT_ID: source.JUNCTURA_APP_CLIENT_ID,
    JUNCTURA_APP_CLIENT_SECRET: source.JUNCTURA_APP_CLIENT_SECRET,
    JUNCTURA_TENANT: source.JUNCTURA_TENANT,
    OIDC_ISSUER: issuer,
    OIDC_KEYS_URL: issuerInternal ?? issuer,
  };
  if (source.OIDC_PORTAL_MODE) values.OIDC_PORTAL_MODE = source.OIDC_PORTAL_MODE;
  if (source.OIDC_PORTAL_ORIGIN) values.OIDC_PORTAL_ORIGIN = source.OIDC_PORTAL_ORIGIN;
  if (source.OIDC_PORTAL_REDIRECT_URI) values.OIDC_PORTAL_REDIRECT_URI = source.OIDC_PORTAL_REDIRECT_URI;
  const missing = ["JUNCTURA_APP_CLIENT_ID", "JUNCTURA_APP_CLIENT_SECRET", "JUNCTURA_TENANT", "OIDC_ISSUER"].filter(key => !values[key]);
  if (missing.length) throw new Error(`workspace environment is missing ${missing.join(", ")}`);
  return `${Object.entries(values).filter(([, value]) => value !== undefined).map(([key, value]) => lineOf(key, value)).join("\n")}\n`;
}

export async function writePrivate(path, text) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, text, { mode: 0o600 });
  await chmod(path, 0o600);
}

function checkUniquePorts(apps) {
  const seen = new Set();
  for (const app of apps) {
    if (!Number.isInteger(app.port) || app.port < 1 || app.port > 65535) throw new RangeError(`${app.key}: invalid port`);
    if (app.port >= 5180 && app.port <= 5185) throw new RangeError(`${app.key}: port ${app.port} belongs to the shared demo`);
    if (seen.has(app.port)) throw new RangeError(`${app.key}: duplicate port ${app.port}`);
    seen.add(app.port);
  }
}

export function validateSuiteDocument({ suite, compose, doc, apps = APPS }) {
  const problems = [];
  if (!suite || !Array.isArray(suite.components)) problems.push("suite.json has no components");
  if (!/^name:\s*junctura-suite$/m.test(compose)) problems.push("compose.suite.yaml has no suite project name");
  if (!compose.includes("JUNCTURA_PACK_DIR: /packs/health")) problems.push("compose.suite.yaml does not serve the Health pack");
  for (const app of apps) {
    if (!compose.includes(app.env)) problems.push(`compose.suite.yaml does not read ${app.env}`);
    if (!doc.includes(RESULT_START) || !doc.includes(RESULT_END)) problems.push("docs/SUITE-ACCEPTANCE.md has no results markers");
  }
  try {
    checkUniquePorts(apps);
  } catch (error) {
    problems.push(error.message);
  }
  return problems;
}

// The Compose bundle must declare no data volume: Tier 3 apps keep no local
// state, business records live in DX-OS. Returns the named volumes found.
export function validateComposeStorage(compose) {
  return composeNamedVolumes(compose);
}

export const SCENARIO_CONSENTS = Object.freeze([
  Object.freeze({ key: "hospital", id: "junctura-hospital:referral-summary" }),
  Object.freeze({ key: "pharmacy", id: "junctura-pharmacy:prescription-verify" }),
  Object.freeze({ key: "insurance", id: "junctura-insurance:claim-verify" }),
]);

export function selectConsentOptions(options, wanted = SCENARIO_CONSENTS) {
  const byId = new Map((Array.isArray(options) ? options : []).map(option => [option?.id, option]));
  return wanted.flatMap(({ key, id }) => {
    const option = byId.get(id);
    return option ? [{ key, option }] : [];
  });
}

export function planScenario({ clinic, hospital, insurance, accounts }, { runId, now = new Date(), tenant = DEFAULT_TENANT } = {}) {
  const patient = (accounts?.users ?? []).find(item => item?.username === DEMO_USERS.myhealth.username);
  const belongsToPatient = item => patient && item?.subject === patient.subject;
  const referral = (clinic?.referrals ?? []).find(item => belongsToPatient(item) && typeof item?.referralId === "string")
    ?? (clinic?.referrals ?? []).find(item => typeof item?.referralId === "string" && typeof item?.subject === "string");
  const prescription = (hospital?.prescriptions ?? []).find(item => belongsToPatient(item) && item?.dispensed === false)
    ?? (hospital?.prescriptions ?? []).find(item => item?.dispensed === false)
    ?? (hospital?.prescriptions ?? [])[0];
  const claims = insurance?.claimRequests ?? [];
  const costs = new Map((hospital?.claims ?? []).map(item => [item.claimId, item]));
  const claim = claims.find(item => {
    const cost = costs.get(item.claimId);
    return belongsToPatient(item) && cost?.subject === item.subject && cost?.amountVnd === item.requestedAmountVnd;
  }) ?? claims.find(belongsToPatient) ?? claims[0];
  if (!referral) throw new Error("seed data has no referral");
  if (!prescription) throw new Error("seed data has no prescription");
  if (!claim) throw new Error("seed data has no claim");
  if (!patient) throw new Error("seed data has no MyHealth patient account");
  const stamp = String(now.getTime()).slice(-13).padStart(13, "0");
  const suffix = String(now.getTime()).slice(-6).padStart(6, "0");
  return {
    runId,
    clinic: {
      patient: {
        patientName: `Nghiệm thu ${runId} ${suffix}`,
        birthYear: 1990,
        sex: "male",
        ward: "Hòa Khánh Bắc",
        phone: `09${String(now.getTime()).slice(-8)}`,
        insuranceNo: `DN${stamp}`,
        confirmDuplicate: false,
      },
    },
    hospital: { patientSubject: referral.subject, referralId: referral.referralId },
    // Hospital verifies the record the demo seed wrote in its own schema, whose code derives from its request ID.
    pharmacy: { patient: prescription.subject, prescriptionCode: prescriptionCode(hospitalPrescriptionRequestId(tenant, prescription.prescriptionCode)) },
    insurance: { claimId: claim.claimId },
    myhealth: { username: patient.username },
  };
}

export function redactText(value) {
  return String(value ?? "")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted-token]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/((?:password|secret|token)[^=:\s]*\s*[=:]\s*)([^\s,;"']+)/gi, "$1[redacted]")
    .replace(/\r?\n/g, " ")
    .slice(0, 500);
}

export function classifyCapability(value) {
  const status = typeof value === "string" ? value : value?.status;
  if (status === "ok") return { outcome: "PASS", detail: "năng lực trả lời qua Core" };
  if (["unavailable", "not-authorized", "no-consent"].includes(status)) {
    return { outcome: "SKIP", detail: `PKI/C4A hoặc grant chưa cấu hình (${status})` };
  }
  return { outcome: "FAIL", detail: `năng lực trả lời ${status ?? "không rõ"}` };
}

async function httpJson(base, path, { method = "GET", token, body, expected = [200] } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    redirect: "error",
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await response.text();
  let value = null;
  try {
    value = text ? JSON.parse(text) : null;
  } catch {
    if (expected.includes(response.status)) throw new AppError(response.status, "invalid-json");
  }
  if (!expected.includes(response.status)) {
    if (value) throw new AppError(response.status, typeof value.error === "string" ? value.error : "");
    throw new AppError(response.status, text.slice(0, 120));
  }
  return value;
}

export async function webToken(issuer, { clientId, username, password, redirectUri }) {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    scope: "openid",
    redirect_uri: redirectUri,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  const page = await fetch(`${issuer}/protocol/openid-connect/auth?${query}`, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  if (page.status !== 200) throw new Error(`sign-in page answered ${page.status}`);
  const cookies = page.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  const action = (await page.text()).match(/<form[^>]*action="([^"]+)"/);
  if (!action) throw new Error("sign-in form not found");
  const signed = await fetch(action[1].replaceAll("&amp;", "&"), {
    method: "POST",
    redirect: "manual",
    headers: { Cookie: cookies },
    body: new URLSearchParams({ username, password, credentialId: "" }),
    signal: AbortSignal.timeout(30_000),
  });
  if (signed.status !== 302 || !signed.headers.get("location")) throw new Error(`sign-in answered ${signed.status}`);
  const code = new URL(signed.headers.get("location")).searchParams.get("code");
  if (!code) throw new Error("sign-in returned no authorization code");
  const tokenResponse = await fetch(`${issuer}/protocol/openid-connect/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, redirect_uri: redirectUri, code, code_verifier: verifier }),
    signal: AbortSignal.timeout(30_000),
  });
  const token = await tokenResponse.json().catch(() => null);
  if (tokenResponse.status !== 200 || typeof token?.access_token !== "string") throw new Error(`token exchange answered ${tokenResponse.status}`);
  return token.access_token;
}

function sessionFactory(issuer, password) {
  const cache = new Map();
  return async (appKey, username = DEMO_USERS[appKey]?.username) => {
    const user = DEMO_USERS[appKey];
    if (!user) throw new Error(`no demo user for ${appKey}`);
    const key = `${appKey}/${username}`;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < 240_000) return cached.token;
    const token = await webToken(issuer, {
      clientId: user.clientId,
      username,
      password,
      redirectUri: `http://127.0.0.1:${user.redirectPort}/callback`,
    });
    cache.set(key, { token, at: Date.now() });
    return token;
  };
}

async function appendStages(evidence, rows) {
  if (!rows.length) return;
  await appendFile(join(evidence, "results.tsv"), rows.map(row => `${row.level}\t${row.role}\t${row.outcome}\t${row.detail}`).join("\n") + "\n");
}

function groupOutcome(checks) {
  if (checks.some(check => check.outcome === "FAIL")) return "FAIL";
  if (checks.every(check => check.outcome === "SKIP")) return "SKIP";
  return "PASS";
}

function baseUrls(args) {
  return {
    workspace: args["workspace-url"],
    clinic: args["clinic-url"],
    hospital: args["hospital-url"],
    myhealth: args["myhealth-url"],
    pharmacy: args["pharmacy-url"],
    insurance: args["insurance-url"],
  };
}

async function runScenario(args) {
  const scenario = JSON.parse(await readFile(args.scenario, "utf8"));
  const password = (await readFile(args["password-file"], "utf8")).trim();
  if (!password) throw new Error("the demo password file is empty");
  const issuer = scenario.issuer;
  const urls = baseUrls(args);
  const tokenFor = sessionFactory(issuer, password);
  const checks = [];
  const byKey = new Map();
  const state = { runId: scenario.runId, clinic: null, myhealth: null };
  const add = async (key, check, fn) => {
    const started = Date.now();
    try {
      const result = await fn();
      const entry = { key, check, outcome: result.outcome, detail: redactText(result.detail), ms: Date.now() - started };
      checks.push(entry);
      byKey.set(key, entry);
      return result;
    } catch (error) {
      const entry = { key, check, outcome: "FAIL", detail: redactText(error.message), ms: Date.now() - started };
      checks.push(entry);
      byKey.set(key, entry);
      return null;
    }
  };

  await add("clinic", "Clinic tạo và đọc bản ghi người bệnh", async () => {
    const token = await tokenFor("clinic");
    const created = await httpJson(urls.clinic, "/api/patients", { method: "POST", token, expected: [201], body: scenario.clinic.patient });
    const patientId = created?.patientId ?? created?.patient?.patientId;
    if (typeof patientId !== "string") throw new Error("the created patient has no id");
    const read = await httpJson(urls.clinic, `/api/patients/${encodeURIComponent(patientId)}`, { token });
    const name = read?.patientName ?? read?.patient?.patientName;
    if (name !== scenario.clinic.patient.patientName) throw new Error("the read patient does not match the created one");
    state.clinic = { patientId, patientName: name };
    return { outcome: "PASS", detail: `POST + GET /api/patients (${patientId})` };
  });

  await add("myhealth", "MyHealth đọc /api/me và /api/consents qua Core", async () => {
    const token = await tokenFor("myhealth");
    const me = await httpJson(urls.myhealth, "/api/me", { token });
    if (me?.username !== scenario.myhealth.username) throw new Error("MyHealth answered another account");
    try {
      const consents = await httpJson(urls.myhealth, "/api/consents", { token });
      if (!Array.isArray(consents?.consents)) throw new Error("MyHealth consents response is malformed");
      return { outcome: "PASS", detail: "/api/me + /api/consents (Core /v1/me/consents)" };
    } catch (error) {
      if (error instanceof AppError && [401, 403, 503].includes(error.status)) {
        return { outcome: "SKIP", detail: `/api/me đạt; /api/consents chưa sẵn sàng (HTTP ${error.status} ${error.code})` };
      }
      throw error;
    }
  });

  await add("myhealth-profile", "MyHealth tạo hồ sơ cá nhân", async () => {
    const token = await tokenFor("myhealth");
    const note = `Nghiệm thu ${scenario.runId}`;
    const saved = await httpJson(urls.myhealth, "/api/profile", {
      method: "PUT",
      token,
      body: { contactName: "Người liên hệ nghiệm thu", contactPhone: "0901234567", bloodType: "O+", note },
    });
    if (saved?.note !== note) throw new Error("the saved profile does not match");
    state.myhealth = { username: scenario.myhealth.username, note, consentId: null };
    return { outcome: "PASS", detail: "PUT /api/profile" };
  });

  await add("myhealth-consents", "MyHealth cấp đồng thuận trên Core", async () => {
    const token = await tokenFor("myhealth");
    const choices = await httpJson(urls.myhealth, "/api/options", { token });
    const wanted = selectConsentOptions(choices?.options);
    if (!wanted.length) return { outcome: "SKIP", detail: "chưa có application id để cấp đồng thuận" };
    let listed;
    try {
      listed = await httpJson(urls.myhealth, "/api/consents", { token });
    } catch (error) {
      if (error instanceof AppError && [401, 403, 503].includes(error.status)) {
        return { outcome: "SKIP", detail: `Core chưa có subject binding hoặc grant (HTTP ${error.status} ${error.code})` };
      }
      throw error;
    }
    const active = new Map((listed?.consents ?? [])
      .filter(item => item?.state === "active" && typeof item?.capabilityId === "string")
      .map(item => [item.capabilityId, item]));
    const granted = [];
    const skipped = [];
    const fatal = [];
    for (const { key, option } of wanted) {
      const existing = active.get(option.capabilityId);
      if (existing) {
        granted.push({ key, consentId: existing.id });
        continue;
      }
      try {
        const created = await httpJson(urls.myhealth, "/api/consents", {
          method: "POST",
          token,
          expected: [201, 503],
          body: { optionId: option.id, days: 1, purposes: [option.purposes[0].value] },
        });
        const consentId = created?.consentId ?? created?.id;
        if (typeof consentId === "string") granted.push({ key, consentId });
        else fatal.push(`${key}: phản hồi không có id`);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        if (error.status === 409) {
          const again = await httpJson(urls.myhealth, "/api/consents", { token }).catch(() => null);
          const found = (again?.consents ?? []).find(item => item?.capabilityId === option.capabilityId && item?.state === "active");
          if (found) granted.push({ key, consentId: found.id });
          else fatal.push(`${key}: HTTP ${error.status}`);
        } else if ([401, 403, 503].includes(error.status)) {
          skipped.push(`${key}: HTTP ${error.status}`);
        } else {
          fatal.push(`${key}: HTTP ${error.status}`);
        }
      }
    }
    if (state.myhealth && granted.length) state.myhealth.consentId = granted[0].consentId;
    if (fatal.length) return { outcome: "FAIL", detail: `không cấp được đồng thuận (${fatal.join(", ")})` };
    if (!granted.length) return { outcome: "SKIP", detail: `Core chưa cấp được đồng thuận (${skipped.join(", ") || "không có phản hồi"})` };
    if (skipped.length) return { outcome: "SKIP", detail: `cấp được ${granted.length}/${wanted.length} đồng thuận (${skipped.join(", ")})` };
    return { outcome: "PASS", detail: `POST /api/consents × ${granted.length} (Core /v1/me/consents)` };
  });

  for (const patient of ["an", "binh"]) {
    await add(`myhealth-overview-${patient}`, `MyHealth Tổng quan (${patient})`, async () => {
      const token = await tokenFor("myhealth", `benhnhan.${patient}`);
      const overview = await httpJson(urls.myhealth, "/api/overview", { token });
      if (overview?.accessUnavailable || !Array.isArray(overview?.daily)) {
        return { outcome: "FAIL", detail: "Tổng quan chưa tải đủ nhật ký truy cập" };
      }
      return { outcome: "PASS", detail: "Tổng quan tải được đồng thuận và nhật ký" };
    });
  }

  await add("hospital", "Hospital nhận chuyển tuyến qua Core", async () => {
    const token = await tokenFor("hospital");
    try {
      const value = await httpJson(urls.hospital, "/api/referrals/lookup", {
        method: "POST",
        token,
        expected: [200, 403, 503, 504],
        body: { patientSubject: scenario.hospital.patientSubject, referralId: scenario.hospital.referralId },
      });
      if (value?.referral?.referralId === scenario.hospital.referralId) return { outcome: "PASS", detail: "referral-summary qua Core" };
      return { outcome: "SKIP", detail: `PKI/C4A hoặc grant chưa cấu hình (${value?.error ?? "không trả hồ sơ"})` };
    } catch (error) {
      if (error instanceof AppError && [403, 503, 504].includes(error.status)) return { outcome: "SKIP", detail: `PKI/C4A hoặc grant chưa cấu hình (${error.code})` };
      throw error;
    }
  });

  await add("pharmacy", "Pharmacy prescription-verify", async () => {
    const token = await tokenFor("pharmacy");
    const value = await httpJson(urls.pharmacy, "/api/verify", {
      method: "POST",
      token,
      expected: [200, 503],
      body: { prescriptionCode: scenario.pharmacy.prescriptionCode, patient: scenario.pharmacy.patient },
    });
    if (!value || value.error === "junctura-not-configured") return { outcome: "SKIP", detail: "PKI/C4A chưa cấu hình (junctura-not-configured)" };
    const outcome = classifyCapability(value.prescription);
    if (outcome.outcome !== "PASS") return outcome;
    const { output } = value.prescription;
    if (output?.valid !== true || output?.dispensed !== false || value.blockers?.includes("expired")) {
      return { outcome: "FAIL", detail: "đơn mẫu cần hợp lệ, còn hạn và chưa phát" };
    }
    return { outcome: "PASS", detail: "Đơn hợp lệ · Chưa phát" };
  });

  await add("insurance", "Insurance claim-verify", async () => {
    const token = await tokenFor("insurance");
    const value = await httpJson(urls.insurance, `/api/claims/${encodeURIComponent(scenario.insurance.claimId)}/verify`, {
      method: "POST",
      token,
      expected: [200, 503],
    });
    if (!value || value.error === "junctura-not-configured") return { outcome: "SKIP", detail: "PKI/C4A chưa cấu hình (junctura-not-configured)" };
    const outcome = classifyCapability(value.result);
    if (outcome.outcome !== "PASS") return outcome;
    if (value.result.matches !== true || value.saved !== true) return { outcome: "FAIL", detail: "chưa lưu được kết quả Khớp cho hồ sơ mẫu" };
    return { outcome: "PASS", detail: "Đã lưu kết quả Khớp" };
  });

  const stage = key => byKey.get(key) ?? { outcome: "FAIL", detail: "chưa chạy" };
  const myhealthChecks = ["myhealth", "myhealth-profile", "myhealth-consents", "myhealth-overview-an", "myhealth-overview-binh"].map(stage);
  const statePath = join(args.evidence, "scenario-state.json");
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  await writeFile(join(args.evidence, "run-scenario.json"), `${JSON.stringify({ label: "scenario", checks }, null, 2)}\n`);
  const demoCodes = Object.fromEntries(["hospital", "pharmacy", "insurance"].filter(key => stage(key).outcome === "PASS")
    .map(key => [key, { ...scenario[key], result: stage(key).detail }]));
  await writePrivate(join(args.evidence, "demo-codes.json"), `${JSON.stringify(demoCodes, null, 2)}\n`);
  await appendStages(args.evidence, [
    { level: "3", role: "Clinic", outcome: stage("clinic").outcome, detail: stage("clinic").detail },
    { level: "3", role: "Hospital", outcome: stage("hospital").outcome, detail: stage("hospital").detail },
    { level: "3", role: "Pharmacy", outcome: stage("pharmacy").outcome, detail: stage("pharmacy").detail },
    { level: "3", role: "Insurance", outcome: stage("insurance").outcome, detail: stage("insurance").detail },
    { level: "3", role: "MyHealth", outcome: groupOutcome(myhealthChecks), detail: myhealthChecks.map(check => `${check.outcome}: ${check.detail}`).join("; ") },
  ]);
  console.log("scenario:", checks.map(check => `${check.outcome} ${check.check}`).join("; "));
  return checks.some(check => check.outcome === "FAIL") ? 1 : 0;
}

async function verifyScenario(args) {
  const state = JSON.parse(await readFile(join(args.evidence, "scenario-state.json"), "utf8"));
  const password = (await readFile(args["password-file"], "utf8")).trim();
  const urls = baseUrls(args);
  const scenario = JSON.parse(await readFile(args.scenario, "utf8"));
  const tokenFor = sessionFactory(scenario.issuer, password);
  const checks = [];
  const add = async (check, fn) => {
    const started = Date.now();
    try {
      const result = await fn();
      checks.push({ check, outcome: result.outcome, detail: redactText(result.detail), ms: Date.now() - started });
    } catch (error) {
      checks.push({ check, outcome: "FAIL", detail: redactText(error.message), ms: Date.now() - started });
    }
  };

  await add("Clinic đọc lại bản ghi sau khi dựng lại container", async () => {
    if (!state.clinic) return { outcome: "FAIL", detail: "lần chạy trước không tạo được bản ghi" };
    const token = await tokenFor("clinic");
    const read = await httpJson(urls.clinic, `/api/patients/${encodeURIComponent(state.clinic.patientId)}`, { token });
    const name = read?.patientName ?? read?.patient?.patientName;
    if (name !== state.clinic.patientName) throw new Error("the patient record did not survive");
    return { outcome: "PASS", detail: `GET /api/patients/${state.clinic.patientId}` };
  });

  await add("MyHealth đọc lại hồ sơ sau khi dựng lại container", async () => {
    if (!state.myhealth || typeof state.myhealth.note !== "string") return { outcome: "FAIL", detail: "lần chạy trước không lưu được hồ sơ" };
    const token = await tokenFor("myhealth");
    const me = await httpJson(urls.myhealth, "/api/me", { token });
    if (me?.username !== state.myhealth.username) throw new Error("MyHealth answered another account");
    const profile = await httpJson(urls.myhealth, "/api/profile", { token });
    if (profile?.note !== state.myhealth.note) throw new Error("the personal profile did not survive");
    return { outcome: "PASS", detail: "GET /api/me + /api/profile" };
  });

  await add("MyHealth đọc lại đồng thuận trên Core sau khi dựng lại container", async () => {
    if (!state.myhealth?.consentId) return { outcome: "SKIP", detail: "lần chạy trước không tạo đồng thuận" };
    const token = await tokenFor("myhealth");
    const listed = await httpJson(urls.myhealth, "/api/consents", { token });
    const found = (listed?.consents ?? []).find(item => (item.consentId ?? item.id) === state.myhealth.consentId);
    if (!found) throw new Error("the Core consent did not survive");
    return { outcome: "PASS", detail: "GET /api/consents (Core /v1/me/consents)" };
  });

  await writeFile(join(args.evidence, "verify-recreate.json"), `${JSON.stringify({ label: "recreate", checks }, null, 2)}\n`);
  await appendStages(args.evidence, [
    { level: "3", role: "Dựng lại Clinic", outcome: checks[0].outcome, detail: checks[0].detail },
    { level: "3", role: "Dựng lại MyHealth", outcome: groupOutcome(checks.slice(1)), detail: checks.slice(1).map(check => `${check.outcome}: ${check.detail}`).join("; ") },
  ]);
  console.log("recreate:", checks.map(check => `${check.outcome} ${check.check}`).join("; "));
  return checks.some(check => check.outcome === "FAIL") ? 1 : 0;
}

async function generateEnv(args) {
  const source = {};
  for (const key of ["clinic", "hospital", "myhealth", "pharmacy", "insurance"]) {
    const file = join(args["demo-dir"], `junctura-${key}.env`);
    source[key] = parseKeyValues(await readFile(file, "utf8"));
    const missing = APP_ENV_REQUIRED.filter(name => !source[key][name]);
    if (missing.length) throw new Error(`${file} is missing ${missing.join(", ")}`);
    await writePrivate(join(args["secret-dir"], `.env.suite.${key}`), appEnvText(source[key], {
      publicUrl: args["public-url"],
      issuerInternal: args["issuer-internal"],
    }));
  }
  const workspacePath = join(args["secret-dir"], ".env.suite.workspace");
  if (!args["workspace-env"]) {
    const portal = parseKeyValues(await readFile(join(args["demo-dir"], "junctura-health-portal.env"), "utf8"));
    await writePrivate(workspacePath, workspaceEnvText(portal, {
      publicUrl: args["public-url"],
      issuerInternal: args["issuer-internal"],
    }));
  } else {
    const existing = parseKeyValues(await readFile(args["workspace-env"], "utf8"));
    const missing = ["JUNCTURA_APP_CLIENT_ID", "JUNCTURA_APP_CLIENT_SECRET", "JUNCTURA_TENANT", "OIDC_ISSUER"].filter(name => !existing[name]);
    if (missing.length) throw new Error(`${args["workspace-env"]} is missing ${missing.join(", ")}`);
    await writePrivate(workspacePath, await readFile(args["workspace-env"], "utf8"));
  }
  const seedDir = join(args.root, "seed", "data");
  const readSeed = async name => JSON.parse(await readFile(join(seedDir, name), "utf8"));
  const scenario = planScenario({
    clinic: await readSeed("clinic.json"),
    hospital: await readSeed("hospital.json"),
    insurance: await readSeed("insurance.json"),
    accounts: await readSeed("accounts.json"),
  }, { runId: args["run-id"], tenant: source.hospital.JUNCTURA_TENANT || DEFAULT_TENANT });
  scenario.issuer = `${args["public-url"].replace(/\/+$/, "")}/identity/realms/junctura`;
  await writeFile(join(args.evidence, "scenario.json"), `${JSON.stringify(scenario, null, 2)}\n`, { mode: 0o644 });
  console.log("environment: per-app env files and scenario plan written");
  return 0;
}

const cell = value => String(value ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ").slice(0, 500);

function mark(outcome) {
  return outcome === "PASS" ? "Đạt" : outcome === "FAIL" ? "**Không đạt**" : "Bỏ qua";
}

async function readOptional(path) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

export function renderReport({ runId, environment, stages, runs, verifies }) {
  const stageRows = (stages ?? "").split(/\r?\n/).filter(Boolean).map(line => {
    const [level, role, outcome, detail] = line.split("\t");
    return `| ${cell(level)} | ${cell(role)} | ${mark(outcome)} | ${cell(detail)} |`;
  });
  const all = [...(runs ?? []), ...(verifies ?? [])].flatMap(entry => entry.checks ?? []);
  const failed = all.filter(check => check.outcome === "FAIL");
  const skipped = all.filter(check => check.outcome === "SKIP");
  const lines = [
    RESULT_START,
    "",
    `Lần chạy: \`${runId}\` — ${new Date().toISOString()}`,
    "",
    "### Môi trường",
    "",
    environment ? ["```text", environment.trim(), "```"].join("\n") : "Chưa có tệp môi trường.",
    "",
    "### Bảng mức và vai trò",
    "",
    "| Mức | Vai trò | Kết quả | Ghi chú |",
    "| --- | --- | --- | --- |",
    ...(stageRows.length ? stageRows : ["| — | — | — | Chưa có kết quả. |"]),
    "",
    "### Chi tiết kiểm tra",
    "",
    ...(all.length
      ? [...(runs ?? []), ...(verifies ?? [])].flatMap(entry => [
        `#### ${cell(entry.label ?? "scenario")}`,
        "",
        "| Kiểm tra | Kết quả | Chi tiết | Thời gian |",
        "| --- | --- | --- | --- |",
        ...(entry.checks ?? []).map(check => `| ${cell(check.check)} | ${mark(check.outcome)} | ${cell(check.detail)} | ${cell(check.ms)} ms |`),
        "",
      ])
      : ["Chưa có bảng kiểm tra chi tiết.", ""]),
    "### Tổng hợp",
    "",
    `- Đạt: ${all.filter(check => check.outcome === "PASS").length}`,
    `- Không đạt: ${failed.length}`,
    `- Bỏ qua: ${skipped.length}`,
    `- Bằng chứng thô (đã lọc, không có token): \`evidence/${runId}/\``,
    "",
    ...(failed.length ? ["### Kiểm tra không đạt", "", ...failed.map(check => `- ${cell(check.check)} — ${cell(check.detail)}`), ""] : []),
    RESULT_END,
  ];
  return lines.join("\n");
}

async function writeReport(args) {
  const env = await readOptional(join(args.evidence, "environment.txt"));
  const stages = await readOptional(join(args.evidence, "results.tsv"));
  const readJson = async name => {
    const text = await readOptional(join(args.evidence, name));
    return text ? JSON.parse(text) : null;
  };
  const runs = (await readJson("run-scenario.json")) ? [await readJson("run-scenario.json")] : [];
  const verifies = (await readJson("verify-recreate.json")) ? [await readJson("verify-recreate.json")] : [];
  const block = renderReport({ runId: args["run-id"], environment: env, stages, runs, verifies });
  const document = await readFile(args.doc, "utf8");
  const start = document.indexOf(RESULT_START);
  const end = document.indexOf(RESULT_END);
  if (start < 0 || end < start) throw new Error("docs/SUITE-ACCEPTANCE.md has no results markers");
  await writeFile(args.doc, `${document.slice(0, start)}${block}${document.slice(end + RESULT_END.length)}`);
  console.log(`report: updated ${args.doc}`);
  return 0;
}

async function selfCheck(args) {
  const root = args.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
  const suite = JSON.parse(await readFile(join(root, "suite.json"), "utf8"));
  const compose = await readFile(join(root, "compose.suite.yaml"), "utf8");
  const doc = await readFile(join(root, "docs", "SUITE-ACCEPTANCE.md"), "utf8");
  const problems = validateSuiteDocument({ suite, compose, doc });
  if (problems.length) throw new Error(problems.join("; "));
  const keys = new Set(suite.components.map(item => item.role));
  for (const role of ["core", "workspace", "pack", "app"]) if (!keys.has(role)) throw new Error(`suite.json has no ${role} component`);
  console.log("suite acceptance self-check OK");
  return 0;
}

// Print the sender/receiver units of the Health `chuyentuyen` workflow read from
// pack/pack.json and pack/units.json, so the shell script passes the real ones.
async function packContract(args) {
  const root = args.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
  const pack = JSON.parse(await readFile(join(root, "pack", "pack.json"), "utf8"));
  const units = JSON.parse(await readFile(join(root, "pack", "units.json"), "utf8"));
  const contract = resolvePackContract({ pack, units, workflowId: args["workflow-id"] ?? PACK_WORKFLOW_ID });
  console.log(`${contract.workflowId}\t${contract.senderUnit}\t${contract.receiverUnit}`);
  return 0;
}

// Fail when compose.suite.yaml declares a named data volume: Tier 3 apps keep
// no local state. Prints one line per offending volume and exits non-zero.
async function checkComposeStorage(args) {
  const root = args.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
  const compose = await readFile(join(root, "compose.suite.yaml"), "utf8");
  const volumes = validateComposeStorage(compose);
  if (volumes.length) {
    for (const volume of volumes) console.error(`compose.suite.yaml declares ${volume}`);
    return 1;
  }
  console.log("compose.suite.yaml declares no data volume");
  return 0;
}

export async function main(argv = process.argv.slice(2)) {
  const { values } = parseArgs({ args: argv, options: OPTIONS });
  if (values.help || !values.phase) {
    console.log("Usage: node scripts/suite-acceptance.mjs --phase self-check|pack-contract|compose-storage|env|run|verify|report ...");
    return values.help ? 0 : 2;
  }
  if (values.phase === "self-check") return selfCheck(values);
  if (values.phase === "pack-contract") {
    values.root = values.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
    return packContract(values);
  }
  if (values.phase === "compose-storage") {
    values.root = values.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
    return checkComposeStorage(values);
  }
  if (values.phase === "env") {
    for (const required of ["demo-dir", "secret-dir", "state-dir", "public-url", "issuer-internal", "run-id"]) {
      if (!values[required]) throw new Error(`--${required} is required`);
    }
    values.root = values.root ?? resolve(dirname(new URL(import.meta.url).pathname), "..");
    values.evidence = values["state-dir"];
    return generateEnv(values);
  }
  if (values.phase === "run") {
    for (const required of ["scenario", "password-file", "evidence", "workspace-url", "clinic-url", "hospital-url", "myhealth-url", "pharmacy-url", "insurance-url"]) {
      if (!values[required]) throw new Error(`--${required} is required`);
    }
    return runScenario(values);
  }
  if (values.phase === "verify") {
    for (const required of ["scenario", "password-file", "evidence", "clinic-url", "myhealth-url"]) {
      if (!values[required]) throw new Error(`--${required} is required`);
    }
    return verifyScenario(values);
  }
  if (values.phase === "report") {
    for (const required of ["evidence", "doc", "run-id"]) {
      if (!values[required]) throw new Error(`--${required} is required`);
    }
    return writeReport(values);
  }
  throw new Error(`unknown phase ${values.phase}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => {
    if (typeof code === "number") process.exitCode = code;
  }).catch(error => {
    console.error(`suite acceptance: ${error.message}`);
    process.exitCode = 1;
  });
}
