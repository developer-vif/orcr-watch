import { moderateSubmission, signOutAdmin, updateModerationSetting } from "@/app/actions";
import { AdminConfirmForm } from "@/components/admin-confirm-form";
import { AdminDeleteReportForm } from "@/components/admin-delete-report-form";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { getModerationEnabled, getPendingSubmissions, getSubmissionsPage } from "@/lib/data";
import { formatDate, formatDays } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Submission } from "@/lib/types";
import Link from "next/link";
import { redirect } from "next/navigation";

const REVIEW_PAGE_SIZE = 10;

function parsePage(value?: string) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function statusClassName(status: Submission["status"]) {
  switch (status) {
    case "approved":
      return "border-neutral-300 bg-neutral-100 text-neutral-900";
    case "rejected":
      return "border-neutral-300 bg-white text-neutral-700";
    case "flagged":
      return "border-neutral-900 bg-neutral-900 text-white";
    default:
      return "border-neutral-300 bg-neutral-200 text-neutral-900";
  }
}

function AdminTabs({ activeTab }: { activeTab: "queue" | "reviews" }) {
  return (
    <div className="flex w-fit rounded-md border bg-card p-1">
      <Button asChild variant={activeTab === "queue" ? "default" : "ghost"} size="sm">
        <Link href="/admin">Queue</Link>
      </Button>
      <Button asChild variant={activeTab === "reviews" ? "default" : "ghost"} size="sm">
        <Link href="/admin?tab=reviews">All reviews</Link>
      </Button>
    </div>
  );
}

function SubmissionCard({
  submission,
  showModerationActions = false,
  showDeleteAction = false,
  returnTo = "/admin?tab=reviews",
}: {
  submission: Submission;
  showModerationActions?: boolean;
  showDeleteAction?: boolean;
  returnTo?: string;
}) {
  return (
    <article className="grid gap-4 rounded-md border bg-card p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">
              {submission.branch?.dealership?.name ?? "Dealership"} - {submission.branch?.name ?? "Branch"}
            </h2>
            <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold capitalize ${statusClassName(submission.status)}`}>
              {submission.status}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {submission.branch?.city}, {submission.branch?.province}
          </p>
        </div>
        <div className="text-sm text-muted-foreground md:text-right">
          <p>Submitted {formatDate(submission.created_at.slice(0, 10))}</p>
          {submission.reviewed_at ? (
            <p>Reviewed {formatDate(submission.reviewed_at.slice(0, 10))}</p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border p-3">
          <p className="text-sm text-muted-foreground">Release</p>
          <p className="font-medium">{formatDate(submission.release_date)}</p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-sm text-muted-foreground">OR/CR timing</p>
          <p className="font-medium">{formatDays(submission.orcr_days)}</p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-sm text-muted-foreground">Plate timing</p>
          <p className="font-medium">{formatDays(submission.plate_days)}</p>
        </div>
      </div>

      {submission.public_note ? (
        <div className="rounded-md border p-3 text-sm">
          <p className="font-medium">Public note</p>
          <p className="mt-1 text-muted-foreground">{submission.public_note}</p>
        </div>
      ) : null}

      {submission.submitter_email ? (
        <div className="rounded-md border p-3 text-sm">
          <p className="font-medium">Submitter email</p>
          <p className="mt-1 text-muted-foreground">{submission.submitter_email}</p>
        </div>
      ) : null}

      {submission.reviewer_note ? (
        <div className="rounded-md border p-3 text-sm">
          <p className="font-medium">Reviewer note</p>
          <p className="mt-1 text-muted-foreground">{submission.reviewer_note}</p>
        </div>
      ) : null}

      {showModerationActions ? (
        <AdminConfirmForm
          action={moderateSubmission}
          className="flex flex-col gap-3 sm:flex-row"
          message="Apply this moderation decision?"
        >
          <input type="hidden" name="submission_id" value={submission.id} />
          <Input name="reviewer_note" placeholder="Reviewer note, optional" />
          <div className="flex gap-2">
            <Button name="status" value="approved" type="submit">
              Approve
            </Button>
            <Button name="status" value="rejected" type="submit" variant="outline">
              Reject
            </Button>
            <Button name="status" value="flagged" type="submit" variant="destructive">
              Flag
            </Button>
          </div>
        </AdminConfirmForm>
      ) : null}

      {showDeleteAction ? (
        <div className="flex justify-end border-t pt-4">
          <AdminDeleteReportForm submissionId={submission.id} returnTo={returnTo} />
        </div>
      ) : null}
    </article>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tab?: string; page?: string }>;
}) {
  const { error: moderationError, tab, page } = await searchParams;
  const activeTab = tab === "reviews" ? "reviews" : "queue";
  const reviewPage = parsePage(page);
  const reviewsPath = `/admin?tab=reviews&page=${reviewPage}`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const { data: adminProfile } = await supabase
    .from("admin_profiles")
    .select("id,email")
    .ilike("email", user.email ?? "")
    .limit(1);

  if (!adminProfile?.length) {
    redirect("/admin/login?error=not_admin");
  }

  const [
    { submissions, error },
    { enabled: moderationEnabled, error: moderationSettingsError },
    {
      submissions: reviewSubmissions,
      count: reviewCount,
      error: reviewError,
    },
  ] = await Promise.all([
    getPendingSubmissions(),
    getModerationEnabled(),
    getSubmissionsPage(reviewPage, REVIEW_PAGE_SIZE),
  ]);
  const totalReviewPages = Math.max(1, Math.ceil(reviewCount / REVIEW_PAGE_SIZE));

  if (activeTab === "reviews" && reviewPage > totalReviewPages) {
    redirect(`/admin?tab=reviews&page=${totalReviewPages}`);
  }

  return (
    <PageShell>
      <div className="grid gap-6">
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold">Admin reviews</h1>
          <p className="max-w-2xl text-muted-foreground">
            Review anonymous timing reports before they affect public dealership ratings.
          </p>
          <AdminConfirmForm action={signOutAdmin} message="Sign out of admin?">
            <Button type="submit" variant="outline" size="sm" className="w-fit">
              Sign out
            </Button>
          </AdminConfirmForm>
        </div>

        <AdminTabs activeTab={activeTab} />

        {error || moderationError || reviewError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-950">
            {error ?? moderationError ?? reviewError}
          </div>
        ) : null}

        {moderationSettingsError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-950">
            {moderationSettingsError}
          </div>
        ) : null}

        <form action={updateModerationSetting} className="grid gap-3 rounded-md border p-5">
          <div className="flex items-start gap-3">
            <Checkbox
              id="moderation_enabled"
              name="moderation_enabled"
              defaultChecked={moderationEnabled}
            />
            <div className="grid gap-1">
              <label htmlFor="moderation_enabled" className="text-sm font-medium">
                Enable moderation queue
              </label>
              <p className="text-sm text-muted-foreground">
                When enabled, new reports stay pending until approved. When disabled, new reports
                are approved immediately and affect public scores.
              </p>
            </div>
          </div>
          <Button type="submit" variant="outline" size="sm" className="w-fit">
            Save moderation setting
          </Button>
        </form>

        {activeTab === "queue" ? (
          submissions.length > 0 ? (
            <div className="grid gap-4">
              {submissions.map((submission) => (
                <SubmissionCard
                  key={submission.id}
                  submission={submission}
                  showModerationActions
                />
              ))}
            </div>
          ) : (
            <div className="rounded-md border p-6 text-sm text-muted-foreground">No pending reports right now.</div>
          )
        ) : (
          <section className="grid gap-4">
            <div className="flex flex-col gap-2 rounded-md border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold">All reviews</h2>
                <p className="text-sm text-muted-foreground">
                  {reviewCount} total report{reviewCount === 1 ? "" : "s"} · page {reviewPage} of {totalReviewPages}
                </p>
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/admin?tab=reviews&page=${Math.max(1, reviewPage - 1)}`}
                    aria-disabled={reviewPage <= 1}
                    className={reviewPage <= 1 ? "pointer-events-none opacity-50" : undefined}
                  >
                    Previous
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/admin?tab=reviews&page=${Math.min(totalReviewPages, reviewPage + 1)}`}
                    aria-disabled={reviewPage >= totalReviewPages}
                    className={reviewPage >= totalReviewPages ? "pointer-events-none opacity-50" : undefined}
                  >
                    Next
                  </Link>
                </Button>
              </div>
            </div>

            {reviewSubmissions.length > 0 ? (
              reviewSubmissions.map((submission) => (
                <SubmissionCard
                  key={submission.id}
                  submission={submission}
                  showDeleteAction
                  returnTo={reviewsPath}
                />
              ))
            ) : (
              <div className="rounded-md border p-6 text-sm text-muted-foreground">No reviews found.</div>
            )}
          </section>
        )}
      </div>
    </PageShell>
  );
}
