"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Loader2, Mail, MapPin, Search, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createSubmissionWithBranch } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeTextarea } from "@/components/native-textarea";
import { formatDate, formatDays } from "@/lib/format";
import type { OsmResult } from "@/lib/types";

type OtpStep = "idle" | "codeSent" | "reviewing" | "verifying" | "submitting";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TILE_ZOOM = 16;

function lonToTileX(lon: number, zoom: number) {
  return Math.floor(((lon + 180) / 360) * 2 ** zoom);
}

function latToTileY(lat: number, zoom: number) {
  const latRad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * 2 ** zoom,
  );
}

function TilePreview({ lat, lon }: { lat: number; lon: number }) {
  const cx = lonToTileX(lon, TILE_ZOOM);
  const cy = latToTileY(lat, TILE_ZOOM);
  const tiles = [-1, 0, 1].flatMap((row) =>
    [-1, 0, 1].map((col) => ({ key: `${row}:${col}`, x: cx + col, y: cy + row })),
  );
  return (
    <div className="relative h-36 w-full overflow-hidden rounded-md border bg-neutral-200">
      <div className="grid h-full w-full scale-110 grid-cols-3 grid-rows-3 opacity-95">
        {tiles.map((t) => (
          <Image
            key={t.key}
            src={`https://tile.openstreetmap.org/${TILE_ZOOM}/${t.x}/${t.y}.png`}
            alt=""
            aria-hidden="true"
            width={256}
            height={256}
            unoptimized
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ))}
      </div>
      <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black shadow-md" />
    </div>
  );
}

function formatReportCount(count: number) {
  return `${count} approved report${count === 1 ? "" : "s"}`;
}

function daysBetween(from: string, to: string): number | null {
  if (!from || !to) return null;
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000));
}

export function SubmitSection() {
  const formRef = useRef<HTMLFormElement>(null);
  const [submitted, setSubmitted] = useState(false);

  // Combobox state
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OsmResult[]>([]);
  const [selected, setSelected] = useState<OsmResult | null>(null);
  const [comboOpen, setComboOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  // OTP state
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [otpStep, setOtpStep] = useState<OtpStep>("idle");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [releaseDate, setReleaseDate] = useState("");
  const [orcrReceivedDate, setOrcrReceivedDate] = useState("");
  const [plateReceivedDate, setPlateReceivedDate] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  // Debounced dealership search
  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setComboOpen(false);
      return;
    }

    // Skip re-searching when query was set by a selection
    if (selected && query === selected.name) return;

    const timer = setTimeout(() => {
      setSearching(true);
      fetch(`/api/dealerships?q=${encodeURIComponent(query)}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data: OsmResult[]) => {
          setResults(data);
          setComboOpen(true);
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 350);

    return () => clearTimeout(timer);
  }, [query, selected]);

  useEffect(() => {
    if (!submitted) return;

    const timer = setTimeout(() => {
      setSubmitted(false);
    }, 5000);

    return () => clearTimeout(timer);
  }, [submitted]);

  function selectResult(result: OsmResult) {
    setSelected(result);
    setQuery(result.name);
    setComboOpen(false);
  }

  useEffect(() => {
    function handleDealershipSelection(event: Event) {
      const result = (event as CustomEvent<OsmResult>).detail;
      if (!result?.osm_id || !result.name) return;
      setResults([result]);
      selectResult(result);
    }

    window.addEventListener("orcr:select-dealership", handleDealershipSelection);
    return () => {
      window.removeEventListener("orcr:select-dealership", handleDealershipSelection);
    };
  }, []);

  const isEmailValid = EMAIL_REGEX.test(email);
  const areDatesComplete =
    releaseDate.trim() !== "" &&
    orcrReceivedDate.trim() !== "" &&
    plateReceivedDate.trim() !== "";
  const canSendCode =
    isEmailValid && areDatesComplete && otpStep === "idle" && !sending;
  const canReview =
    Boolean(selected) &&
    isEmailValid &&
    areDatesComplete &&
    code.length >= 6 &&
    otpStep === "codeSent";

  async function handleSendCode() {
    if (!canSendCode) return;
    setError(null);
    setSending(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) {
        setError(error.message);
      } else {
        setOtpStep("codeSent");
      }
    } catch {
      setError("Could not send code — check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  function handleReview() {
    if (!selected || !formRef.current) return;
    const fd = new FormData(formRef.current);
    setReviewNote((fd.get("public_note") as string)?.trim() ?? "");
    setOtpStep("reviewing");
  }

  async function handleSubmit() {
    if (!selected || !formRef.current) return;
    setError(null);
    setOtpStep("verifying");

    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });

      if (otpError) {
        setError(otpError.message);
        setOtpStep("codeSent");
        return;
      }
    } catch {
      setError("Could not verify code — check your connection and try again.");
      setOtpStep("codeSent");
      return;
    }

    setOtpStep("submitting");
    const formData = new FormData(formRef.current);
    formData.set("osm_id", selected.osm_id);
    formData.set("osm_name", selected.name);
    formData.set("osm_city", selected.city);
    formData.set("osm_province", selected.province);
    formData.set("osm_address", selected.address ?? "");
    try {
      const result = await createSubmissionWithBranch(formData);
      if (result?.success) {
        formRef.current.reset();
        setSubmitted(true);
        setQuery("");
        setResults([]);
        setSelected(null);
        setComboOpen(false);
        setEmail("");
        setCode("");
        setReleaseDate("");
        setOrcrReceivedDate("");
        setPlateReceivedDate("");
        setReviewNote("");
        setOtpStep("idle");
      } else {
        setError(result?.error ?? "Submission failed. Please try again.");
        setOtpStep("codeSent");
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Submission failed. Please try again.",
      );
      setOtpStep("codeSent");
    }
  }

  const isProcessing = otpStep === "verifying" || otpStep === "submitting";

  return (
    <section id="submit" className="grid gap-6 scroll-mt-20">
      <div className="grid gap-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">
          Add timing data
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Submit a report</h2>
        <p className="max-w-2xl text-muted-foreground">
          Share only timing details. Do not include plate numbers, VIN, uploaded documents, or personal identity.
        </p>
      </div>

      {submitted ? (
        <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <p>Thanks. Your report is pending review before it affects public ratings.</p>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-950">{error}</div>
      ) : null}

      <form
        ref={formRef}
        className="grid gap-5 rounded-lg border bg-card p-5 shadow-xl shadow-primary/5 md:p-6"
        onSubmit={(e) => e.preventDefault()}
      >
        {/* Dealership combobox */}
        <div className="grid gap-3 rounded-md border bg-secondary/35 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-md bg-primary/10 text-primary">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div>
              <Label htmlFor="dealership-search">Dealership</Label>
              <p className="text-xs text-muted-foreground">Pick the exact branch from OpenStreetMap results.</p>
            </div>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="dealership-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
              }}
              placeholder="Search for a dealership..."
              autoComplete="off"
              className="pl-9"
            />
            {searching ? (
              <p className="mt-1 text-xs text-muted-foreground">Searching...</p>
            ) : null}
            {comboOpen && results.length > 0 ? (
              <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-popover shadow-xl">
                {results.map((r) => (
                  <li key={r.osm_id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                      onMouseDown={(e) => { e.preventDefault(); selectResult(r); }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium">{r.name}</p>
                        <span className="shrink-0 text-xs font-medium text-primary">
                          {formatReportCount(r.summary?.approved_submission_count ?? 0)}
                        </span>
                      </div>
                      {(r.address || r.city || r.province) ? (
                        <p className="text-xs text-muted-foreground">
                          {[r.address, r.city, r.province].filter(Boolean).join(", ")}
                        </p>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {selected ? (
            <div className="grid gap-2">
              <div className="rounded-md border bg-card p-3">
                <p className="font-medium">{selected.name}</p>
                <p className="text-sm text-muted-foreground">
                  {[selected.address, selected.city, selected.province].filter(Boolean).join(", ")}
                </p>
              </div>
              {selected.lat && selected.lon ? (
                <div className="grid gap-1">
                  <TilePreview lat={selected.lat} lon={selected.lon} />
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${selected.lat}&mlon=${selected.lon}#map=17/${selected.lat}/${selected.lon}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted-foreground hover:underline"
                  >
                    View larger map ↗
                  </a>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Dates */}
        <div className="grid gap-4 rounded-md border p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-md bg-neutral-200 text-foreground">
              <Clock3 className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium">Timeline</p>
              <p className="text-xs text-muted-foreground">Dates are converted into median wait-time signals.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="release_date">Vehicle release date</Label>
              <DatePicker
                id="release_date"
                name="release_date"
                required
                placeholder="Select release date"
                value={releaseDate}
                onChange={setReleaseDate}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="orcr_received_date">OR/CR received</Label>
              <DatePicker
                id="orcr_received_date"
                name="orcr_received_date"
                required
                placeholder="Select OR/CR date"
                value={orcrReceivedDate}
                onChange={setOrcrReceivedDate}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="plate_received_date">Plate received</Label>
              <DatePicker
                id="plate_received_date"
                name="plate_received_date"
                required
                placeholder="Select plate date"
                value={plateReceivedDate}
                onChange={setPlateReceivedDate}
              />
            </div>
          </div>
        </div>

        {/* Note */}
        <div className="grid gap-2">
          <Label htmlFor="public_note">Optional note</Label>
          <NativeTextarea
            id="public_note"
            name="public_note"
            maxLength={500}
            placeholder="Keep it factual. No names, plate numbers, VIN, or document images."
          />
        </div>

        {/* OTP + review section */}
        <div className="grid gap-4 rounded-md border bg-secondary/25 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-md bg-neutral-200 text-foreground">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium">Verify to submit</p>
              <p className="text-xs text-muted-foreground">Email verification limits duplicate and low-quality reports.</p>
            </div>
          </div>
          <div className="grid gap-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email"
                  disabled={otpStep !== "idle"}
                  autoComplete="email"
                  className="pl-9"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleSendCode}
                disabled={!canSendCode}
              >
                {sending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  "Send code"
                )}
              </Button>
            </div>
            {email && !isEmailValid ? (
              <p className="text-xs text-destructive">Enter a valid email address.</p>
            ) : null}
            {!areDatesComplete ? (
              <p className="text-xs text-muted-foreground">
                Select all three dates before verification and submission.
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Your email is used for verification and moderation reference. It is not shown publicly or shared with third parties.
            </p>

            {otpStep === "codeSent" ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  autoComplete="one-time-code"
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={handleReview}
                  disabled={!canReview}
                >
                  Review &amp; submit
                </Button>
              </div>
            ) : null}

            {(otpStep === "reviewing" || isProcessing) ? (
              <div className="grid gap-3">
                <div className="grid gap-3 rounded-md border bg-card p-4 text-sm shadow-sm">
                  <div>
                    <p className="font-semibold">{selected?.name}</p>
                    {selected && (selected.address || selected.city || selected.province) ? (
                      <p className="text-xs text-muted-foreground">
                        {[selected.address, selected.city, selected.province].filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Release date</p>
                      <p className="font-medium">{formatDate(releaseDate)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">OR/CR received</p>
                      <p className="font-medium">{formatDate(orcrReceivedDate)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDays(daysBetween(releaseDate, orcrReceivedDate))} after release
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Plate received</p>
                      <p className="font-medium">{formatDate(plateReceivedDate)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDays(daysBetween(releaseDate, plateReceivedDate))} after release
                      </p>
                    </div>
                  </div>
                  {reviewNote ? (
                    <div>
                      <p className="text-xs text-muted-foreground">Note</p>
                      <p className="text-sm">{reviewNote}</p>
                    </div>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isProcessing}
                  >
                    {isProcessing ? "Submitting..." : "Confirm and submit"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOtpStep("codeSent")}
                    disabled={isProcessing}
                  >
                    Back
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
          {!selected && otpStep !== "idle" ? (
            <p className="text-xs text-destructive">Please select a dealership before submitting.</p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
