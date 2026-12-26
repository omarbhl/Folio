import { useSyncExternalStore } from "react";
import { Github, Globe, Linkedin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PersonalProfile } from "@/shared/types";
import { LocationFields } from "./LocationFields";

const compact = window.matchMedia("(max-width: 63.99rem), (max-height: 36rem)");
function subscribe(listener: () => void) {
  compact.addEventListener("change", listener);
  return () => compact.removeEventListener("change", listener);
}

export function PersonalDetails({ personal, change, update }: {
  personal: PersonalProfile;
  change: (key: keyof PersonalProfile, value: string) => void;
  update: (patch: Partial<PersonalProfile>) => void;
}) {
  const tabbed = useSyncExternalStore(subscribe, () => compact.matches);
  function field(key: keyof PersonalProfile, label: string, type = "text", Icon?: typeof Globe, placeholder?: string) {
    const props = {
      id: key, type, placeholder, value: personal[key] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => change(key, event.target.value)
    };
    return <div className="personal-field">
      <Label htmlFor={key}>{label}</Label>
      {Icon ? <InputGroup>
        <InputGroupAddon><Icon aria-hidden="true" /></InputGroupAddon>
        <InputGroupInput {...props} />
      </InputGroup> : <Input {...props} />}
    </div>;
  }

  const groups = [
    { tab: "Contact", title: "Contact information", content: <>
      <div className="personal-row">
        {field("firstName", "First name")}
        {field("lastName", "Last name")}
        {field("fullName", "Full name")}
      </div>
      <div className="personal-row contact-row">
        {field("email", "Email address", "email")}
        {field("phone", "Phone number", "tel")}
      </div>
    </> },
    { tab: "Location", title: "Location", content: <>
      <div className="personal-row">
        <LocationFields personal={personal} update={update} />
        {field("postalCode", "Postal code")}
      </div>
      {field("address", "Street address")}
    </> },
    { tab: "Links", title: "Professional links", content: <div className="personal-row">
      {field("linkedin", "LinkedIn", "url", Linkedin, "linkedin.com/in/username")}
      {field("github", "GitHub", "url", Github, "github.com/username")}
      {field("portfolio", "Portfolio", "url", Globe, "yourwebsite.com")}
    </div> }
  ];
  if (tabbed) return <Tabs defaultValue="Contact" className="personal-editor">
    <TabsList aria-label="Personal details" className="w-full">
      {groups.map(group => <TabsTrigger key={group.tab} value={group.tab}>{group.tab}</TabsTrigger>)}
    </TabsList>
    {groups.map(group => <TabsContent key={group.tab} value={group.tab} className="personal-group">
      {group.content}
    </TabsContent>)}
  </Tabs>;
  return <div className="personal-editor">
    {groups.map(group => <section className="personal-group" key={group.tab}>
      <h2 className="font-semibold tracking-tight">{group.title}</h2>
      {group.content}
    </section>)}
  </div>;
}
