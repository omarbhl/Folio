import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import type { EducationEntry, ExperienceEntry } from "@/shared/types";
import { duration, formatDate } from "./dates";

export type Entry = ExperienceEntry | EducationEntry;
export type Row = { id: number; entry: Entry };

type Props = {
  rows: Row[];
  saved: Row[];
  index: number;
  work: boolean;
  compact: boolean;
  select: (index: number) => void;
  move: (from: number, to: number) => void;
  add: () => void;
};

function summary(entry: Entry) {
  const job = "company" in entry;
  const title = job ? entry.title || "New role" : entry.school || "New school";
  const subtitle = job ? entry.company : [entry.degree, entry.fieldOfStudy].filter(Boolean).join(" · ");
  const start = formatDate(entry.startDate);
  const end = entry.current ? "Present" : formatDate(entry.endDate);
  const period = start && end ? start + " – " + end : start ? "From " + start : end || "Add dates";
  return { title, subtitle, period, length: duration(entry.startDate, entry.endDate, entry.current) };
}

function TimelineList({ rows, saved, index, select, move, compact, close }: Props & { close?: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = useState(4);
  const [target, setTarget] = useState<number>();
  const dragging = useRef<number | null>(null);
  useLayoutEffect(() => {
    const node = container.current!;
    const observer = new ResizeObserver(([item]) => {
      const height = item.contentRect.height;
      const rowHeight = compact ? 88 : 100;
      setCapacity(Math.max(1, Math.floor((height - (rows.length * rowHeight > height ? 48 : 0)) / rowHeight)));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [rows.length, compact]);
  const first = Math.floor(index / capacity) * capacity;
  const end = Math.min(first + capacity, rows.length);
  return <div className="timeline-list" ref={container}>
    <ol aria-label="Timeline">
      {rows.slice(first, end).map(({ id, entry }, i) => {
        const position = first + i;
        const { title, subtitle, period, length } = summary(entry);
        const dirty = JSON.stringify(saved.find(row => row.id === id)?.entry) !== JSON.stringify(entry);
        return <li key={id} data-drop={target === position || undefined} aria-setsize={rows.length} aria-posinset={position + 1}>
          <button type="button" aria-current={index === position ? "true" : undefined}
            title={[title, subtitle, period, length].filter(Boolean).join(" · ")}
            draggable={!compact} onDragStart={event => {
              dragging.current = position;
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", title);
            }}
            onDragOver={event => { if (dragging.current !== null) { event.preventDefault(); setTarget(position); } }}
            onDrop={event => {
              event.preventDefault();
              if (dragging.current !== null) move(dragging.current, position);
              setTarget(undefined);
            }}
            onDragEnd={() => { dragging.current = null; setTarget(undefined); }}
            onClick={() => { select(position); close?.(); }}>
            <span className="flex items-center gap-2 font-semibold">
              <span className="truncate">{title}</span>
              {dirty && <span className="size-1.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Unsaved changes</span></span>}
            </span>
            {subtitle && <span className="block truncate">{subtitle}</span>}
            <span className="block truncate text-xs text-muted-foreground">{period}</span>
            {length && <span className="block text-xs text-muted-foreground">{length}</span>}
          </button>
        </li>;
      })}
    </ol>
    {rows.length > capacity && <div className="flex h-12 items-center gap-1">
      <span className="mr-auto text-sm text-muted-foreground tabular-nums" aria-live="polite">{first + 1}–{end} of {rows.length}</span>
      <Button variant="outline" size="icon-lg" aria-label="Previous entries" disabled={!first} onClick={() => select(first - capacity)}><ChevronLeft /></Button>
      <Button variant="outline" size="icon-lg" aria-label="Next entries" disabled={end === rows.length} onClick={() => select(end)}><ChevronRight /></Button>
    </div>}
  </div>;
}

export function HistoryTimeline(props: Props) {
  const { work, rows, index, compact, add } = props;
  const [open, setOpen] = useState(false);
  const label = work ? "Add experience" : "Add education";
  if (compact) {
    const { title, subtitle } = summary(rows[index].entry);
    return <div className="flex min-w-0 gap-2">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Button variant="outline" className="h-12 min-w-0 flex-1 justify-between bg-card" aria-label={"Choose entry, " + title}>
            <span className="truncate">{title}{subtitle && " · " + subtitle}</span><ChevronDown />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={6} collisionPadding={8} aria-label="History"
            className="timeline-popup z-50 rounded-xl border bg-popover p-2 text-popover-foreground">
            <TimelineList {...props} close={() => setOpen(false)} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Button className="size-12" aria-label={label} onClick={add}><Plus /></Button>
    </div>;
  }
  return <section className="history-rail">
    <div className="flex h-10 items-center justify-between">
      <h2>{work ? "Work history" : "Academic history"}</h2>
      <span className="text-sm text-muted-foreground">{rows.length} {work ? "role" : "school"}{rows.length !== 1 && "s"}</span>
    </div>
    <Button variant="outline" className="h-10 w-full bg-card" onClick={add}><Plus />{label}</Button>
    <TimelineList {...props} />
  </section>;
}
