import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";
import type { BranchSummary, DealershipBranch, Submission } from "@/lib/types";

type BranchRow = Omit<DealershipBranch, "summary">;
type GlobalReportSummaryRow = {
  approved_submission_count: number | string | null;
  median_orcr_days: number | string | null;
  median_plate_days: number | string | null;
};
export const DEFAULT_MODERATION_ENABLED = true;

export type GlobalReportSummary = {
  approved_submission_count: number;
  median_orcr_days: number | null;
  median_plate_days: number | null;
};

function attachSummaries(
  branches: BranchRow[],
  summaries: BranchSummary[],
): DealershipBranch[] {
  const summaryByBranch = new Map(summaries.map((summary) => [summary.branch_id, summary]));

  return branches.map((branch) => ({
    ...branch,
    summary: summaryByBranch.get(branch.id) ?? null,
  }));
}

export async function getBranches(query?: string) {
  if (!hasEnvVars) {
    return { branches: [] as DealershipBranch[], error: null };
  }

  try {
    const supabase = await createClient();
    let branchQuery = supabase
      .from("dealership_branches")
      .select("id,name,city,province,address,dealership_id,dealership:dealerships(id,name,slug,website_url)")
      .order("province", { ascending: true })
      .order("city", { ascending: true })
      .order("name", { ascending: true });

    if (query) {
      branchQuery = branchQuery.or(`name.ilike.%${query}%,city.ilike.%${query}%,province.ilike.%${query}%`);
    }

    const { data: branches, error } = await branchQuery;

    if (error) {
      return { branches: [] as DealershipBranch[], error: error.message };
    }

    const branchRows = (branches ?? []) as unknown as BranchRow[];
    const branchIds = branchRows.map((branch) => branch.id);
    const { data: summaries } = branchIds.length
      ? await supabase.rpc("branch_rating_summaries", {
          p_branch_ids: branchIds,
        })
      : { data: [] };

    return {
      branches: attachSummaries(branchRows, (summaries ?? []) as BranchSummary[]),
      error: null,
    };
  } catch {
    return { branches: [] as DealershipBranch[], error: "Could not connect to database." };
  }
}

export async function getGlobalReportSummary() {
  if (!hasEnvVars) {
    return {
      summary: {
        approved_submission_count: 0,
        median_orcr_days: null,
        median_plate_days: null,
      } satisfies GlobalReportSummary,
      error: null,
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc("global_report_summary")
      .maybeSingle();

    if (error) {
      return {
        summary: {
          approved_submission_count: 0,
          median_orcr_days: null,
          median_plate_days: null,
        } satisfies GlobalReportSummary,
        error: error.message,
      };
    }

    const row = data as GlobalReportSummaryRow | null;

    return {
      summary: {
        approved_submission_count: Number(row?.approved_submission_count ?? 0),
        median_orcr_days: row?.median_orcr_days == null
          ? null
          : Number(row.median_orcr_days),
        median_plate_days: row?.median_plate_days == null
          ? null
          : Number(row.median_plate_days),
      } satisfies GlobalReportSummary,
      error: null,
    };
  } catch {
    return {
      summary: {
        approved_submission_count: 0,
        median_orcr_days: null,
        median_plate_days: null,
      } satisfies GlobalReportSummary,
      error: "Could not load report summary.",
    };
  }
}

export async function getPendingSubmissions() {
  if (!hasEnvVars) {
    return { submissions: [] as Submission[], error: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("submissions")
      .select("id,branch_id,release_date,orcr_received_date,plate_received_date,orcr_days,plate_days,public_note,submitter_email,status,created_at,branch:dealership_branches(id,name,city,province,dealership:dealerships(name,slug))")
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    return {
      submissions: (data ?? []) as unknown as Submission[],
      error: error?.message ?? null,
    };
  } catch {
    return { submissions: [] as Submission[], error: "Could not connect to database." };
  }
}

export async function getSubmissionsPage(page: number, pageSize: number) {
  if (!hasEnvVars) {
    return { submissions: [] as Submission[], count: 0, error: null };
  }

  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  try {
    const supabase = await createClient();
    const { data, error, count } = await supabase
      .from("submissions")
      .select("id,branch_id,release_date,orcr_received_date,plate_received_date,orcr_days,plate_days,public_note,submitter_email,status,created_at,reviewed_at,reviewer_note,branch:dealership_branches(id,name,city,province,dealership:dealerships(name,slug))", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(from, to);

    return {
      submissions: (data ?? []) as unknown as Submission[],
      count: count ?? 0,
      error: error?.message ?? null,
    };
  } catch {
    return {
      submissions: [] as Submission[],
      count: 0,
      error: "Could not connect to database.",
    };
  }
}

export async function getModerationEnabled() {
  if (!hasEnvVars) {
    return { enabled: DEFAULT_MODERATION_ENABLED, error: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "moderation_enabled")
      .maybeSingle();

    if (error) {
      return { enabled: DEFAULT_MODERATION_ENABLED, error: error.message };
    }

    return {
      enabled: typeof data?.value === "boolean" ? data.value : DEFAULT_MODERATION_ENABLED,
      error: null,
    };
  } catch {
    return { enabled: DEFAULT_MODERATION_ENABLED, error: "Could not load moderation settings." };
  }
}
