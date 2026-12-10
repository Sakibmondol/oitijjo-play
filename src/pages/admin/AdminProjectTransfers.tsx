import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeftRight, ArrowUpRight, CircleAlert, Clock3, LoaderCircle, Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { R2AdminSidebar } from "@/components/admin/R2AdminSidebar";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";

type TransferStatus = "pending_manual_transfer" | "awaiting_destination_verification" | "cancelled";
type TransferEventType = "created" | "manual_transfer_reported" | "cancelled";

type TransferRecord = {
  id: string;
  project_name: string;
  project_id: string | null;
  destination_email: string;
  status: TransferStatus;
  created_at: string;
  updated_at: string;
};

type TransferEvent = {
  id: string;
  transfer_id: string;
  event_type: TransferEventType;
  created_at: string;
};

type ManagerResponse = {
  records?: TransferRecord[];
  events?: TransferEvent[];
  error?: string;
};

const statusDetails: Record<TransferStatus, { label: string; className: string }> = {
  pending_manual_transfer: {
    label: "Lovable-এ স্থানান্তর বাকি",
    className: "border-primary/30 bg-primary/5 text-primary",
  },
  awaiting_destination_verification: {
    label: "গন্তব্যে যাচাই বাকি",
    className: "border-accent/30 bg-accent/5 text-accent",
  },
  cancelled: {
    label: "বাতিল",
    className: "border-border bg-secondary text-muted-foreground",
  },
};

const eventLabels: Record<TransferEventType, string> = {
  created: "স্থানান্তরের রেকর্ড তৈরি হয়েছে",
  manual_transfer_reported: "Lovable-এ স্থানান্তর করা হয়েছে বলে জানানো হয়েছে",
  cancelled: "রেকর্ড বাতিল করা হয়েছে",
};

async function callTransferManager(body: Record<string, string>) {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session?.access_token) throw new Error("অ্যাডমিন হিসেবে আবার প্রবেশ করুন।");

  const { data, error } = await adminAuth.functions.invoke("project-transfer-manager", {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) {
    if ("context" in error && error.context instanceof Response) {
      const details = await error.context.clone().json().catch(() => null) as { error?: string } | null;
      throw new Error(details?.error || error.message);
    }
    throw new Error(error.message);
  }

  const result = data as ManagerResponse | null;
  if (!result || result.error) throw new Error(result?.error || "স্থানান্তরের তথ্য পাওয়া যায়নি।");
  return result;
}

const formatDate = (value: string) => new Date(value).toLocaleString("bn-BD", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function AdminProjectTransfers() {
  const { isAdmin, checking } = useAdminAuth();
  const [records, setRecords] = useState<TransferRecord[]>([]);
  const [events, setEvents] = useState<TransferEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [destinationEmail, setDestinationEmail] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await callTransferManager({ action: "list" });
      setRecords(Array.isArray(result.records) ? result.records : []);
      setEvents(Array.isArray(result.events) ? result.events : []);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "স্থানান্তরের রেকর্ড আনা যায়নি।";
      setRecords([]);
      setEvents([]);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void loadRecords();
  }, [isAdmin, loadRecords]);

  const visibleRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const matchesQuery = !query || [record.project_name, record.project_id ?? "", record.destination_email]
        .some((value) => value.toLocaleLowerCase().includes(query));
      const matchesStatus = statusFilter === "all" || record.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const activeCount = records.filter((record) => record.status !== "cancelled").length;
  const awaitingCount = records.filter((record) => record.status === "awaiting_destination_verification").length;
  const eventMap = useMemo(() => {
    const map = new Map<string, TransferEvent[]>();
    for (const event of events) {
      const list = map.get(event.transfer_id) ?? [];
      list.push(event);
      map.set(event.transfer_id, list);
    }
    return map;
  }, [events]);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await callTransferManager({
        action: "create",
        projectName: projectName.trim(),
        projectId: projectId.trim(),
        destinationEmail: destinationEmail.trim(),
      });
      setProjectName("");
      setProjectId("");
      setDestinationEmail("");
      toast.success("স্থানান্তরের রেকর্ড রাখা হয়েছে।");
      await loadRecords();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "রেকর্ড সংরক্ষণ করা যায়নি।");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordAction = async (transferId: string, action: "report_manual_transfer" | "cancel") => {
    setBusyRecordId(transferId);
    try {
      await callTransferManager({ action, transferId });
      toast.success(action === "cancel" ? "রেকর্ডটি বাতিল করা হয়েছে।" : "যাচাইয়ের জন্য রেকর্ডটি অপেক্ষমাণ রাখা হয়েছে।");
      await loadRecords();
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : "রেকর্ডটি আপডেট করা যায়নি।");
    } finally {
      setBusyRecordId(null);
    }
  };

  if (checking) return <div className="grid min-h-screen place-items-center bg-background"><LoaderCircle className="animate-spin text-primary" aria-label="লোড হচ্ছে" /></div>;
  if (!isAdmin) return null;

  return <R2AdminSidebar>
    <div className="space-y-7 p-4 lg:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-3xl">প্রজেক্ট স্থানান্তর</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">মালিকানা বদল Lovable-এর Project Settings → Transfer ownership-এ করতে হয়। এখানে রেকর্ড রাখুন; গন্তব্যে একই প্রজেক্ট দেখা না গেলে সম্পন্ন হিসেবে দেখানো হবে না।</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void loadRecords()} disabled={loading}>
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> রিফ্রেশ
        </Button>
      </header>

      <section role="status" className="flex items-start gap-3 border border-accent/30 bg-accent/5 p-4">
        <CircleAlert size={18} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-sm leading-relaxed text-muted-foreground">Lovable অ্যাকাউন্ট সংযোগ এখনও সেটআপ হচ্ছে। এখন হাতে স্থানান্তরের রেকর্ড রাখা যাবে, কিন্তু অন্য অ্যাকাউন্টে প্রজেক্ট পৌঁছেছে কি না যাচাই করা যাবে না।</p>
      </section>

      <section aria-label="স্থানান্তরের সারসংক্ষেপ" className="grid grid-cols-2 gap-4 border-b border-border pb-6 sm:grid-cols-3">
        <div><p className="font-display text-2xl">{records.length.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">মোট রেকর্ড</p></div>
        <div><p className="font-display text-2xl">{activeCount.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">চলমান</p></div>
        <div className="col-span-2 sm:col-span-1"><p className="font-display text-2xl">{awaitingCount.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">গন্তব্য যাচাই বাকি</p></div>
      </section>

      <section aria-labelledby="new-transfer-heading" className="border-b border-border pb-7">
        <h2 id="new-transfer-heading" className="font-display text-xl">নতুন স্থানান্তরের রেকর্ড</h2>
        <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1.2fr_auto] xl:items-end">
          <div className="space-y-2">
            <Label htmlFor="transfer-project-name">প্রজেক্টের নাম</Label>
            <Input id="transfer-project-name" value={projectName} onChange={(event) => setProjectName(event.target.value)} maxLength={160} required placeholder="যেমন: আমার অ্যাপ" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="transfer-project-id">প্রজেক্ট আইডি <span className="font-normal text-muted-foreground">(ঐচ্ছিক)</span></Label>
            <Input id="transfer-project-id" value={projectId} onChange={(event) => setProjectId(event.target.value)} maxLength={120} placeholder="প্রজেক্টের আইডি" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="transfer-destination">গন্তব্য অ্যাকাউন্টের ইমেইল</Label>
            <Input id="transfer-destination" type="email" value={destinationEmail} onChange={(event) => setDestinationEmail(event.target.value)} maxLength={320} required placeholder="name@example.com" />
          </div>
          <Button type="submit" disabled={saving} className="w-full xl:w-auto">
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
            রেকর্ড যোগ করুন
          </Button>
        </form>
      </section>

      <section aria-labelledby="transfer-records-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 id="transfer-records-heading" className="font-display text-xl">স্থানান্তরের রেকর্ড</h2>
            <p className="mt-1 text-xs text-muted-foreground">সর্বশেষ ১০০টি রেকর্ড · সম্পন্নের নিশ্চয়তা শুধু গন্তব্য যাচাইয়ের পর</p>
          </div>
          <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(12rem,1fr)_12rem]">
            <Input aria-label="প্রজেক্ট বা ইমেইল খুঁজুন" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="প্রজেক্ট বা ইমেইল খুঁজুন" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label="অবস্থা অনুযায়ী বাছুন"><SelectValue placeholder="সব অবস্থা" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব অবস্থা</SelectItem>
                <SelectItem value="pending_manual_transfer">স্থানান্তর বাকি</SelectItem>
                <SelectItem value="awaiting_destination_verification">যাচাই বাকি</SelectItem>
                <SelectItem value="cancelled">বাতিল</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5"><p className="text-sm text-destructive">{error}</p><Button type="button" variant="outline" size="sm" onClick={() => void loadRecords()}>আবার চেষ্টা করুন</Button></div>}
        {loading && records.length === 0 ? <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle size={18} className="animate-spin" /> রেকর্ড আনা হচ্ছে…</div> : null}
        {!loading && !error && visibleRecords.length === 0 && <p className="border-b border-border py-12 text-center text-sm text-muted-foreground">{records.length ? "এই খোঁজে কোনো রেকর্ড মেলেনি।" : "এখনো কোনো স্থানান্তরের রেকর্ড নেই।"}</p>}

        <div>
          {visibleRecords.map((record) => {
            const detail = statusDetails[record.status];
            const recordEvents = eventMap.get(record.id) ?? [];
            const isBusy = busyRecordId === record.id;
            return <article key={record.id} className="border-b border-border py-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words font-semibold">{record.project_name}</h3>
                    <span className={`inline-flex max-w-full items-center border px-2 py-1 text-[11px] leading-snug ${detail.className}`}>{detail.label}</span>
                  </div>
                  <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                    <div className="min-w-0"><dt className="text-muted-foreground">গন্তব্য</dt><dd className="break-all font-medium">{record.destination_email}</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">প্রজেক্ট আইডি</dt><dd className="break-all font-medium">{record.project_id || "দেওয়া হয়নি"}</dd></div>
                    <div className="min-w-0 sm:col-span-2"><dt className="text-muted-foreground">তৈরির সময়</dt><dd>{formatDate(record.created_at)}</dd></div>
                  </dl>
                  {recordEvents.length > 0 && <ol className="space-y-1 border-l border-border pl-3">
                    {recordEvents.map((recordEvent) => <li key={recordEvent.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                      <Clock3 size={12} className="shrink-0" />
                      <span>{eventLabels[recordEvent.event_type]}</span>
                      <time>{formatDate(recordEvent.created_at)}</time>
                    </li>)}
                  </ol>}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
                  {record.status === "pending_manual_transfer" && <Button type="button" size="sm" variant="outline" onClick={() => void handleRecordAction(record.id, "report_manual_transfer")} disabled={isBusy}>
                    {isBusy ? <LoaderCircle size={14} className="animate-spin" /> : <ArrowLeftRight size={14} />}
                    হাতে স্থানান্তর করেছি
                  </Button>}
                  {record.status !== "cancelled" && <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" onClick={() => void handleRecordAction(record.id, "cancel")} disabled={isBusy}>
                    <X size={14} /> বাতিল
                  </Button>}
                </div>
              </div>

              {record.status === "awaiting_destination_verification" && <p className="mt-4 flex items-start gap-2 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent" />
                Lovable-এ স্থানান্তর হয়েছে বলে চিহ্নিত; গন্তব্য অ্যাকাউন্টে একই প্রজেক্ট দেখা না যাওয়া পর্যন্ত এটি যাচাইকৃত নয়।
              </p>}
            </article>;
          })}
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="flex items-start gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0" />গন্তব্যে যাচাই না হওয়া পর্যন্ত কোনো রেকর্ডকে সম্পন্ন দেখানো হয় না।</span>
        <a href="https://lovable.dev" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">Lovable খুলুন <ArrowUpRight size={13} /></a>
      </footer>
    </div>
  </R2AdminSidebar>;
}