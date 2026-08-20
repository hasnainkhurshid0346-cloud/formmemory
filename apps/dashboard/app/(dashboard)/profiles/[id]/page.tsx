import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { CanonicalFieldType } from "@formmemory/types";
import { createClient } from "@/lib/supabase/server";
import { ProfileFieldsSection } from "@/components/profiles/ProfileFieldsSection";
import { EditProfileNameForm } from "@/components/profiles/EditProfileNameForm";
import { DeleteProfileButton } from "@/components/profiles/DeleteProfileButton";
import { AddFieldButton } from "@/components/profiles/AddFieldButton";
import {
  CATEGORY_ORDER,
  CATEGORY_LABELS,
  getCategoryForField,
  type FieldCategory,
} from "@/lib/field-categories";

interface Props {
  params: { id: string };
}

interface ProfileFieldRow {
  id: string;
  profile_id: string;
  user_id: string;
  canonical_field: string;
  label: string | null;
  encrypted_value: string;
  value_hash: string;
  is_preferred: boolean;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export default async function ProfileDetailPage({ params }: Props) {
  const supabase = createClient();

  const [{ data: profile }, { data: fields }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, description, is_default")
      .eq("id", params.id)
      .is("deleted_at", null)
      .single(),
    supabase
      .from("profile_fields")
      .select("*")
      .eq("profile_id", params.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
  ]);

  if (!profile) {
    notFound();
  }

  // Explicit type — fixes "Object is possibly null" errors
  const allFields: ProfileFieldRow[] = (fields ?? []) as ProfileFieldRow[];

  const fieldsByCategory: Record<FieldCategory, ProfileFieldRow[]> = {
    identity: [],
    contact: [],
    address: [],
    education: [],
    employment: [],
    online_presence: [],
    job_experience: [],
    compensation: [],
    availability: [],
    work_authorization: [],
    files: [],
    cover_letter: [],
    references: [],
    eeo_demographics: [],
    legal_questions: [],
    referral: [],
    personal: [],
    family: [],
    document: [],
    custom: [],
  };

  allFields.forEach((field) => {
    const category = getCategoryForField(
      field.canonical_field as CanonicalFieldType,
    );
    fieldsByCategory[category].push(field);
  });

  const totalFields = allFields.length;

  return (
    <div>
      {/* Back link */}
      <Link
        href="/profiles"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-800 mb-6"
      >
        <ArrowLeft size={13} />
        All profiles
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div className="flex-1 min-w-0">
          <EditProfileNameForm
            profileId={profile.id}
            initialName={profile.name}
            initialDescription={profile.description}
            isDefault={profile.is_default}
          />
          <div className="text-sm text-neutral-500 mt-2">
            {totalFields} {totalFields === 1 ? "field" : "fields"} stored
          </div>
        </div>

        {!profile.is_default && (
          <DeleteProfileButton
            profileId={profile.id}
            profileName={profile.name}
          />
        )}
      </div>

      {/* Add Field CTA */}
      <div className="mb-8">
        <AddFieldButton profileId={profile.id} />
      </div>

      {/* Fields grouped by category */}
      {totalFields === 0 ? (
        <EmptyFieldsState />
      ) : (
        <div className="space-y-6">
          {CATEGORY_ORDER.filter((cat) => fieldsByCategory[cat].length > 0).map(
            (category) => (
              <ProfileFieldsSection
                key={category}
                profileId={profile.id}
                categoryLabel={CATEGORY_LABELS[category]}
                fields={fieldsByCategory[category]}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}

function EmptyFieldsState() {
  return (
    <div className="bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-12 text-center">
      <h3 className="text-base font-semibold text-neutral-900 mb-1">
        No fields yet
      </h3>
      <p className="text-sm text-neutral-500 max-w-sm mx-auto">
        Add your first field to start filling forms faster.
      </p>
    </div>
  );
}
