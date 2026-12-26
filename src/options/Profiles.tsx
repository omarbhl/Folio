import { useState } from "react";
import { Check, Copy, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, avatars, colors } from "@/shared/ProfileSwitcher";
import { initialIdentity, type ProfileAction, type ProfileEntry, type ProfileIndex } from "@/shared/storage";

const titles = { create: "Create profile", edit: "Edit profile", duplicate: "Duplicate profile", delete: "Delete profile" };
type Mode = keyof typeof titles;

export function Profiles({ index, onAction, create, onClose, busy }: {
  index: ProfileIndex;
  onAction: (action: ProfileAction) => Promise<boolean>;
  create: boolean;
  onClose: () => void;
  busy: boolean;
}) {
  const [dialog, setDialog] = useState<{ mode: Mode; entry?: ProfileEntry }>();
  const [name, setName] = useState("");
  const [color, setColor] = useState(initialIdentity.color);
  const [avatar, setAvatar] = useState(initialIdentity.avatar);
  const mode = dialog?.mode ?? "create";
  const source = dialog?.entry;
  const identity = { name, color, avatar };
  const conflict = index.entries.some(item => (mode !== "edit" || item.id !== source?.id) &&
    item.name.toLowerCase() === name.trim().toLowerCase());

  function show(mode: Mode, entry?: ProfileEntry) {
    setDialog({ mode, entry });
    setName(mode === "duplicate" ? (entry?.name.slice(0, 35) + " copy") : entry?.name ?? "");
    setColor(entry?.color ?? initialIdentity.color);
    setAvatar(entry?.avatar ?? initialIdentity.avatar);
  }
  function close() {
    setDialog(undefined);
    setName("");
    setColor(initialIdentity.color);
    setAvatar(initialIdentity.avatar);
    onClose();
  }
  const item = "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 outline-none data-[highlighted]:bg-accent";
  return (
    <section className="col-span-full min-w-0">
      <div className="flex items-center justify-between gap-2 pb-4">
        <h2>{index.entries.length} {index.entries.length === 1 ? "profile" : "profiles"}</h2>
        <Button disabled={busy} onClick={() => show("create")}><Plus />Create profile</Button>
      </div>
      <ul className="divide-y border-y">
        {index.entries.map(entry => (
          <li key={entry.id} className="flex items-center gap-3 py-4">
            <Avatar identity={entry} large />
            <span className="min-w-0 flex-1 text-sm font-medium break-words">{entry.name}</span>
            {entry.id === index.activeId
              ? <span className="flex items-center gap-1.5 px-2 text-sm font-medium text-success"><Check size={16} />Active</span>
              : <Button variant="outline" disabled={busy} onClick={() => void onAction({ type: "switch", id: entry.id })}>Switch</Button>}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="ghost" size="icon" disabled={busy} aria-label={"Actions for " + entry.name}><Ellipsis /></Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" className="z-50 min-w-40 rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
                  <DropdownMenu.Item className={item} onSelect={() => show("edit", entry)}><Pencil size={16} />Edit profile</DropdownMenu.Item>
                  <DropdownMenu.Item className={item} onSelect={() => show("duplicate", entry)}><Copy size={16} />Duplicate</DropdownMenu.Item>
                  {index.entries.length > 1 && <DropdownMenu.Item className={item + " text-destructive"} onSelect={() => show("delete", entry)}><Trash2 size={16} />Delete</DropdownMenu.Item>}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">Each profile has its own details, documents and activity. Appearance and the autofill switch apply to all profiles.</p>
      <Dialog open={create || !!dialog} onOpenChange={open => !open && !busy && close()}>
        <DialogContent className="max-h-[90svh] overflow-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{titles[mode]}</DialogTitle>
            <DialogDescription className="break-words">
              {mode === "delete" ? "Permanently delete “" + source?.name + "” and all its documents and activity? This cannot be undone."
                : mode === "duplicate" ? "Copy details, preferences and documents from “" + source?.name + "”. Activity starts fresh."
                : mode === "edit" ? "Choose how this profile appears in Folio."
                : "Start with a blank profile. It becomes active immediately."}
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-5" onSubmit={async event => {
            event.preventDefault();
            if (busy) return;
            const id = source?.id ?? "";
            if (await onAction(mode === "delete" ? { type: mode, id } : { type: mode, id, identity })) close();
          }}>
            {mode !== "delete" && <>
              <div className="grid gap-2">
                <Label htmlFor="profile-name">Profile name</Label>
                <div className="flex items-center gap-3">
                  <Avatar identity={identity} large />
                  <Input id="profile-name" className="h-10" required maxLength={40} value={name} placeholder="Software Engineer" onChange={event => setName(event.target.value)} />
                </div>
                {conflict && <p role="alert" className="text-sm text-destructive">This name is already in use.</p>}
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Avatar</legend>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(avatars).map(([label, Icon]) => (
                    <Button key={label} type="button" variant={avatar === label ? "default" : "outline"} className="h-10" aria-pressed={avatar === label}
                      aria-label={label} title={label} onClick={() => setAvatar(label)}>{Icon ? <Icon /> : "Initials"}</Button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Color</legend>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(colors).map(([label, value]) => (
                    <button key={label} type="button" aria-pressed={label === color} aria-label={label} title={label}
                      className="grid size-8 cursor-pointer place-items-center rounded-full text-white" style={{ background: value }}
                      onClick={() => setColor(label)}>{label === color && <Check size={18} />}</button>
                  ))}
                </div>
              </fieldset>
            </>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
              <Button type="submit" variant={mode === "delete" ? "destructive" : "default"}
                disabled={busy || (mode !== "delete" && (!name.trim() || conflict))}>{mode === "edit" ? "Save changes" : titles[mode]}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
