"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, FileUp, Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ResumeImportDialog } from "@/components/profiles/ResumeImportDialog";
import { CANONICAL_FIELD_LABELS } from "@formmemory/types";

interface ProfileField {
  id: string;
  canonical_field: string;
  label: string | null;
  encrypted_value: string;
  is_preferred: boolean;
}

interface Profile {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
}

/**
 * Helper to display values nicely:
 * If the value is raw encrypted JSON, unmasks/parses or displays clean representation.
 */
function formatFieldValue(rawValue: string): string {
  if (!rawValue) return "";
  if (rawValue.startsWith("{") && rawValue.includes("ciphertext")) {
    try {
      const parsed = JSON.parse(rawValue);
      if (parsed.version === 1) {
        return "🔒 Encrypted Field (Synced from Extension)";
      }
    } catch {
      // not json
    }
  }
  return rawValue;
}

export default function ProfileDetailPage() {
  const params = useParams();
  const profileId = params?.id as string;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [loading, setLoading] = useState(true);
  const [showResumeImport, setShowResumeImport] = useState(false);

  useEffect(() => {
    if (profileId) {
      void loadProfileData();
    }
  }, [profileId]);

  async function loadProfileData() {
    setLoading(true);
    const supabase = createClient();

    // 1. Fetch Profile info
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", profileId)
      .single();

    if (profileData) {
      setProfile(profileData);
    }

    // 2. Fetch Profile fields
    const { data: fieldsData } = await supabase
      .from("profile_fields")
      .select("*")
      .eq("profile_id", profileId)
      .is("deleted_at", null);

    if (fieldsData) {
      setFields(fieldsData);
    }

    setLoading(false);
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-gray-500">Loading profile details...</div>;
  }

  if (!profile) {
    return <div className="p-8 text-center text-sm text-gray-500">Profile not found.</div>;
  }

  // Group fields by category
  const groupedFields: Record<string, ProfileField[]> = {};
  for (const field of fields) {
    const cat = field.canonical_field.startsWith("LINKEDIN") || field.canonical_field.startsWith("GITHUB")
      ? "ONLINE PRESENCE"
      : field.canonical_field.startsWith("CURRENT_JOB") || field.canonical_field.startsWith("WORK")
      ? "JOB EXPERIENCE"
      : field.canonical_field.startsWith("UNIVERSITY") || field.canonical_field.startsWith("DEGREE")
      ? "EDUCATION"
      : "GENERAL";

    if (!groupedFields[cat]) groupedFields[cat] = [];
    groupedFields[cat]!.push(field);
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Back button */}
      <Link href="/profiles" className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:underline">
        ← All profiles
      </Link>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{profile.name}</h1>
            {profile.is_default && (
              <span className="px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase text-purple-700 bg-purple-100 rounded-full">
                DEFAULT
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {fields.length} {fields.length === 1 ? "field" : "fields"} stored
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowResumeImport(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <FileUp className="w-4 h-4" />
            <span>Import Resume (AI)</span>
          </button>

          <button className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm">
            <Plus className="w-4 h-4" />
            <span>Add field</span>
          </button>
        </div>
      </div>

      {/* Fields List */}
      <div className="space-y-6">
        {Object.keys(groupedFields).length === 0 ? (
          <div className="p-8 text-center border-2 border-dashed border-gray-200 rounded-2xl">
            <p className="text-sm font-semibold text-gray-700">No fields stored in this profile</p>
            <p className="text-xs text-gray-400 mt-1">Import a resume or add fields manually to start autofilling.</p>
          </div>
        ) : (
          Object.entries(groupedFields).map(([category, catFields]) => (
            <div key={category} className="space-y-2">
              <h3 className="text-[11px] font-bold tracking-wider uppercase text-gray-400">
                {category}
              </h3>
              <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 shadow-sm overflow-hidden">
                {catFields.map((field) => (
                  <div key={field.id} className="p-4 flex items-center justify-between hover:bg-gray-50/50">
                    <div>
                      <p className="text-xs font-bold text-gray-800">
                        {(CANONICAL_FIELD_LABELS as any)[field.canonical_field] || field.canonical_field}
                        {field.label && <span className="text-gray-400 font-normal ml-1">· {field.label}</span>}
                      </p>
                      <p className="text-xs text-gray-600 mt-1 font-mono">
                        {formatFieldValue(field.encrypted_value)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Resume Import Dialog Modal */}
      <ResumeImportDialog
        profileId={profileId}
        isOpen={showResumeImport}
        onClose={() => setShowResumeImport(false)}
        onImportSuccess={() => {
          void loadProfileData();
        }}
      />
    </div>
  );
}