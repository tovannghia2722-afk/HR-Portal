import { validateConnector, validateHttpsEndpoint } from "./validation.ts";
function assertThrows(fn:()=>unknown, expected:string) {
  let message="";
  try { fn(); } catch (error) { message=error instanceof Error?error.message:String(error); }
  if (!message.includes(expected)) throw new Error(`Expected "${expected}", got "${message}"`);
}
Deno.test("accepts metadata-only HTTPS REST connector",()=>{
  const r=validateConnector({name:"Public vendor API",catalog_id:"custom-rest",protocol:"rest_api",endpoint:"https://api.vendor.example.com/v1/health",auth_mode:"none",direction:"inbound",schedule:"manual"});
  if(!r.ok||r.state!=="validated_metadata_only") throw new Error("Expected a valid metadata-only connector.");
});
Deno.test("rejects HTTP endpoints",()=>assertThrows(()=>validateHttpsEndpoint("http://api.vendor.example.com"),"Only HTTPS"));
Deno.test("rejects private and reserved hosts",()=>{
  for(const u of ["https://127.0.0.1","https://10.0.0.8","https://192.168.1.8","https://localhost","https://db.internal","https://[::1]"]) {
    let rejected=false;
    try { validateHttpsEndpoint(u); } catch { rejected=true; }
    if(!rejected) throw new Error(`Expected private/reserved endpoint to be rejected: ${u}`);
  }
});
Deno.test("rejects credentials and secret-like query parameters",()=>{
  assertThrows(()=>validateHttpsEndpoint("https://user:pass@api.vendor.example.com"),"username or password");
  assertThrows(()=>validateHttpsEndpoint("https://api.vendor.example.com?api_key=abc"),"secret-like query");
});
Deno.test("rejects unknown and secret connector fields",()=>{
  const r=validateConnector({name:"Vendor API",catalog_id:"vendor-api",protocol:"rest_api",endpoint:"https://api.vendor.example.com",auth_mode:"oauth2",direction:"inbound",schedule:"manual",api_key:"not-allowed"});
  if(r.ok||!r.errors.some(x=>x.includes("unsupported fields"))) throw new Error("Expected unknown field rejection.");
});
Deno.test("keeps incomplete connector metadata non-destructive",()=>{
  const r=validateConnector({name:"Internal HIS",catalog_id:"his",protocol:"rest_api",auth_mode:"oauth2",direction:"bidirectional",schedule:"daily"});
  if(!r.ok||r.state!=="requires_server_adapter"||!r.warnings.some(x=>x.includes("Add an HTTPS endpoint"))) throw new Error("Expected a server-adapter state with a missing-endpoint warning.");
});

Deno.test("rejects IP literals, reserved DNS suffixes and URL fragments",()=>{
  const endpoints=[
    "https://203.0.113.10",
    "https://[2001:db8::1]",
    "https://api.vendor.test",
    "https://api.vendor.example",
    "https://api.vendor.invalid",
    "https://api.vendor.onion",
    "https://api.vendor.com/#fragment",
  ];
  for(const endpoint of endpoints) {
    let rejected=false;
    try { validateHttpsEndpoint(endpoint); } catch { rejected=true; }
    if(!rejected) throw new Error(\`Expected endpoint to be rejected: \${endpoint}\`);
  }
});
