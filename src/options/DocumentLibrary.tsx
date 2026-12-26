import { useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Download, FileText, Search, Star, Trash2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import type { ProfileDocument } from "@/shared/types";
import { uniqueStrings } from "./profileImport";

type Props = {
  files: ProfileDocument[];
  defaultId: string;
  busy: boolean;
  error: string;
  upload: (files: File[]) => Promise<void>;
  update: (id: string, patch: Partial<ProfileDocument>) => void;
  remove: (id: string) => void;
  chooseDefault: (id: string) => void;
  download: (doc: ProfileDocument) => void;
};

function size(bytes: number) {
  return bytes < 1024 ? bytes + " B" : bytes < 1048576 ? Math.ceil(bytes / 1024) + " KB" : (bytes / 1048576).toFixed(1) + " MB";
}

export function DocumentLibrary({ files, defaultId, busy, error, upload, update, remove, chooseDefault, download }: Props) {
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [selected, setSelected] = useState("");
  const [zoom, setZoom] = useState(100);
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const doc = files.find(item => item.id === selected);
  const tags = [...new Set(files.flatMap(file => file.tags))].sort();
  const visible = files.filter(file => (!tag || !tags.includes(tag) || file.tags.includes(tag)) &&
    [file.name, file.fileName, ...file.tags].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  function add(list: FileList | null) {
    if (busy || !list?.length) return;
    setSearch("");
    setTag("");
    void upload(Array.from(list));
  }

  if (doc) return (
    <section className="col-span-full grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" className="mr-auto" onClick={() => setSelected("")}><ArrowLeft />All resumes</Button>
        <Button variant="outline" onClick={() => download(doc)}><Download />Download</Button>
        <Button variant="ghost" className="text-destructive" onClick={() => setConfirming(true)}><Trash2 />Delete</Button>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,32fr)_minmax(0,68fr)]">
        <div className="grid min-w-0 gap-4">
          <div>
            <h2 className="truncate" title={doc.fileName}>{doc.fileName}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{size(doc.size)} · Used {doc.usageCount} times</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="file-title">Display name</Label>
            <Input id="file-title" value={doc.name} onChange={event => update(doc.id, { name: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="file-tags">Tags</Label>
            <Input id="file-tags" aria-describedby="file-tags-help" defaultValue={doc.tags.join(", ")} placeholder="Design, Remote"
              onChange={event => update(doc.id, { tags: uniqueStrings(event.target.value.split(","), "tags") })} />
            <p id="file-tags-help" className="text-sm text-muted-foreground">Separate tags with commas.</p>
          </div>
          {defaultId === doc.id ? <p className="flex items-center gap-2 text-sm"><Check className="size-4 text-success" />Default resume</p>
            : <Button variant="outline" onClick={() => chooseDefault(doc.id)}><Star />Make default</Button>}
        </div>
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">{doc.contentKind === "text" ? "Edit document" : "Preview"}</h2>
            <Button variant="outline" size="icon" aria-label="Zoom out" disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)}><ZoomOut /></Button>
            <span className="w-12 text-center text-sm tabular-nums">{zoom}%</span>
            <Button variant="outline" size="icon" aria-label="Zoom in" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}><ZoomIn /></Button>
          </div>
          {doc.contentKind === "dataUrl" && doc.mimeType === "application/pdf" ? (
            <div className="document-preview overflow-auto rounded-lg border bg-muted">
              <iframe className="w-full origin-top-left border-0" title={doc.fileName} src={doc.content}
                style={{ height: "100%", transform: "scale(" + zoom / 100 + ")" }} />
            </div>
          ) : (
            <Textarea aria-label="Document text" className="document-preview resize-none" value={doc.content}
              readOnly={doc.contentKind !== "text"} style={{ fontSize: 14 * zoom / 100 }}
              onChange={event => update(doc.id, { content: event.target.value, size: new Blob([event.target.value]).size })} />
          )}
        </div>
      </div>
      <ConfirmationDialog open={confirming} onOpenChange={setConfirming} title="Delete resume?"
        description={"Remove " + doc.fileName + " from Folio? This takes effect when you save."}
        confirmLabel="Delete resume" destructive onConfirm={() => { remove(doc.id); setSelected(""); setConfirming(false); }} />
    </section>
  );

  return (
    <section className="col-span-full grid min-w-0 grid-cols-1 gap-5">
      <input type="file" ref={input} accept=".pdf,.txt,.md,.markdown" multiple hidden onChange={event => {
        add(event.target.files);
        event.target.value = "";
      }} />
      <button type="button" disabled={busy} className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-input bg-card/50 p-5 text-left hover:border-primary data-[dragging=true]:border-primary"
        data-dragging={dragging} onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); }}>
        {!files.length && <img src="/assets/folio-mascot.png" alt="" className="hidden h-32 w-36 object-contain sm:block" />}
        <span className="mr-auto grid gap-1">
          <strong className="font-semibold">{files.length ? "Drop resumes here" : "Add your first resume"}</strong>
          <span className="text-sm text-muted-foreground">Drag in PDF, TXT or Markdown files, or browse this device.</span>
        </span>
        <span className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><Upload size={16} />{busy ? "Reading..." : "Browse files"}</span>
      </button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!!files.length && <>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Resumes <span className="ml-1 text-sm font-normal text-muted-foreground">{files.length}</span></h2>
          <div className="relative w-full sm:w-72">
            <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input className="pl-10!" type="search" aria-label="Search resumes" placeholder="Search by name or tag" value={search} onChange={event => setSearch(event.target.value)} />
          </div>
        </div>
        {tags.length > 0 && <div className="flex flex-wrap gap-2">
          {["", ...tags].map(value => <Button key={value} variant="outline" aria-pressed={value === (tags.includes(tag) ? tag : "")}
            className="max-w-full rounded-full aria-pressed:border-primary aria-pressed:bg-accent" onClick={() => setTag(value)}><span className="truncate">{value || "All"}</span></Button>)}
        </div>}
        <ul className="grid min-w-0 gap-3">
          {!visible.length && <li className="p-6 text-sm">No matches. <Button variant="ghost" onClick={() => { setSearch(""); setTag(""); }}>Clear filters</Button></li>}
          {visible.map(file => (
            <li className="flex min-w-0 items-center gap-2 rounded-xl border bg-card px-3 sm:px-4" key={file.id}>
              <button className="flex min-w-0 flex-1 items-center gap-3 py-4 text-left hover:text-primary" onClick={() => { setZoom(100); setSelected(file.id); }}>
                <FileText className="size-5 shrink-0 text-primary" />
                <span className="grid min-w-0 flex-1 gap-1">
                  <strong className="truncate text-sm">{file.name || file.fileName}</strong>
                  <span className="truncate text-xs text-muted-foreground">{[file.fileName, size(file.size), ...file.tags].join(" · ")}</span>
                </span>
                {defaultId === file.id && <span className="hidden text-sm font-medium sm:block">Default</span>}
                <ChevronRight className="size-4 shrink-0" />
              </button>
              <Button variant="ghost" size="icon" title={defaultId === file.id ? "Default resume" : "Make default"}
                aria-label={"Default resume: " + file.fileName} aria-pressed={defaultId === file.id} onClick={() => chooseDefault(file.id)}>
                <Star className={defaultId === file.id ? "fill-primary text-primary" : "text-muted-foreground"} />
              </Button>
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}
