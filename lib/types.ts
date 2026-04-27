export type BranchSummary = {
  branch_id: string;
  approved_submission_count: number;
  median_orcr_days: number | null;
  median_plate_days: number | null;
  orcr_score: number | null;
  plate_score: number | null;
  overall_score: number | null;
  confidence: "none" | "low" | "medium" | "high";
};

export type DealershipBranch = {
  id: string;
  name: string;
  city: string;
  province: string;
  address: string | null;
  dealership_id: string;
  dealership?: {
    id: string;
    name: string;
    slug: string;
    website_url: string | null;
  };
  summary?: BranchSummary | null;
};

export type OsmResult = {
  osm_id: string;
  name: string;
  city: string;
  province: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  summary?: {
    overall_score: number | null;
    median_orcr_days: number | null;
    median_plate_days: number | null;
    approved_submission_count: number;
    confidence: string;
  } | null;
};

export type Submission = {
  id: string;
  branch_id: string;
  release_date: string;
  orcr_received_date: string | null;
  plate_received_date: string | null;
  orcr_days: number | null;
  plate_days: number | null;
  public_note: string | null;
  submitter_email: string | null;
  status: "pending" | "approved" | "rejected" | "flagged";
  created_at: string;
  reviewed_at?: string | null;
  reviewer_note?: string | null;
  branch?: {
    id: string;
    name: string;
    city: string;
    province: string;
    dealership?: {
      name: string;
      slug: string;
    };
  };
};
