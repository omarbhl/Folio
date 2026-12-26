import { useState } from "react";
import { Pencil, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { uniqueStrings } from "./profileImport";

export function SkillsEditor({ skills, change }: { skills: string[]; change: (skills: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<number>();
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const additions = uniqueStrings(draft.split(/[,;\n]/), "skills");
  const combined = uniqueStrings([...skills, ...additions], "skills");
  const count = combined.length - skills.length;

  function add() {
    if (!additions.length) return;
    if (count <= 0) return setNotice("These skills are already in your list.");
    change(combined);
    setDraft("");
    setQuery("");
    setNotice(count + (count === 1 ? " skill added." : " skills added."));
  }

  return (
    <section className="col-span-full grid min-w-0 gap-(--section-gap)">
      <div className="grid min-w-0 gap-3">
        <Label htmlFor="new-skills" className="text-base font-semibold">Add skills</Label>
        <Textarea id="new-skills" placeholder="Product design, Figma, user research" rows={2}
          aria-describedby="skill-help" value={draft} onChange={event => { setDraft(event.target.value); setNotice(""); }}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add();
            }
          }} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="skill-help" className="text-sm text-muted-foreground">Separate skills with commas or new lines. Folio skips duplicates.</p>
          <Button className="h-10 px-4" disabled={!additions.length} onClick={add}><Plus />Add {count > 1 ? count + " skills" : "skill"}</Button>
        </div>
      </div>
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2>Your skills <span className="ml-1 text-sm font-normal text-muted-foreground">{skills.length}</span></h2>
          {!!skills.length && <div className="relative w-full sm:w-72">
            <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input type="search" className="pl-10!" aria-label="Search skills" placeholder="Search skills" value={query} onChange={event => setQuery(event.target.value)} />
          </div>}
        </div>
        {!skills.length && <p className="text-sm text-muted-foreground">Start with the tools and techniques you use most often.</p>}
        {skills.length > 0 && !skills.some(skill => skill.toLowerCase().includes(query.trim().toLowerCase())) && <p>No matching skills.</p>}
        <ul className="flex flex-wrap gap-2">
          {skills.map((skill, index) => !skill.toLowerCase().includes(query.trim().toLowerCase()) ? null :
            <li key={index} className={editing === index ? "flex min-w-0 max-w-full" : "flex max-w-full items-center rounded-lg bg-secondary text-secondary-foreground"}>
              {editing === index ? (
                <form className="flex min-w-0 items-center gap-1" onSubmit={event => {
                  event.preventDefault();
                  if (!name.trim()) return;
                  if (skills.some((other, i) => i !== index && other.toLowerCase() === name.trim().toLowerCase())) {
                    setNotice("That skill is already listed.");
                    return;
                  }
                  change(skills.map((value, i) => i === index ? name.trim() : value));
                  setEditing(undefined);
                  setQuery("");
                  setNotice("Skill renamed.");
                }}>
                  <Input aria-label="Rename skill" autoFocus value={name} onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === "Escape") setEditing(undefined); }} />
                  <Button type="submit" variant="secondary">Apply</Button>
                  <Button type="button" variant="ghost" aria-label="Cancel rename" onClick={() => setEditing(undefined)}><X /></Button>
                </form>
              ) : <>
                <button className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg pr-1 pl-3 text-sm font-medium hover:text-primary" aria-label={"Rename " + skill}
                  onClick={() => { setEditing(index); setName(skill); }}><span className="break-words">{skill}</span><Pencil className="size-3 shrink-0 text-muted-foreground" /></button>
                <Button variant="ghost" size="icon" aria-label={"Remove " + skill} onClick={() => {
                  setEditing(undefined);
                  change(skills.filter((_, i) => i !== index));
                  setNotice(skill + " removed.");
                  if (skills.length === 1) setQuery("");
                }}><X /></Button>
              </>}
            </li>)}
        </ul>
        <p role="status" className="mt-3 text-sm text-muted-foreground empty:hidden">{notice}</p>
      </div>
    </section>
  );
}
