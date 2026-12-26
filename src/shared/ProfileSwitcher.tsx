import { BriefcaseBusiness, Check, ChevronsUpDown, CodeXml, Palette, Plus, Rocket, UsersRound } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import type { Identity, ProfileIndex } from "./storage";

export const colors: Record<string, string> = {
  Violet: "#7047c7", Blue: "#2662bc", Teal: "#087865", Amber: "#a45712", Rose: "#ba375e", Slate: "#526079"
};
export const avatars = { Initials: null, Work: BriefcaseBusiness, Design: Palette, Code: CodeXml, Rocket };

export function Avatar({ identity, large }: { identity: Identity; large?: boolean }) {
  const Icon = avatars[identity.avatar as keyof typeof avatars];
  const initials = identity.name.trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join("").toUpperCase();
  return (
    <span aria-hidden className={"inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white " +
      (large ? "size-10 text-sm" : "size-7 text-[11px]")} style={{ background: colors[identity.color] }}>
      {Icon ? <Icon size={large ? 20 : 16} /> : initials || "F"}
    </span>
  );
}

export function ProfileSwitcher({ index, onSwitch, onManage, disabled }: {
  index: ProfileIndex;
  onSwitch: (id: string) => void;
  onManage: (create: boolean) => void;
  disabled?: boolean;
}) {
  const active = index.entries.find(entry => entry.id === index.activeId);
  if (!active) return null;
  const item = "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 outline-none data-[highlighted]:bg-accent";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" disabled={disabled} title={active.name} aria-label={"Switch profile, " + active.name}
          className="h-11 w-full min-w-0 justify-start gap-2 bg-card px-2.5">
          <Avatar identity={active} /><span className="truncate">{active.name}</span><ChevronsUpDown className="ml-auto text-muted-foreground" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={5} collisionPadding={8}
          className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[var(--radix-dropdown-menu-trigger-width)] min-w-56 overflow-auto rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
          {index.entries.map(entry => (
            <DropdownMenu.Item key={entry.id} className={item} onSelect={() => entry.id !== active.id && onSwitch(entry.id)}>
              <Avatar identity={entry} /><span className="truncate">{entry.name}</span>
              {entry.id === active.id && <Check aria-label="Active" className="ml-auto size-4 shrink-0 text-primary" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item className={item} onSelect={() => onManage(true)}><Plus size={17} />Create profile</DropdownMenu.Item>
          <DropdownMenu.Item className={item} onSelect={() => onManage(false)}><UsersRound size={17} />Manage profiles</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
