import { PageShell } from "@/components/page-shell";
import { AdminLoginForm } from "@/app/admin/login/admin-login-form";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const initialError =
    error === "not_admin" ? "This account is not configured as an admin." : null;

  return (
    <PageShell>
      <div className="mx-auto grid max-w-md gap-6">
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold">Admin sign in</h1>
          <p className="text-sm text-muted-foreground">
            Enter an email listed in admin_profiles and the one-time code sent by Supabase.
          </p>
        </div>

        <AdminLoginForm initialError={initialError} />
      </div>
    </PageShell>
  );
}
