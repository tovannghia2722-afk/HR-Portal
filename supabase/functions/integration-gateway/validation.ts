export type Protocol = "rest_api" | "soap_xml" | "webhook" | "sftp" | "database" | "file_exchange" | "sdk_custom";
export type AuthMode = "none" | "oauth2" | "api_key" | "mtls" | "basic" | "dedicated_account";
export type Direction = "inbound" | "outbound" | "bidirectional" | "file_exchange";
export type Schedule = "manual" | "event" | "15m" | "hourly" | "daily" | "weekly";

export interface NormalizedConnector {
  name: string;
  catalog_id: string;
  protocol: Protocol;
  endpoint: string | null;
  auth_mode: AuthMode;
  direction: Direction;
  schedule: Schedule;
}
export interface ValidationResult {
  ok: boolean;
  state: "incomplete" | "validated_metadata_only" | "requires_server_adapter";
  normalized?: NormalizedConnector;
  warnings: string[];
  errors: string[];
}

const protocols = new Set<Protocol>(["rest_api","soap_xml","webhook","sftp","database","file_exchange","sdk_custom"]);
const authModes = new Set<AuthMode>(["none","oauth2","api_key","mtls","basic","dedicated_account"]);
const directions = new Set<Direction>(["inbound","outbound","bidirectional","file_exchange"]);
const schedules = new Set<Schedule>(["manual","event","15m","hourly","daily","weekly"]);
const allowedFields = new Set(["name","catalog_id","protocol","endpoint","auth_mode","direction","schedule"]);
const httpProtocols = new Set<Protocol>(["rest_api","soap_xml","webhook"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result && result.length <= max ? result : null;
}
function assertPublicHost(value: string): void {
  const host = value.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host || host === "localhost" || host.endsWith(".localhost") ||
    host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".home") ||
    host.endsWith(".internal") || host.endsWith(".test") ||
    host.endsWith(".example") || host.endsWith(".invalid") || host.endsWith(".onion")
  ) throw new Error("Endpoint host is local, reserved, or not publicly routable.");
  // This first gateway version accepts DNS names only; IP literals are disabled.
  if (host.includes(":") || /^\d+(?:\.\d+){3}$/.test(host)) {
    throw new Error("IP-literal endpoints are not allowed; use an approved DNS hostname.");
  }
  if (!host.includes(".") || host.length > 253) {
    throw new Error("Endpoint must use a fully qualified public DNS hostname.");
  }
  if (host.split(".").some(label =>
    !label || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
  )) throw new Error("Endpoint hostname is not valid.");
}
export function validateHttpsEndpoint(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Endpoint URL is invalid."); }
  if (url.protocol !== "https:") throw new Error("Only HTTPS endpoints are supported.");
  if (url.username || url.password) throw new Error("Do not include a username or password in the endpoint URL.");
  if (url.hash) throw new Error("Endpoint URL fragments are not allowed.");
  for (const key of url.searchParams.keys()) {
    if (/token|api[_-]?key|secret|password|auth|signature|credential/i.test(key)) {
      throw new Error("Remove credentials and secret-like query parameters from the endpoint URL.");
    }
  }
  assertPublicHost(url.hostname);
  return url.href;
}
export function validateConnector(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, state: "incomplete", errors: ["Connector must be a JSON object."], warnings };
  }
  if (Object.keys(input).some(key => !allowedFields.has(key))) {
    errors.push("Connector contains unsupported fields. Credentials and secrets must never be sent to this endpoint.");
  }
  const name = text(input.name, 90);
  const catalogId = text(input.catalog_id, 60);
  const protocol = typeof input.protocol === "string" ? input.protocol as Protocol : null;
  const authMode = typeof input.auth_mode === "string" ? input.auth_mode as AuthMode : null;
  const direction = typeof input.direction === "string" ? input.direction as Direction : null;
  const schedule = typeof input.schedule === "string" ? input.schedule as Schedule : null;
  const endpointRaw = input.endpoint === undefined || input.endpoint === null
    ? "" : typeof input.endpoint === "string" ? input.endpoint.trim() : "__invalid__";

  if (!name) errors.push("Connection name is required and must be 1–90 characters.");
  if (!catalogId || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(catalogId)) errors.push("Catalog ID is missing or invalid.");
  if (!protocol || !protocols.has(protocol)) errors.push("Unsupported connector protocol.");
  if (!authMode || !authModes.has(authMode)) errors.push("Unsupported authentication mode.");
  if (!direction || !directions.has(direction)) errors.push("Unsupported data direction.");
  if (!schedule || !schedules.has(schedule)) errors.push("Unsupported schedule.");
  if (endpointRaw === "__invalid__" || endpointRaw.length > 500) errors.push("Endpoint must be a string of at most 500 characters.");

  let endpoint: string | null = null;
  if (!errors.length && protocol && endpointRaw) {
    if (httpProtocols.has(protocol)) {
      try { endpoint = validateHttpsEndpoint(endpointRaw); }
      catch (error) { errors.push(error instanceof Error ? error.message : "Endpoint validation failed."); }
    } else {
      errors.push("This protocol requires server-side configuration; do not send DSNs, connection strings, or credentials from the browser.");
    }
  }
  if (protocol && httpProtocols.has(protocol) && !endpointRaw) warnings.push("Add an HTTPS endpoint before requesting adapter setup.");
  if (authMode === "none") warnings.push("Unauthenticated public access is not enabled for data synchronization.");
  if (direction === "bidirectional") warnings.push("Two-way synchronization is not enabled; conflict rules and idempotency must be configured first.");
  if (schedule !== "manual") warnings.push("The schedule is a proposal only; no background job has been created.");

  if (errors.length || !name || !catalogId || !protocol || !authMode || !direction || !schedule) {
    return { ok: false, state: "incomplete", errors, warnings };
  }
  return {
    ok: true,
    state: protocol === "rest_api" && authMode === "none" && endpoint
      ? "validated_metadata_only" : "requires_server_adapter",
    normalized: { name, catalog_id: catalogId, protocol, endpoint, auth_mode: authMode, direction, schedule },
    errors,
    warnings,
  };
}
