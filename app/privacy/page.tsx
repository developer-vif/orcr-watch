import { PageShell } from "@/components/page-shell";

const guidelines = [
  "Submit only the vehicle release date and the dates when OR/CR or plates were received.",
  "Do not enter plate numbers, VIN, full names, uploaded documents, phone numbers, addresses, or employee names.",
  "Keep notes short, factual, and free of accusations that cannot be verified.",
  "Reports stay pending until an admin reviews them.",
  "Approved reports affect aggregate ratings, not individual public profiles.",
  "Your email is used for verification and moderation reference. It is not shown publicly or shared with third parties.",
];

export default function PrivacyPage() {
  return (
    <PageShell>
      <div className="grid max-w-3xl gap-6">
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold">Submission guidelines</h1>
          <p className="text-muted-foreground">
            This directory is for dealership document timing, not personal complaints or sensitive records.
          </p>
        </div>

        <section className="grid gap-3">
          <h2 className="text-xl font-semibold">What to share</h2>
          <ul className="grid gap-3 text-muted-foreground">
            {guidelines.map((item) => (
              <li key={item} className="rounded-md border p-4">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-3">
          <h2 className="text-xl font-semibold">Moderation</h2>
          <p className="text-muted-foreground">
            Admins can approve, reject, or flag reports. Public scores use approved reports only, so pending or rejected entries never affect dealership ratings.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
