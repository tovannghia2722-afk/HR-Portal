/// <reference types="jsr:@supabase/functions-js/edge-runtime.d.ts" />
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { validateConnector } from "./validation.ts";

const VERSION = "0.2.0";
const PROJECT_URL = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const DEFAULT_ORIGINS = ["https://tovannghia2722-afk.github.io"];
const ALLOWED_ORIGINS = new Set([
  ...DEFAULT_ORIGINS,
  ...(Deno.env.get("INTEGRATION_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean),
]);
const ALLOWED_HEADERS = [
  "authorization","apikey","content-type","x-client-info",
  "x-supabase-client-platform","x-supabase-client-platform-version",
  "x-supabase-client-runtime","x-supabase-client-runtime-version",
].join(", ");

function corsHeaders(req: Request): Headers | null {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  const origin = req.headers.get("origin");
  if (origin) {
    if (!ALLOWED_ORIGINS.has(origin)) return null;
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}
function respond(payload: Record<string, unknown>, status = 200, cors = new Headers()): Response {
  const headers = new Headers(cors);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(JSON.stringify(payload), { status, headers });
}
async function authorizeHr(req: Request): Promise<{ok:true}|{ok:false;status:number;code:string}> {
  const match = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i);
  if (!match) return { ok:false, status:401, code:"unauthorized" };
  if (!PROJECT_URL || !PUBLIC_KEY) return { ok:false, status:503, code:"auth_configuration_unavailable" };
  const token = match[1];
  const caller = createClient(PROJECT_URL, PUBLIC_KEY, {
    auth: { autoRefreshToken:false, persistSession:false, detectSessionInUrl:false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await caller.auth.getUser(token);
  if (authError || !authData.user) return { ok:false, status:401, code:"unauthorized" };

  // Use the caller's JWT and RLS. Never switch this lookup to service_role.
  const { data: profile, error: profileError } = await caller
    .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError || !profile || String(profile.role).toLowerCase() !== "hr") {
    return { ok:false, status:403, code:"hr_role_required" };
  }
  return { ok:true };
}
async function readJson(req: Request): Promise<
  {ok:true;value:Record<string,unknown>}|{ok:false;status:number;code:string}
> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return { ok:false, status:415, code:"content_type_must_be_json" };
  }
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 16 * 1024) return { ok:false, status:413, code:"request_too_large" };
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > 16 * 1024) {
    return { ok:false, status:413, code:"request_too_large" };
  }
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return { ok:false, status:400, code:"invalid_json" }; }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok:false, status:400, code:"json_object_required" };
  }
  return { ok:true, value: value as Record<string,unknown> };
}
async function handler(req: Request): Promise<Response> {
  const cors = corsHeaders(req);
  if (!cors) return respond({ok:false,error:"origin_not_allowed"},403);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if (req.method !== "POST") return respond({ok:false,error:"method_not_allowed"},405,cors);
  try {
    const auth = await authorizeHr(req);
    if (!auth.ok) return respond({ok:false,error:auth.code},auth.status,cors);
    const parsed = await readJson(req);
    if (!parsed.ok) return respond({ok:false,error:parsed.code},parsed.status,cors);
    const body = parsed.value;
    const allowed = body.action === "validate_connector" ? new Set(["action","connector"]) : new Set(["action"]);
    if (Object.keys(body).some(key => !allowed.has(key))) {
      return respond({ok:false,error:"unsupported_request_fields"},400,cors);
    }
    if (body.action === "health") {
      return respond({
        ok:true, service:"integration-gateway", version:VERSION,
        authorization:{required:true,profile_role:"hr"},
        capabilities:{
          authenticated_health:true, connector_metadata_validation:true,
          external_provider_calls:false, credential_storage:false,
          automatic_sync:false, database_writes:false,
        },
        checked_at:new Date().toISOString(),
      },200,cors);
    }
    if (body.action === "validate_connector") {
      const validation = validateConnector(body.connector);
      return respond({ok:validation.ok,service:"integration-gateway",version:VERSION,validation},validation.ok?200:422,cors);
    }
    return respond({ok:false,error:"unsupported_action"},400,cors);
  } catch (error) {
    // Never log request bodies, access tokens, connector secrets, or employee data.
    console.error("integration-gateway failure:", error instanceof Error ? error.name : "UnknownError");
    return respond({ok:false,error:"internal_error"},500,cors);
  }
}
Deno.serve(handler);
