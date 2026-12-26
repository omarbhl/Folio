import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MonthYearPicker } from "./MonthYearPicker";
import type { Entry } from "./HistoryTimeline";
import { invalidRange } from "./dates";

function Description({ job, value, change }: { job: boolean; value: string; change: (value: string) => void }) {
  const label = job ? "Responsibilities and achievements" : "Coursework and honors";
  const props = {
    value, placeholder: job ? "Describe your work and its impact." : "Include projects, awards or specializations.",
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => change(e.target.value)
  };
  return <div className="history-description">
    <div className="flex items-center justify-between gap-1">
      <Label htmlFor="history-description">{label}</Label>
      <Dialog>
        <DialogTrigger asChild>
          <Button size="icon-lg" variant="ghost" aria-label="Expand description" title="Expand description"><Maximize2 /></Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined} className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
          <Textarea {...props} aria-label={label} className="h-[55dvh] resize-none [field-sizing:fixed]" />
          <DialogClose asChild><Button className="h-10 justify-self-end">Done</Button></DialogClose>
        </DialogContent>
      </Dialog>
    </div>
    <Textarea id="history-description" {...props} />
    <span className="text-right text-xs text-muted-foreground tabular-nums">{value.length.toLocaleString()} characters</span>
  </div>;
}

export function HistoryForm({ entry, edit, compact }: {
  entry: Entry; edit: (patch: Partial<Entry>) => void; compact: boolean;
}) {
  const job = "company" in entry;
  const [previousEnd, setPreviousEnd] = useState(entry.endDate);
  function field(key: string, label: string, value: string, placeholder: string) {
    return <div className="history-field">
      <Label htmlFor={"history-" + key}>{label}</Label>
      <Input id={"history-" + key} value={value} placeholder={placeholder} onChange={e => edit({ [key]: e.target.value })} />
    </div>;
  }
  const details = <div className="history-details">
    {job ? field("title", "Job title", entry.title, "Product designer") : field("school", "School or university", entry.school, "University name")}
    <div className="history-pair">
      {job ? field("company", "Company", entry.company, "Company name") : field("degree", "Degree or qualification", entry.degree, "Bachelor of Science")}
      {job ? field("location", "Location", entry.location, "City or remote") : field("fieldOfStudy", "Field of study", entry.fieldOfStudy, "Computer science")}
    </div>
    <div className="history-pair">
      <MonthYearPicker label="Start date" value={entry.startDate} max={job && entry.current ? "" : entry.endDate} onChange={startDate => edit({ startDate })} />
      <MonthYearPicker label={job ? "End date" : entry.current ? "Expected graduation" : "Graduation date"}
        value={entry.endDate} min={entry.startDate} present={job && entry.current} onChange={endDate => edit({ endDate })} />
    </div>
    {!(job && entry.current) && invalidRange(entry.startDate, entry.endDate) &&
      <p role="alert" className="text-sm text-destructive">The end date must be on or after the start date.</p>}
    <div className="flex min-h-7 items-center gap-3">
      <Switch id="history-current" checked={!!entry.current} onCheckedChange={current => {
        if (job && current) setPreviousEnd(entry.endDate);
        edit(job ? { current, endDate: current || invalidRange(entry.startDate, previousEnd) ? "" : previousEnd } : { current });
      }} />
      <Label htmlFor="history-current">{job ? "I currently work here" : "Currently studying here"}</Label>
    </div>
  </div>;
  const description = <Description job={job} value={entry.description} change={description => edit({ description })} />;
  return compact ? <Tabs defaultValue="details" className="gap-4">
    <TabsList aria-label="Entry editor" className="w-full">
      <TabsTrigger value="details">Details</TabsTrigger>
      <TabsTrigger value="description">Description</TabsTrigger>
    </TabsList>
    <TabsContent value="details">{details}</TabsContent>
    <TabsContent value="description">{description}</TabsContent>
  </Tabs> : <>{details}{description}</>;
}
