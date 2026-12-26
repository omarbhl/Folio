import { BriefcaseBusiness, Clock3, FileText, GraduationCap, LayoutDashboard, ShieldCheck, SlidersHorizontal, Tags, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FolioMark } from "@/shared/brand";
import { cn } from "@/lib/utils";

export const navItems = [
  { id: "overview", label: "Overview", description: "Check your profile and recent autofill results.", icon: LayoutDashboard },
  { id: "personal", label: "Personal details", description: "Manage the information Folio uses to fill applications.", icon: UserRound },
  { id: "experience", label: "Experience", description: "Manage your roles and responsibilities.", icon: BriefcaseBusiness },
  { id: "education", label: "Education", description: "Manage your schools, degrees and dates.", icon: GraduationCap },
  { id: "skills", label: "Skills", description: "Keep your skills ready for application forms.", icon: Tags },
  { id: "files", label: "Documents", description: "Organize your resumes and choose a default.", icon: FileText },
  { id: "activity", label: "Activity", description: "Recent actions saved in this browser.", icon: Clock3 },
  { id: "preferences", label: "Preferences", description: "Choose how Folio looks and works.", icon: SlidersHorizontal },
  { id: "data", label: "Privacy & data", description: "Manage your local profile and backups.", icon: ShieldCheck }
] as const;

export type SectionId = typeof navItems[number]["id"];

export function SettingsNav({ active, onChange }: { active: SectionId; onChange: (section: SectionId) => void }) {
  return (
    <nav aria-label="Settings" className="flex items-center justify-between border-b bg-sidebar px-4 py-3 md:sticky md:top-0 md:h-svh md:flex-col md:items-stretch md:justify-start md:overflow-y-auto md:border-r md:border-b-0 md:py-6">
      <div className="flex items-center gap-2.5 text-2xl font-bold tracking-tight md:mb-7 md:px-3">
        <FolioMark className="size-8 md:size-10" />Folio
      </div>
      <div className="md:hidden">
        <Select value={active} onValueChange={(id) => onChange(id as SectionId)}>
          <SelectTrigger aria-label="Settings section"><SelectValue /></SelectTrigger>
          <SelectContent>
            {navItems.map(item => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="hidden flex-1 flex-col gap-1 md:flex">
        {navItems.map(({ id, label, icon: Icon }) => (
          <div key={id} className={id === "preferences" ? "mt-auto border-t pt-4" : undefined}>
            {(id === "personal" || id === "files") && (
              <p className="mt-5 mb-2 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {id === "personal" ? "Profile" : "Library"}
              </p>
            )}
            {id === "preferences" && (
              <svg aria-hidden="true" viewBox="0 0 184 92" className="settings-planet mx-auto mb-2 hidden h-20 text-brand-violet [@media(min-height:710px)]:block">
                <defs>
                  <linearGradient id="planet" x2=".75" y2="1">
                    <stop stopColor="currentColor" /><stop offset="1" stopColor="var(--sidebar)" />
                  </linearGradient>
                </defs>
                <g transform="translate(100 48) rotate(-23)">
                  <ellipse rx="53" ry="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
                  <circle r="27" fill="url(#planet)" />
                  <path d="M-53 0a53 9 0 0 0 106 0" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="4" />
                </g>
                <path fill="currentColor" d="M28 37l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM155 62l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" />
              </svg>
            )}
            <Button variant="ghost" aria-current={active === id ? "page" : undefined}
              className={cn("h-10 w-full justify-start gap-3 px-3 font-medium [&_svg]:size-[18px]",
                active === id && "bg-sidebar-accent text-sidebar-accent-foreground dark:bg-primary/20")}
              onClick={() => onChange(id)}>
              <Icon strokeWidth={1.7} />{label}
            </Button>
          </div>
        ))}
      </div>
    </nav>
  );
}
