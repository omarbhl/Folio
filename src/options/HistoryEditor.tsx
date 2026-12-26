import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, ArrowDownWideNarrow, Copy, Ellipsis, Plus, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { defaultProfile } from "@/shared/defaultProfile";
import type { EducationEntry, ExperienceEntry } from "@/shared/types";
import { HistoryForm } from "./history/HistoryForm";
import { HistoryTimeline, type Entry, type Row } from "./history/HistoryTimeline";
import "./history/history.css";

type Props = { dirty: boolean } & (
  { kind: "experience"; entries: ExperienceEntry[]; onChange: (entries: ExperienceEntry[]) => void }
  | { kind: "education"; entries: EducationEntry[]; onChange: (entries: EducationEntry[]) => void }
);

const compactLayout = window.matchMedia("(max-width: 63.99rem), (max-height: 35rem)");
function subscribe(listener: () => void) {
  compactLayout.addEventListener("change", listener);
  return () => compactLayout.removeEventListener("change", listener);
}

function hasDetails(entry: Entry) {
  return Object.values(entry).some(value => typeof value === "string" ? value.trim() : value);
}

export function HistoryEditor(props: Props) {
  const compact = useSyncExternalStore(subscribe, () => compactLayout.matches);
  const work = props.kind === "experience";
  const noun = work ? "role" : "school";
  // Keep temporary IDs and empty drafts local to this editing session.
  const [rows, setRows] = useState<Row[]>(() => props.entries.filter(hasDetails).map((entry, id) => ({ entry, id })));
  const nextId = useRef(rows.length);
  const [index, select] = useState(0);
  const selected = rows[index];
  const latest = useRef(rows);
  const [saved, setSaved] = useState(rows);
  useEffect(() => {
    if (!props.dirty) setSaved(latest.current.filter(row => hasDetails(row.entry)));
  }, [props.dirty]);
  const undoToast = useRef<string | number | undefined>(undefined);
  useEffect(() => () => {
    if (undoToast.current !== undefined) toast.dismiss(undoToast.current);
  }, []);

  function commit(next: Row[], position: number) {
    latest.current = next;
    setRows(next);
    select(position);
    const entries = next.map(row => row.entry).filter(hasDetails);
    if (props.kind === "experience") props.onChange(entries.filter((entry): entry is ExperienceEntry => "company" in entry));
    else props.onChange(entries.filter((entry): entry is EducationEntry => "school" in entry));
  }

  function focusFirst() {
    requestAnimationFrame(() => document.getElementById(work ? "history-title" : "history-school")?.focus());
  }

  function add() {
    const blank = rows.findIndex(row => !hasDetails(row.entry));
    if (blank >= 0) select(blank);
    else {
      const next = [{ entry: { ...defaultProfile[props.kind][0] }, id: nextId.current++ }, ...rows];
      latest.current = next;
      setRows(next);
      select(0);
    }
    focusFirst();
  }

  function move(from: number, to: number) {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    commit(next, to);
  }

  function switchEntry(position: number) {
    if (position === index) return;
    if (!hasDetails(selected.entry)) {
      const next = rows.filter(row => row !== selected);
      latest.current = next;
      setRows(next);
      select(next.indexOf(rows[position]));
    } else select(position);
  }

  function duplicate() {
    const next = [...rows];
    next.splice(index + 1, 0, { id: nextId.current++, entry: { ...selected.entry } });
    commit(next, index + 1);
    focusFirst();
  }

  function sort() {
    const next = [...rows].sort((a, b) => Number(!!b.entry.current) - Number(!!a.entry.current)
      || b.entry.startDate.localeCompare(a.entry.startDate));
    commit(next, next.indexOf(selected));
  }

  function remove() {
    const next = rows.filter(row => row !== selected);
    commit(next, Math.max(0, Math.min(index, next.length - 1)));
    if (undoToast.current !== undefined) toast.dismiss(undoToast.current);
    undoToast.current = toast(work ? "Role removed" : "School removed", {
      action: { label: "Undo", onClick: () => {
        const restored = [...latest.current];
        const position = Math.min(index, restored.length);
        restored.splice(position, 0, selected);
        commit(restored, position);
      } }
    });
  }

  if (!selected) return <section className="history-empty">
    <h2 className="text-xl font-semibold">{work ? "Add your first role" : "Add your first school"}</h2>
    <p className="text-sm text-muted-foreground">{work ? "Include internships, freelance projects or volunteer work." : "Include a degree, diploma or a program you’re still attending."}</p>
    <Button className="mt-3 h-10" onClick={add}><Plus />{work ? "Add experience" : "Add education"}</Button>
  </section>;

  return <div className="history-workspace">
    <HistoryTimeline {...{ rows, saved, index, compact, work, move, add }} select={switchEntry} />
    <section className="history-panel">
      <div className="flex h-10 items-center justify-between">
        <h2>{work ? "Role details" : "Education details"}</h2>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="outline" size="icon-lg" aria-label="Entry actions"><Ellipsis /></Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} className="history-menu z-50 min-w-48 rounded-lg border bg-popover p-1 text-popover-foreground">
              <DropdownMenu.Item disabled={!hasDetails(selected.entry)} onSelect={duplicate}><Copy />Duplicate {noun}</DropdownMenu.Item>
              <DropdownMenu.Item disabled={!index} onSelect={() => move(index, index - 1)}><ArrowUp />Move up</DropdownMenu.Item>
              <DropdownMenu.Item disabled={index === rows.length - 1} onSelect={() => move(index, index + 1)}><ArrowDown />Move down</DropdownMenu.Item>
              <DropdownMenu.Item disabled={rows.length < 2} onSelect={sort}><ArrowDownWideNarrow />Sort by most recent</DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1" />
              <DropdownMenu.Item className="text-destructive" onSelect={remove}><Trash2 />Delete {noun}</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <div key={selected.id} className="history-fields">
        <HistoryForm entry={selected.entry} compact={compact}
          edit={patch => commit(rows.map(row => row === selected ? { ...row, entry: { ...row.entry, ...patch } } : row), index)} />
      </div>
    </section>
  </div>;
}
