"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Select } from "./input";
import { cn, fa } from "@/lib/utils";
import {
  JALALI_MONTHS,
  formatJalali,
  jalaliAge,
  jalaliMonthLength,
  parseJalali,
  toJalali,
} from "@/lib/jalali";

export function BirthdayPicker({
  value,
  onChange,
  id,
  disabled = false,
  className,
  minYear,
  maxYear,
}: {
  value?: string | null;
  onChange: (value: string) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
  minYear?: number;
  maxYear?: number;
}) {
  const today = useMemo(() => toJalali(new Date()), []);
  const maxAllowedYear = maxYear ?? today.jy - 5;
  const minAllowedYear = minYear ?? today.jy - 100;

  const years = useMemo(() => {
    const list: number[] = [];
    for (let year = maxAllowedYear; year >= minAllowedYear; year -= 1) {
      list.push(year);
    }
    return list;
  }, [maxAllowedYear, minAllowedYear]);

  const [jy, setJy] = useState(() => parseJalali(value)?.jy ?? 0);
  const [jm, setJm] = useState(() => parseJalali(value)?.jm ?? 0);
  const [jd, setJd] = useState(() => parseJalali(value)?.jd ?? 0);

  useEffect(() => {
    const parsed = parseJalali(value);
    if (parsed) {
      setJy(parsed.jy);
      setJm(parsed.jm);
      setJd(parsed.jd);
    }
  }, [value]);

  const daysInMonth = jy && jm ? jalaliMonthLength(jy, jm) : 31;
  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, index) => index + 1),
    [daysInMonth],
  );

  function emit(nextJy: number, nextJm: number, nextJd: number) {
    if (!nextJy || !nextJm || !nextJd) {
      return;
    }
    const maxDay = jalaliMonthLength(nextJy, nextJm);
    const clampedDay = Math.min(nextJd, maxDay);
    setJd(clampedDay);
    onChange(formatJalali(nextJy, nextJm, clampedDay));
  }

  const age = jy && jm && jd ? jalaliAge(jy, jm, jd) : null;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="grid grid-cols-3 gap-2">
        <Select
          id={id}
          aria-label="روز تولد"
          disabled={disabled}
          value={jd || ""}
          onChange={(event) => {
            const nextJd = Number(event.target.value);
            setJd(nextJd);
            emit(jy, jm, nextJd);
          }}
        >
          <option value="">روز</option>
          {days.map((day) => (
            <option key={day} value={day}>
              {fa(day)}
            </option>
          ))}
        </Select>
        <Select
          aria-label="ماه تولد"
          disabled={disabled}
          value={jm || ""}
          onChange={(event) => {
            const nextJm = Number(event.target.value);
            setJm(nextJm);
            emit(jy, nextJm, jd);
          }}
        >
          <option value="">ماه</option>
          {JALALI_MONTHS.map((month, index) => (
            <option key={month} value={index + 1}>
              {month}
            </option>
          ))}
        </Select>
        <Select
          aria-label="سال تولد"
          disabled={disabled}
          value={jy || ""}
          onChange={(event) => {
            const nextJy = Number(event.target.value);
            setJy(nextJy);
            emit(nextJy, jm, jd);
          }}
        >
          <option value="">سال</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {fa(year)}
            </option>
          ))}
        </Select>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <CalendarDays className="size-3.5" />
        {age !== null && age >= 0
          ? `سن: ${fa(age)} سال`
          : "روز، ماه و سال تولد را انتخاب کنید."}
      </p>
    </div>
  );
}
