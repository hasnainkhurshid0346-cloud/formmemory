import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
const AI_MODEL = "gpt-4o-mini";
const DAILY_LIMIT_PER_USER = 200;

const CANONICAL_FIELDS = [
  "FIRST_NAME", "LAST_NAME", "FULL_NAME", "MIDDLE_NAME", "PREFERRED_NAME",
  "EMAIL", "PHONE", "ALTERNATE_PHONE",
  "STREET_ADDRESS", "ADDRESS_LINE_2", "CITY", "STATE", "PROVINCE",
  "POSTAL_CODE", "COUNTRY",
  "UNIVERSITY", "DEGREE", "MAJOR", "CGPA", "GRADUATION_YEAR", "STUDENT_ID",
  "COMPANY", "JOB_TITLE", "START_DATE", "END_DATE",
  "DATE_OF_BIRTH", "NATIONALITY", "GENDER",
  "PARENT_NAME", "EMERGENCY_CONTACT_NAME", "EMERGENCY_CONTACT_PHONE",
  "PASSPORT_NUMBER", "NATIONAL_ID", "DRIVERS_LICENSE",
  "CUSTOM_FIELD", "UNKNOWN"
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonError("Method not allowed", 405);
    }

    if (!OPENAI_API_KEY) {
      return jsonError("Server misconfigured: missing OPENAI_API_KEY", 500);
    }

    const body = await req.json();
    if (!body.fingerprint) {
      return jsonError("Missing fingerprint", 400);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonError("Missing Authorization header", 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (userError || !user) {
      return jsonError("Unauthorized", 401);
    }

    const mode = body.mode || "classify";

    if (mode === "classify") {
      return await handleClassify(body, user.id, supabase);
    } else if (mode === "match_option") {
      return await handleMatchOption(body, user.id, supabase);
    } else {
      return jsonError("Unknown mode: " + mode, 400);
    }
  } catch (error) {
    console.error("classify-field error:", error);
    return jsonError(
      error instanceof Error ? error.message : "Internal server error",
      500
    );
  }
});

async function handleClassify(body: any, userId: string, supabase: any) {
  const cached = await checkCache(supabase, "ai_field_classifications", body.fingerprint);
  if (cached) {
    return jsonResponse({
      canonicalField: cached.canonical_field,
      confidence: cached.confidence,
      reasoning: cached.reasoning || "",
      cached: true
    });
  }

  const usage = await checkRateLimit(supabase, userId);
  if (usage.exceeded) {
    return jsonError("Daily AI limit reached (" + DAILY_LIMIT_PER_USER + "/day).", 429);
  }

  const systemPrompt = "You are a form field classifier for a browser extension called Fyllo.\n\nGiven metadata about a form field, classify it as one of these canonical types:\n" + CANONICAL_FIELDS.join(", ") + "\n\nRules:\n1. Only output valid JSON, nothing else\n2. Choose the SINGLE most likely canonical type\n3. Set confidence 0.0-1.0 based on how certain you are\n4. If unclear, use \"UNKNOWN\" with confidence 0.5\n5. Never classify passwords, CVV, or OTP fields — mark them UNKNOWN\n6. reasoning should be ONE short sentence\n\nOutput format: {\"canonical_field\": \"TYPE\", \"confidence\": 0.85, \"reasoning\": \"...\"}";

  const userPrompt = "Classify this form field:\n\nLabel: " + (body.label || "(none)") + "\nName: " + (body.name || "(none)") + "\nPlaceholder: " + (body.placeholder || "(none)") + "\nContext: " + (body.context || "(none)");

  const result = await callAI(systemPrompt, userPrompt);

  let canonicalField = result.canonical_field || "UNKNOWN";
  if (!CANONICAL_FIELDS.includes(canonicalField)) {
    canonicalField = "UNKNOWN";
  }

  const confidence = Math.max(0, Math.min(1, result.confidence || 0.5));
  const reasoning = String(result.reasoning || "");

  await storeInCache(supabase, "ai_field_classifications", body.fingerprint, {
    canonical_field: canonicalField,
    confidence: confidence,
    reasoning: reasoning,
    model_used: AI_MODEL
  });

  await incrementUsage(supabase, userId);

  return jsonResponse({
    canonicalField: canonicalField,
    confidence: confidence,
    reasoning: reasoning,
    cached: false
  });
}

async function handleMatchOption(body: any, userId: string, supabase: any) {
  if (!body.userValue || !body.options || body.options.length === 0) {
    return jsonError("Missing userValue or options", 400);
  }

  const cached = await checkCache(supabase, "ai_option_matches", body.fingerprint);
  if (cached) {
    return jsonResponse({
      matchedOption: cached.matched_option,
      confidence: cached.confidence,
      reasoning: cached.reasoning || "",
      cached: true
    });
  }

  const usage = await checkRateLimit(supabase, userId);
  if (usage.exceeded) {
    return jsonError("Daily AI limit reached (" + DAILY_LIMIT_PER_USER + "/day).", 429);
  }

  const systemPrompt = "You match a user's stored value to the best option in a form dropdown.\n\nRules:\n1. Only output valid JSON, nothing else\n2. Pick the SINGLE best matching option from the provided list\n3. If no option is a reasonable match, return matched_option as null\n4. Consider abbreviations, aliases, translations, formatting differences\n5. Examples:\n   - user_value \"USA\", options include \"United States\" → match\n   - user_value \"M\", options include \"Male\", \"Female\" → \"Male\"\n   - user_value \"Pakistani\", options include \"Pakistan\" → match\n   - user_value \"PhD\", options include \"Doctorate\" → match\n6. Set confidence 0.0-1.0 based on how certain you are\n7. reasoning should be ONE short sentence\n\nOutput format: {\"matched_option\": \"exact option text or null\", \"confidence\": 0.95, \"reasoning\": \"...\"}";

  const optionsList = body.options.map(function(o: string, i: number) {
    return (i + 1) + ". " + o;
  }).join("\n");

  const userPrompt = "Field: " + (body.fieldLabel || "(unknown field)") + "\nUser's stored value: \"" + body.userValue + "\"\n\nAvailable options:\n" + optionsList + "\n\nPick the best match, or null if none fit.";

  const result = await callAI(systemPrompt, userPrompt);

  const matchedOption = result.matched_option || null;
  const confidence = Math.max(0, Math.min(1, result.confidence || 0));
  const reasoning = String(result.reasoning || "");

  const validMatch = matchedOption === null || body.options.includes(matchedOption);
  const finalMatch = validMatch ? matchedOption : null;

  await storeInCache(supabase, "ai_option_matches", body.fingerprint, {
    matched_option: finalMatch,
    confidence: confidence,
    reasoning: reasoning,
    model_used: AI_MODEL
  });

  await incrementUsage(supabase, userId);

  return jsonResponse({
    matchedOption: finalMatch,
    confidence: confidence,
    reasoning: reasoning,
    cached: false
  });
}

async function callAI(systemPrompt: string, userPrompt: string): Promise<any> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + OPENAI_API_KEY
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.1,
      max_tokens: 200,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error("OpenAI API error " + response.status + ": " + errorText);
  }

  const data = await response.json();
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) {
    throw new Error("No content in OpenAI response");
  }

  try {
    return JSON.parse(content);
  } catch (_e) {
    throw new Error("OpenAI returned invalid JSON: " + content);
  }
}

async function checkCache(supabase: any, tableName: string, fingerprint: string) {
  const { data, error } = await supabase
    .from(tableName)
    .select("*")
    .eq("fingerprint", fingerprint)
    .maybeSingle();

  if (error) {
    console.warn("Cache check failed on " + tableName + ":", error.message);
    return null;
  }
  return data;
}

async function storeInCache(supabase: any, tableName: string, fingerprint: string, fields: Record<string, unknown>) {
  await supabase.from(tableName).upsert(
    { fingerprint: fingerprint, ...fields },
    { onConflict: "fingerprint" }
  );
}

async function checkRateLimit(supabase: any, userId: string) {
  const today = new Date().toISOString().split("T")[0];
  const { data } = await supabase
    .from("ai_usage_daily")
    .select("request_count")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  const currentCount = data ? data.request_count : 0;
  return { exceeded: currentCount >= DAILY_LIMIT_PER_USER, currentCount: currentCount };
}

async function incrementUsage(supabase: any, userId: string) {
  const today = new Date().toISOString().split("T")[0];
  const { data: existing } = await supabase
    .from("ai_usage_daily")
    .select("request_count")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("ai_usage_daily")
      .update({ request_count: existing.request_count + 1, last_request_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("date", today);
  } else {
    await supabase.from("ai_usage_daily").insert({
      user_id: userId,
      date: today,
      request_count: 1
    });
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status: status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

function jsonError(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}