"use client";

import React, { useState } from "react";
import { Upload, FileText, Check, Loader2, AlertCircle, X } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { CANONICAL_FIELD_LABELS } from "@formmemory/types";
import { createClient } from "@/lib/supabase/client";

// Set worker source for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

interface ResumeImportDialogProps {
  profileId: string;
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

interface ExtractedField {
  canonicalField: string;
  value: string;
  label: string;
  selected: boolean;
}

export function ResumeImportDialog({
  profileId,
  isOpen,
  onClose,
  onImportSuccess,
}: ResumeImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"upload" | "preview">("upload");
  const [extractedFields, setExtractedFields] = useState<ExtractedField[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  // Extract raw text from PDF in browser
  async function extractTextFromPdf(pdfFile: File): Promise<string> {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(" ");
      fullText += pageText + "\n";
    }

    return fullText;
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith(".pdf") && !selectedFile.name.endsWith(".txt")) {
      setError("Please upload a .pdf or .txt file.");
      return;
    }

    setFile(selectedFile);
    setError(null);
  }

  async function handleParseResume() {
    if (!file) return;
    setLoading(true);
    setError(null);

    try {
      let rawText = "";

      if (file.name.endsWith(".pdf")) {
        rawText = await extractTextFromPdf(file);
      } else {
        rawText = await file.text();
      }

      if (rawText.trim().length < 50) {
        throw new Error("Could not extract enough text from file. Please ensure it's not a scanned image PDF.");
      }

      // Call Supabase Edge Function
      const supabase = createClient();
      const { data, error: functionError } = await supabase.functions.invoke("parse-resume", {
        body: { resumeText: rawText },
      });

      if (functionError) throw functionError;
      if (!data?.success) throw new Error(data?.error || "Failed to parse resume.");

      // Format parsed AI fields into a list for the user to review
      const parsed = data.fields as Record<string, string | null>;
      const fieldsList: ExtractedField[] = [];

      for (const [canonicalField, value] of Object.entries(parsed)) {
        if (value && typeof value === "string" && value.trim().length > 0) {
          fieldsList.push({
            canonicalField,
            value: value.trim(),
            label: (CANONICAL_FIELD_LABELS as any)[canonicalField] || canonicalField,
            selected: true,
          });
        }
      }

      if (fieldsList.length === 0) {
        throw new Error("AI could not detect specific fields in this resume. Try typing them manually.");
      }

      setExtractedFields(fieldsList);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Failed to process resume.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveFields() {
    const selectedFields = extractedFields.filter((f) => f.selected);
    if (selectedFields.length === 0) return;

    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();

      // Bulk insert into profile_fields
      const recordsToInsert = selectedFields.map((f) => ({
        profile_id: profileId,
        user_id: userData?.user?.id || null,
        canonical_field: f.canonicalField,
        encrypted_value: f.value, // Dashboard relies on sync or server-side policy
        value_hash: `${f.canonicalField}_${f.value.slice(0, 10)}`,
        is_preferred: true,
      }));

      const { error: insertError } = await supabase
        .from("profile_fields")
        .upsert(recordsToInsert);

      if (insertError) throw insertError;

      onImportSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to save profile fields.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-gray-100">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Import Resume with AI</h2>
              <p className="text-xs text-gray-500">Auto-fill your profile in 5 seconds</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-100 flex items-start gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: UPLOAD */}
        {step === "upload" && (
          <div className="mt-6 space-y-4">
            <div className="border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center hover:border-purple-400 transition-colors">
              <input
                type="file"
                accept=".pdf,.txt"
                onChange={handleFileChange}
                className="hidden"
                id="resume-file-input"
              />
              <label htmlFor="resume-file-input" className="cursor-pointer flex flex-col items-center">
                <Upload className="w-8 h-8 text-purple-600 mb-2" />
                <span className="text-sm font-semibold text-gray-700">
                  {file ? file.name : "Click to upload resume (PDF or TXT)"}
                </span>
                <span className="text-xs text-gray-400 mt-1">Maximum file size: 5MB</span>
              </label>
            </div>

            <button
              onClick={handleParseResume}
              disabled={!file || loading}
              className="w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Extracting data with AI...</span>
                </>
              ) : (
                <span>Extract & Import Profile</span>
              )}
            </button>
          </div>
        )}

        {/* STEP 2: PREVIEW & CONFIRM */}
        {step === "preview" && (
          <div className="mt-6 space-y-4">
            <p className="text-xs text-gray-600">
              Check the fields extracted from your resume before saving:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {extractedFields.map((field, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50/50 hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <input
                      type="checkbox"
                      checked={field.selected}
                      onChange={(e) => {
                        const updated = [...extractedFields];
                        updated[idx]!.selected = e.target.checked;
                        setExtractedFields(updated);
                      }}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                    />
                    <div className="truncate">
                      <p className="text-xs font-bold text-gray-800">{field.label}</p>
                      <p className="text-xs text-gray-500 truncate">{field.value}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setStep("upload")}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold text-xs hover:bg-gray-50"
              >
                Back
              </button>
              <button
                onClick={handleSaveFields}
                disabled={saving || extractedFields.filter((f) => f.selected).length === 0}
                className="flex-2 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Save {extractedFields.filter((f) => f.selected).length} Fields</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}