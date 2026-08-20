// supabase/functions/parse-resume/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY environment variable is not configured in Supabase.");
    }

    const { resumeText } = await req.json();

    if (!resumeText || typeof resumeText !== "string" || resumeText.trim().length < 50) {
      return new Response(
        JSON.stringify({ error: "Invalid resume text provided. Text must be at least 50 characters." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // System prompt defining the exact Fyllo canonical field schema
    const prompt = `You are an expert resume parser for Fyllo, an AI job application autofill platform.
Extract personal, contact, education, experience, and online presence data from the following resume.

Return ONLY a valid JSON object matching this schema (do not include markdown code blocks or additional text):
{
  "FIRST_NAME": "string or null",
  "LAST_NAME": "string or null",
  "FULL_NAME": "string or null",
  "EMAIL": "string or null",
  "PHONE": "string or null",
  "CITY": "string or null",
  "STATE": "string or null",
  "COUNTRY": "string or null",
  "POSTAL_CODE": "string or null",
  "LINKEDIN_URL": "string or null",
  "GITHUB_URL": "string or null",
  "PORTFOLIO_URL": "string or null",
  "PERSONAL_WEBSITE": "string or null",
  "CURRENT_COMPANY": "string or null",
  "CURRENT_JOB_TITLE": "string or null",
  "CURRENT_JOB_LOCATION": "string or null",
  "CURRENT_JOB_START_DATE": "YYYY-MM or null",
  "CURRENT_JOB_DESCRIPTION": "string or null",
  "YEARS_EXPERIENCE": "number as string or null (e.g., '3')",
  "UNIVERSITY": "string or null",
  "DEGREE": "string or null (e.g., 'Bachelor of Science')",
  "MAJOR": "string or null (e.g., 'Computer Science')",
  "CGPA": "string or null (e.g., '3.8')",
  "GRADUATION_YEAR": "YYYY or null"
}

Resume Text:
"""
${resumeText.slice(0, 8000)}
"""`;

    const openAiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    if (!openAiResponse.ok) {
      const errText = await openAiResponse.text();
      throw new Error(`OpenAI API error (${openAiResponse.status}): ${errText}`);
    }

    const aiData = await openAiResponse.json();
    const parsedFields = JSON.parse(aiData.choices[0].message.content);

    return new Response(
      JSON.stringify({ success: true, fields: parsedFields }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});