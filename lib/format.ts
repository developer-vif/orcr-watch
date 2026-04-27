export function formatDays(days: number | null | undefined) {
  if (days == null) {
    return "No data";
  }

  return `${days} day${days === 1 ? "" : "s"}`;
}

export function formatScore(score: number | null | undefined) {
  if (score == null) {
    return "New";
  }

  return `${score}/100`;
}

export function formatDate(date: string | null | undefined) {
  if (!date) {
    return "Not provided";
  }

  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

export function titleCase(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
