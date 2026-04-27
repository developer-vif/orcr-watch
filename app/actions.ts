"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OSM_ID_REGEX = /^\d{1,15}$/;
const MAX_NAME_LENGTH = 160;
const MAX_LOCATION_LENGTH = 120;
const MAX_ADDRESS_LENGTH = 240;
const MAX_PUBLIC_NOTE_LENGTH = 500;
const MAX_REVIEWER_NOTE_LENGTH = 500;

function getRequiredString(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${key} is required`);
  }
  return value.trim();
}

function getOptionalString(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  return value.trim();
}

function truncateNullable(value: string | null, maxLength: number) {
  if (!value) return null;
  return value.slice(0, maxLength);
}

function parseDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearValue, monthValue, dayValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function validatePastOrTodayDate(value: string | null, label: string) {
  if (!value) return null;

  const date = parseDateOnly(value);
  if (!date) return `${label} must be a valid date.`;

  const today = new Date();
  const todayDateOnly = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  if (date.getTime() > todayDateOnly.getTime()) {
    return `${label} cannot be in the future.`;
  }

  return null;
}

async function requireAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    redirect("/admin/login");
  }

  const { data } = await supabase
    .from("admin_profiles")
    .select("id")
    .ilike("email", user.email)
    .limit(1);

  if (!data?.length) {
    redirect("/admin/login?error=not_admin");
  }
}

export async function createSubmissionWithBranch(
  formData: FormData,
): Promise<{ success: boolean; error?: string }> {
  let osmName: string;
  let releaseDate: string;
  try {
    osmName = getRequiredString(formData, "osm_name");
    releaseDate = getRequiredString(formData, "release_date");
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Missing required fields" };
  }

  const osmCity = getOptionalString(formData, "osm_city") ?? "";
  const osmProvince = getOptionalString(formData, "osm_province") ?? "";
  const osmAddress = getOptionalString(formData, "osm_address");
  const osmId = getOptionalString(formData, "osm_id");
  const orcrReceivedDate = getOptionalString(formData, "orcr_received_date");
  const plateReceivedDate = getOptionalString(formData, "plate_received_date");
  const publicNote = truncateNullable(getOptionalString(formData, "public_note"), MAX_PUBLIC_NOTE_LENGTH);
  const sanitizedCity = osmCity.slice(0, MAX_LOCATION_LENGTH);
  const sanitizedProvince = osmProvince.slice(0, MAX_LOCATION_LENGTH);
  const sanitizedAddress = truncateNullable(osmAddress, MAX_ADDRESS_LENGTH);
  const dateError =
    validatePastOrTodayDate(releaseDate, "Vehicle release date") ??
    validatePastOrTodayDate(orcrReceivedDate, "OR/CR received date") ??
    validatePastOrTodayDate(plateReceivedDate, "Plate received date");

  if (dateError) {
    return { success: false, error: dateError };
  }

  if (orcrReceivedDate && orcrReceivedDate < releaseDate) {
    return { success: false, error: "OR/CR received date cannot be before the vehicle release date." };
  }
  if (plateReceivedDate && plateReceivedDate < releaseDate) {
    return { success: false, error: "Plate received date cannot be before the vehicle release date." };
  }

  if (!OSM_ID_REGEX.test(osmId ?? "")) {
    return { success: false, error: "Select a dealership from the search results." };
  }

  if (osmName.length > MAX_NAME_LENGTH) {
    return { success: false, error: "Dealership name is too long." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.email) {
    await supabase.auth.signOut();
    return { success: false, error: "Verify your email before submitting." };
  }

  try {
    const { error: submissionError } = await supabase.rpc("submit_report_with_branch", {
      p_osm_id: osmId,
      p_osm_name: osmName,
      p_osm_city: sanitizedCity,
      p_osm_province: sanitizedProvince,
      p_osm_address: sanitizedAddress,
      p_release_date: releaseDate,
      p_orcr_received_date: orcrReceivedDate || null,
      p_plate_received_date: plateReceivedDate || null,
      p_public_note: publicNote,
    });

    if (submissionError) {
      return { success: false, error: submissionError.message };
    }
  } finally {
    await supabase.auth.signOut();
  }

  revalidatePath("/");
  return { success: true };
}

export async function moderateSubmission(formData: FormData) {
  const submissionId = getRequiredString(formData, "submission_id");
  const status = getRequiredString(formData, "status");

  if (!["approved", "rejected", "flagged"].includes(status)) {
    throw new Error("Unsupported moderation status");
  }

  const supabase = await createClient();
  await requireAdmin(supabase);

  const { error } = await supabase
    .from("submissions")
    .update({
      status,
      reviewed_at: new Date().toISOString(),
      reviewer_note: truncateNullable(
        getOptionalString(formData, "reviewer_note"),
        MAX_REVIEWER_NOTE_LENGTH,
      ),
    })
    .eq("id", submissionId);

  if (error) {
    redirect(`/admin?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

function getAdminReturnPath(formData: FormData) {
  const returnTo = getOptionalString(formData, "return_to");
  if (returnTo === "/admin" || returnTo?.startsWith("/admin?")) {
    return returnTo;
  }
  return "/admin?tab=reviews";
}

export async function deleteSubmission(formData: FormData) {
  const submissionId = getRequiredString(formData, "submission_id");
  const returnTo = getAdminReturnPath(formData);

  if (!UUID_REGEX.test(submissionId)) {
    redirect(`/admin?tab=reviews&error=${encodeURIComponent("Invalid submission id.")}`);
  }

  const supabase = await createClient();
  await requireAdmin(supabase);

  const { error } = await supabase
    .from("submissions")
    .delete()
    .eq("id", submissionId);

  if (error) {
    redirect(`/admin?tab=reviews&error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/admin");
  revalidatePath("/");
  redirect(returnTo);
}

export async function updateModerationSetting(formData: FormData) {
  const moderationEnabled = formData.get("moderation_enabled") === "on";
  const supabase = await createClient();
  await requireAdmin(supabase);

  const { error } = await supabase
    .from("app_settings")
    .update({
      value: moderationEnabled,
      updated_at: new Date().toISOString(),
    })
    .eq("key", "moderation_enabled");

  if (error) {
    redirect(`/admin?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/");
  redirect("/admin");
}

export async function signOutAdmin() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
