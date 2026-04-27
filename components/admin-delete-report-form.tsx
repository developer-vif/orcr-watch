"use client";

import { Trash2 } from "lucide-react";
import { deleteSubmission } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function AdminDeleteReportForm({
  submissionId,
  returnTo,
}: {
  submissionId: string;
  returnTo: string;
}) {
  return (
    <form
      action={deleteSubmission}
      onSubmit={(event) => {
        if (!window.confirm("Delete this report permanently?")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="submission_id" value={submissionId} />
      <input type="hidden" name="return_to" value={returnTo} />
      <Button type="submit" variant="destructive" size="sm">
        <Trash2 className="size-4" aria-hidden="true" />
        Delete report
      </Button>
    </form>
  );
}
