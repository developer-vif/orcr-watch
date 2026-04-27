"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  id: string;
  name: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
};

function parseDateString(value?: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function formatDateValue(date: Date | null) {
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateLabel(date: Date | null) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function isSameDay(a: Date | null, b: Date | null) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isAfterDay(date: Date, maxDate: Date) {
  return startOfDay(date).getTime() > startOfDay(maxDate).getTime();
}

function getMonthGrid(viewMonth: Date) {
  const start = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const startOffset = start.getDay();
  const gridStart = new Date(start);
  gridStart.setDate(start.getDate() - startOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

export function DatePicker({
  id,
  name,
  required = false,
  placeholder = "Select date",
  defaultValue,
  value,
  onChange,
}: DatePickerProps) {
  const controlled = value !== undefined;
  const initialDate = useMemo(
    () => parseDateString(value ?? defaultValue),
    [defaultValue, value],
  );
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"days" | "years">("days");
  const [selectedDate, setSelectedDate] = useState<Date | null>(initialDate);
  const [viewMonth, setViewMonth] = useState(initialDate ?? new Date());
  const containerRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => startOfDay(new Date()), []);

  useEffect(() => {
    if (controlled) {
      const nextDate = parseDateString(value);
      setSelectedDate(nextDate);
      if (nextDate) {
        setViewMonth(nextDate);
      }
    }
  }, [controlled, value]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [open]);

  const days = useMemo(() => getMonthGrid(viewMonth), [viewMonth]);
  const nextMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
  const nextMonthDisabled =
    nextMonth.getFullYear() > today.getFullYear() ||
    (nextMonth.getFullYear() === today.getFullYear() &&
      nextMonth.getMonth() > today.getMonth());

  function handleSelect(date: Date) {
    if (isAfterDay(date, today)) return;

    if (!controlled) {
      setSelectedDate(date);
    }
    setViewMonth(date);
    setOpen(false);
    onChange?.(formatDateValue(date));
  }

  const displayDate = controlled ? parseDateString(value) : selectedDate;

  return (
    <div className="relative" ref={containerRef}>
      <input
        id={id}
        name={name}
        type="hidden"
        value={formatDateValue(displayDate)}
        required={required}
      />
      <Button
        type="button"
        variant="outline"
        className={cn(
          "w-full justify-between font-normal",
          !displayDate && "text-muted-foreground",
        )}
        onClick={() => { setOpen((current) => !current); setViewMode("days"); }}
        aria-expanded={open}
        aria-controls={`${id}-calendar`}
      >
        {displayDate ? formatDateLabel(displayDate) : placeholder}
        <span className="text-muted-foreground">▾</span>
      </Button>

      {open ? (
        <div
          id={`${id}-calendar`}
          className="absolute z-20 mt-2 w-[18rem] rounded-xl border bg-background p-3 shadow-lg"
        >
          {viewMode === "years" ? (
            <>
              <div className="mb-3 flex items-center justify-between">
                <Button type="button" variant="ghost" size="sm"
                  onClick={() => setViewMonth(new Date(viewMonth.getFullYear() - 12, viewMonth.getMonth(), 1))}>
                  Prev
                </Button>
                <p className="text-sm font-medium">Select year</p>
                <Button type="button" variant="ghost" size="sm"
                  onClick={() => setViewMonth(new Date(viewMonth.getFullYear() + 12, viewMonth.getMonth(), 1))}>
                  Next
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {Array.from({ length: 12 }, (_, i) => viewMonth.getFullYear() - 5 + i).map((year) => {
                  const isFuture = year > today.getFullYear();
                  return (
                    <button
                      key={year}
                      type="button"
                      disabled={isFuture}
                      className={cn(
                        "rounded-md px-2 py-2 text-sm transition-colors",
                        !isFuture && "hover:bg-accent",
                        isFuture && "cursor-not-allowed text-muted-foreground/30",
                        year === viewMonth.getFullYear() && "bg-primary text-primary-foreground hover:bg-primary/90",
                      )}
                      onClick={() => {
                        setViewMonth(new Date(year, viewMonth.getMonth(), 1));
                        setViewMode("days");
                      }}
                    >
                      {year}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between">
                <Button type="button" variant="ghost" size="sm"
                  onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}>
                  Prev
                </Button>
                <button
                  type="button"
                  className="text-sm font-medium hover:underline"
                  onClick={() => setViewMode("years")}
                >
                  {new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(viewMonth)}
                </button>
                <Button type="button" variant="ghost" size="sm"
                  disabled={nextMonthDisabled}
                  onClick={() => setViewMonth(nextMonth)}>
                  Next
                </Button>
              </div>

              <div className="mb-2 grid grid-cols-7 text-center text-xs text-muted-foreground">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <span key={day} className="py-1">{day}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {days.map((date) => {
                  const inMonth = date.getMonth() === viewMonth.getMonth();
                  const selected = isSameDay(date, displayDate);
                  const disabled = isAfterDay(date, today);
                  return (
                    <button
                      key={date.toISOString()}
                      type="button"
                      disabled={disabled}
                      aria-disabled={disabled}
                      className={cn(
                        "flex h-9 items-center justify-center rounded-md text-sm transition-colors",
                        inMonth ? "text-foreground" : "text-muted-foreground/50",
                        !disabled && "hover:bg-accent",
                        disabled && "cursor-not-allowed text-muted-foreground/30 line-through",
                        selected && "bg-primary text-primary-foreground hover:bg-primary/90",
                      )}
                      onClick={() => handleSelect(date)}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>

              {!required ? (
                <Button type="button" variant="ghost" size="sm" className="mt-3 w-full"
                  onClick={() => {
                    if (!controlled) setSelectedDate(null);
                    setOpen(false);
                    onChange?.("");
                  }}>
                  Clear date
                </Button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
