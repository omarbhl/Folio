import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, invalidRange, months } from "./dates";

type Props = {
  label: string;
  value: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
  present?: boolean;
};

export function MonthYearPicker({ label, value, onChange, min, max, present }: Props) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState("");
  const id = min === undefined ? "history-start" : "history-end";
  const validYear = /^[1-9]\d{3}$/.test(year);
  const invalid = (date: string) => !validYear || invalidRange(min ?? "", date) || invalidRange(date, max ?? "");
  function choose(date: string) {
    onChange(date);
    setOpen(false);
  }
  return <div className="history-field">
    <Label htmlFor={id}>{label}</Label>
    <Popover.Root open={open} onOpenChange={next => {
      if (next) setYear((value || min || max || String(new Date().getFullYear())).slice(0, 4));
      setOpen(next);
    }}>
      <Popover.Trigger asChild>
        <Button variant="outline" id={id} disabled={present} aria-label={label + ", " + (present ? "Present" : formatDate(value) || "Select date")}
          className="h-10 w-full justify-between bg-card px-3 font-normal">
          <span className={value || present ? "truncate" : "text-muted-foreground"}>{present ? "Present" : formatDate(value) || "Select date"}</span>
          <CalendarDays className="text-muted-foreground" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={10} aria-label={label}
          className="z-50 grid max-h-(--radix-popover-content-available-height) w-68 gap-3 overflow-auto rounded-xl border bg-popover p-3 text-popover-foreground">
          <div className="flex items-center justify-between">
            <Button size="icon-lg" variant="ghost" aria-label="Previous year" disabled={!validYear || +year <= 1000} onClick={() => setYear(String(+year - 1))}><ChevronLeft /></Button>
            <Input aria-label="Year" inputMode="numeric" maxLength={4} className="h-9 w-24 text-center font-medium tabular-nums" value={year}
              onFocus={e => e.currentTarget.select()} onChange={e => setYear(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => { if (e.key === "Enter" && !invalid(year)) choose(year); }} />
            <Button size="icon-lg" variant="ghost" aria-label="Next year" disabled={!validYear || +year >= 9999} onClick={() => setYear(String(+year + 1))}><ChevronRight /></Button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {months.map((month, index) => {
              const date = year + "-" + String(index + 1).padStart(2, "0");
              return <Button key={month} className="h-10" variant={value === date ? "default" : "ghost"}
                aria-pressed={value === date} disabled={invalid(date)} onClick={() => choose(date)}>{month}</Button>;
            })}
          </div>
          {(max || min) && <p className="text-xs text-muted-foreground">{min ? "From " + formatDate(min) : "Through " + formatDate(max!)}</p>}
          <div className="flex justify-between pt-2">
            <Button variant="secondary" disabled={invalid(year)} onClick={() => choose(year)}>Year only</Button>
            <Button variant="ghost" onClick={() => choose("")}>Clear</Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
