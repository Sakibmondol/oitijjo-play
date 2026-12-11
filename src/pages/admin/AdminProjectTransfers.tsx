import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeftRight, ArrowUpRight, Check, CircleAlert, Clock3, KeyRound, LoaderCircle, Plus, RefreshCw, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { R2AdminSidebar } from "@/components/admin/R2AdminSidebar";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";
import {
  cancelTransferRecord,
  connectLovableAccount,
  createTransferRecord,
  listLovableAccounts,
  listLovableProjects,
  listTransferRecords,
  removeLovableAccount,
  reportManualTransfer,
  retryTransferVerification,
  verifyDestinationAccount,
  verifyTransfer,
  type LovableAccount,
  type LovableProject,
  type TransferEvent,
  type TransferRecord,
  type TransferStatus,
} from "@/lib/project-transfer";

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
  verified: {
    label: "যাচাইকৃত — গন্তব্যে পৌঁছেছে",
    className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  verification_failed: {
    label: "যাচাই ব্যর্থ",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
};

const eventLabels: Record<string, string> = {
  created: "স্থানান্তরের রেকর্ড তৈরি হয়েছে",
  manual_transfer_reported: "Lovable-এ স্থানান্তর করা হয়েছে বলে জানানো হয়েছে",
  cancelled: "রেকর্ড বাতিল করা হয়েছে",
  account_connected: "Lovable অ্যাকাউন্ট সংযুক্ত হয়েছে",
  account_removed: "Lovable অ্যাকাউন্ট সরানো হয়েছে",
  destination_verified: "গন্তব্য অ্যাকাউন্ট যাচাই হয়েছে",
  verification_failed: "গন্তব্য যাচাই ব্যর্থ হয়েছে",
  verification_retried: "গন্তব্য যাচাই আবার চেষ্টা করা হয়েছে",
  transfer_verified: "গন্তব্য অ্যাকাউন্টে প্রজেক্ট পাওয়া গেছে — স্থানান্তর যাচাইকৃত",
};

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

  const [accounts, setAccounts] = useState<LovableAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountLabel, setAccountLabel] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountApiKey, setAccountApiKey] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);

  const [projectCache, setProjectCache] = useState<Record<string, LovableProject[]>>({});
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [projectPreviewFilter, setProjectPreviewFilter] = useState("all");
  const [selectedProject, setSelectedProject] = useState<LovableProject | null>(null);

  const [destAccountId, setDestAccountId] = useState("");
  const [destVerified, setDestVerified] = useState(false);
  const [destProjectCount, setDestProjectCount] = useState<number | null>(null);
  const [destVerifying, setDestVerifying] = useState(false);
  const [wizardRecord, setWizardRecord] = useState<TransferRecord | null>(null);
  const [wizardBusy, setWizardBusy] = useState(false);

  const loadRecords = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const result = await listTransferRecords();
      setRecords(result.records);
      setEvents(result.events);
      if (!silent) setError("");
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "স্থানান্তরের রেকর্ড আনা যায়নি।";
      if (!silent) {
        setRecords([]);
        setEvents([]);
        setError(message);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const fetchProjectsForAccount = useCallback(async (accountId: string) => {
    const projects = await listLovableProjects(accountId);
    setProjectCache((cache) => ({ ...cache, [accountId]: projects }));
    return projects;
  }, []);

  const loadAccounts = useCallback(async () => {
    setAccountsLoading(true);
    try {
      const list = await listLovableAccounts();
      setAccounts(list);
      // Best-effort: fetch each connected account's projects so the totals are real.
      for (const account of list) {
        if (account.status !== "connected") continue;
        try {
          await fetchProjectsForAccount(account.id);
        } catch {
          // Stats stay partial; the account list itself shows the error state on refresh.
        }
      }
    } catch (accountsError) {
      toast.error(accountsError instanceof Error ? accountsError.message : "সংযুক্ত অ্যাকাউন্ট আনা যায়নি।");
    } finally {
      setAccountsLoading(false);
    }
  }, [fetchProjectsForAccount]);

  const loadAll = useCallback(async () => {
    await loadRecords();
    await loadAccounts();
  }, [loadRecords, loadAccounts]);

  useEffect(() => {
    if (isAdmin) void loadAll();
  }, [isAdmin, loadAll]);

  // Live updates: poll every 5s only while a verification is pending,
  // and subscribe to Realtime on the records table (best-effort; polling is the fallback).
  const hasAwaiting = records.some((record) => record.status === "awaiting_destination_verification");
  useEffect(() => {
    if (!isAdmin || !hasAwaiting) return;
    const timer = window.setInterval(() => void loadRecords(true), 5000);
    return () => window.clearInterval(timer);
  }, [isAdmin, hasAwaiting, loadRecords]);

  useEffect(() => {
    if (!isAdmin) return;
    const channel = adminAuth
      .channel("project-transfer-records")
      .on("postgres_changes", { event: "*", schema: "public", table: "project_transfer_records" }, () => {
        void loadRecords(true);
      })
      .subscribe();
    return () => {
      void adminAuth.removeChannel(channel);
    };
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

  const totalProjects = useMemo(
    () => Object.values(projectCache).reduce((sum, projects) => sum + projects.length, 0),
    [projectCache],
  );
  const connectedCount = accounts.filter((account) => account.status === "connected").length;
  const verifiedCount = records.filter((record) => record.status === "verified").length;
  const failedCount = records.filter((record) => record.status === "verification_failed").length;
  const eventMap = useMemo(() => {
    const map = new Map<string, TransferEvent[]>();
    for (const event of events) {
      const list = map.get(event.transfer_id) ?? [];
      list.push(event);
      map.set(event.transfer_id, list);
    }
    return map;
  }, [events]);

  const sourceProjects = sourceAccountId ? projectCache[sourceAccountId] ?? [] : [];
  const visibleProjects = useMemo(() => {
    const query = projectSearch.trim().toLocaleLowerCase();
    return sourceProjects.filter((project) => {
      const matchesQuery = !query || [project.name, project.id]
        .some((value) => value.toLocaleLowerCase().includes(query));
      const matchesPreview = projectPreviewFilter === "all"
        || (projectPreviewFilter === "with_preview" ? Boolean(project.url) : !project.url);
      return matchesQuery && matchesPreview;
    });
  }, [sourceProjects, projectSearch, projectPreviewFilter]);

  const sourceAccount = accounts.find((account) => account.id === sourceAccountId) ?? null;
  const destAccount = accounts.find((account) => account.id === destAccountId) ?? null;
  const sameAccount = Boolean(sourceAccountId && destAccountId && sourceAccountId === destAccountId);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await createTransferRecord({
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

  const handleRecordAction = async (transferId: string, action: "report_manual_transfer" | "cancel" | "verify" | "retry") => {
    setBusyRecordId(transferId);
    try {
      if (action === "report_manual_transfer") {
        await reportManualTransfer(transferId);
        toast.success("যাচাইয়ের জন্য রেকর্ডটি অপেক্ষমাণ রাখা হয়েছে।");
      } else if (action === "cancel") {
        await cancelTransferRecord(transferId);
        toast.success("রেকর্ডটি বাতিল করা হয়েছে।");
      } else if (action === "verify") {
        const { verified } = await verifyTransfer(transferId);
        if (verified) toast.success("গন্তব্য অ্যাকাউন্টে প্রজেক্ট পাওয়া গেছে — স্থানান্তর যাচাইকৃত।");
        else toast.error("গন্তব্য অ্যাকাউন্টে প্রজেক্টটি পাওয়া যায়নি।");
      } else {
        await retryTransferVerification(transferId);
        toast.success("আবার যাচাইয়ের জন্য রাখা হয়েছে।");
      }
      await loadRecords();
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : "রেকর্ডটি আপডেট করা যায়নি।");
    } finally {
      setBusyRecordId(null);
    }
  };

  const handleConnectAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setConnecting(true);
    try {
      const account = await connectLovableAccount({
        label: accountLabel.trim(),
        email: accountEmail.trim(),
        apiKey: accountApiKey.trim(),
      });
      setAccountLabel("");
      setAccountEmail("");
      setAccountApiKey("");
      toast.success(`“${account.label}” সংযুক্ত হয়েছে — Lovable API key যাচাই করা হয়েছে।`);
      await loadAccounts();
    } catch (connectError) {
      toast.error(connectError instanceof Error ? connectError.message : "অ্যাকাউন্ট সংযোগ করা যায়নি।");
    } finally {
      setConnecting(false);
    }
  };

  const handleRemoveAccount = async (accountId: string) => {
    setBusyAccountId(accountId);
    try {
      await removeLovableAccount(accountId);
      toast.success("অ্যাকাউন্টটি সরানো হয়েছে।");
      if (sourceAccountId === accountId) {
        setSourceAccountId("");
        setSelectedProject(null);
      }
      if (destAccountId === accountId) {
        setDestAccountId("");
        setDestVerified(false);
      }
      await loadAccounts();
    } catch (removeError) {
      toast.error(removeError instanceof Error ? removeError.message : "অ্যাকাউন্ট সরানো যায়নি।");
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleFetchProjects = async () => {
    if (!sourceAccountId) return;
    setProjectsLoading(true);
    setProjectsError("");
    try {
      await fetchProjectsForAccount(sourceAccountId);
    } catch (fetchError) {
      setProjectsError(fetchError instanceof Error ? fetchError.message : "প্রজেক্ট আনা যায়নি।");
    } finally {
      setProjectsLoading(false);
    }
  };

  const handleVerifyDestination = async () => {
    if (!destAccountId) return;
    setDestVerifying(true);
    try {
      const result = await verifyDestinationAccount(destAccountId);
      setDestVerified(result.ok);
      setDestProjectCount(result.projectCount);
      if (result.ok) toast.success(`গন্তব্য অ্যাকাউন্ট যাচাই হয়েছে — ${result.projectCount.toLocaleString("bn-BD")}টি প্রজেক্ট পাওয়া গেছে।`);
      else toast.error("গন্তব্য অ্যাকাউন্ট যাচাই হয়নি।");
    } catch (verifyError) {
      setDestVerified(false);
      setDestProjectCount(null);
      toast.error(verifyError instanceof Error ? verifyError.message : "গন্তব্য অ্যাকাউন্ট যাচাই করা যায়নি।");
    } finally {
      setDestVerifying(false);
    }
  };

  const handleConfirmManualTransfer = async () => {
    if (!selectedProject || !destAccount || !destVerified) return;
    setWizardBusy(true);
    try {
      const record = await createTransferRecord({
        projectName: selectedProject.name,
        projectId: selectedProject.id,
        destinationEmail: destAccount.email,
        sourceAccountId: sourceAccountId || undefined,
        destinationAccountId: destAccount.id,
      });
      const reported = await reportManualTransfer(record.id);
      setWizardRecord(reported);
      toast.success("Lovable-এ স্থানান্তর সম্পন্ন হয়েছে বলে চিহ্নিত — এখন গন্তব্যে যাচাই করুন।");
      await loadRecords();
    } catch (confirmError) {
      toast.error(confirmError instanceof Error ? confirmError.message : "স্থানান্তর চিহ্নিত করা যায়নি।");
    } finally {
      setWizardBusy(false);
    }
  };

  const handleWizardVerify = async () => {
    if (!wizardRecord) return;
    setWizardBusy(true);
    try {
      const { record, verified } = await verifyTransfer(wizardRecord.id);
      setWizardRecord(record);
      if (verified) toast.success("গন্তব্য অ্যাকাউন্টে প্রজেক্ট পাওয়া গেছে — স্থানান্তর যাচাইকৃত।");
      else toast.error(record.error_detail || "গন্তব্য অ্যাকাউন্টে প্রজেক্টটি পাওয়া যায়নি।");
      await loadRecords();
    } catch (verifyError) {
      toast.error(verifyError instanceof Error ? verifyError.message : "যাচাই করা যায়নি।");
    } finally {
      setWizardBusy(false);
    }
  };

  const handleWizardRetry = async () => {
    if (!wizardRecord) return;
    setWizardBusy(true);
    try {
      const record = await retryTransferVerification(wizardRecord.id);
      setWizardRecord(record);
      toast.success("আবার যাচাইয়ের জন্য রাখা হয়েছে — এখন “যাচাই করুন”-এ চাপুন।");
      await loadRecords();
    } catch (retryError) {
      toast.error(retryError instanceof Error ? retryError.message : "আবার যাচাইয়ের জন্য রাখা যায়নি।");
    } finally {
      setWizardBusy(false);
    }
  };

  if (checking) return <div className="grid min-h-screen place-items-center bg-background"><LoaderCircle className="animate-spin text-primary" aria-label="লোড হচ্ছে" /></div>;
  if (!isAdmin) return null;

  const wizardStepReported = Boolean(wizardRecord);
  const wizardStepVerified = wizardRecord?.status === "verified";
  const wizardStepFailed = wizardRecord?.status === "verification_failed";

  return <R2AdminSidebar>
    <div className="space-y-7 p-4 lg:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-3xl">প্রজেক্ট স্থানান্তর</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Lovable অ্যাকাউন্ট সংযুক্ত করুন, প্রজেক্ট বাছুন, Lovable-এর অফিসিয়াল Transfer ownership দিয়ে স্থানান্তর করুন — তারপর গন্তব্য অ্যাকাউন্টে প্রজেক্টটি দেখা গেলে তবেই সম্পন্ন দেখানো হবে।</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void loadAll()} disabled={loading || accountsLoading}>
          <RefreshCw size={15} className={loading || accountsLoading ? "animate-spin" : ""} /> রিফ্রেশ
        </Button>
      </header>

      <section role="status" className="flex items-start gap-3 border border-accent/30 bg-accent/5 p-4">
        <CircleAlert size={18} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          সরাসরি অ্যাকাউন্ট-টু-অ্যাকাউন্ট স্থানান্তর Lovable API-তে নেই — স্থানান্তর Lovable-এর অফিসিয়াল Transfer ownership দিয়ে করতে হয়, এই প্যানেল সেই ধাপগুলো দেখিয়ে গন্তব্যে যাচাই করে। সংযুক্ত অ্যাকাউন্ট: {connectedCount.toLocaleString("bn-BD")}টি।
        </p>
      </section>

      <section aria-label="স্থানান্তরের সারসংক্ষেপ" className="grid grid-cols-2 gap-4 border-b border-border pb-6 sm:grid-cols-4">
        <div><p className="font-display text-2xl">{totalProjects.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">মোট প্রজেক্ট</p></div>
        <div><p className="font-display text-2xl">{connectedCount.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">সংযুক্ত অ্যাকাউন্ট</p></div>
        <div><p className="font-display text-2xl">{verifiedCount.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">সফল (যাচাইকৃত)</p></div>
        <div><p className="font-display text-2xl">{failedCount.toLocaleString("bn-BD")}</p><p className="text-xs text-muted-foreground">ব্যর্থ (যাচাই হয়নি)</p></div>
      </section>

      <section aria-labelledby="accounts-heading" className="border-b border-border pb-7">
        <h2 id="accounts-heading" className="font-display text-xl">Lovable অ্যাকাউন্ট</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">API key সার্ভারে এনক্রিপ্ট করে রাখা হয়, ব্রাউজারে কখনো দেখানো হয় না — শুধু শেষ ৪ অক্ষর দেখা যায়। সংযোগের সময় key সরাসরি Lovable API দিয়ে যাচাই করা হয়।</p>
        <form onSubmit={handleConnectAccount} className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1.2fr_auto] xl:items-end">
          <div className="space-y-2">
            <Label htmlFor="account-label">অ্যাকাউন্টের নাম</Label>
            <Input id="account-label" value={accountLabel} onChange={(event) => setAccountLabel(event.target.value)} maxLength={120} required placeholder="যেমন: মূল অ্যাকাউন্ট" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="account-email">অ্যাকাউন্টের ইমেইল</Label>
            <Input id="account-email" type="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} maxLength={320} required placeholder="name@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="account-api-key">Lovable API key</Label>
            <Input id="account-api-key" type="password" value={accountApiKey} onChange={(event) => setAccountApiKey(event.target.value)} maxLength={500} required placeholder="lov_..." autoComplete="off" />
          </div>
          <Button type="submit" disabled={connecting} className="w-full xl:w-auto">
            {connecting ? <LoaderCircle size={16} className="animate-spin" /> : <KeyRound size={16} />}
            পরীক্ষা করে সংযোগ করুন
          </Button>
        </form>

        {accountsLoading && accounts.length === 0 ? <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin" /> অ্যাকাউন্ট আনা হচ্ছে…</p> : null}
        {!accountsLoading && accounts.length === 0 && <p className="mt-4 text-sm text-muted-foreground">এখনো কোনো Lovable অ্যাকাউন্ট সংযুক্ত হয়নি।</p>}
        <ul className="mt-4 space-y-3">
          {accounts.map((account) => <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 border border-border p-3">
            <div className="min-w-0">
              <p className="break-words font-semibold">{account.label}</p>
              <p className="break-all text-xs text-muted-foreground">{account.email}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {account.status === "connected" ? "সংযুক্ত" : "ত্রুটি — key আবার যাচাই করুন"}
                {account.key_last4 ? ` · key …${account.key_last4}` : ""}
                {account.last_verified_at ? ` · শেষ যাচাই ${formatDate(account.last_verified_at)}` : ""}
              </p>
            </div>
            <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" onClick={() => void handleRemoveAccount(account.id)} disabled={busyAccountId === account.id}>
              {busyAccountId === account.id ? <LoaderCircle size={14} className="animate-spin" /> : <Trash2 size={14} />} সরান
            </Button>
          </li>)}
        </ul>
      </section>

      <section aria-labelledby="projects-heading" className="border-b border-border pb-7">
        <h2 id="projects-heading" className="font-display text-xl">প্রজেক্ট</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(12rem,1fr)_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="source-account">উৎস অ্যাকাউন্ট</Label>
            <Select value={sourceAccountId} onValueChange={(value) => { setSourceAccountId(value); setSelectedProject(null); }}>
              <SelectTrigger id="source-account"><SelectValue placeholder="অ্যাকাউন্ট বাছুন" /></SelectTrigger>
              <SelectContent>
                {accounts.map((account) => <SelectItem key={account.id} value={account.id}>{account.label} — {account.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" onClick={() => void handleFetchProjects()} disabled={!sourceAccountId || projectsLoading}>
            {projectsLoading ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />} প্রজেক্ট আনুন
          </Button>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_12rem]">
          <Input aria-label="প্রজেক্ট খুঁজুন" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="প্রজেক্টের নাম বা আইডি খুঁজুন" />
          <Select value={projectPreviewFilter} onValueChange={setProjectPreviewFilter}>
            <SelectTrigger aria-label="প্রিভিউ অনুযায়ী বাছুন"><SelectValue placeholder="সব প্রজেক্ট" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব প্রজেক্ট</SelectItem>
              <SelectItem value="with_preview">প্রিভিউ লিংক আছে</SelectItem>
              <SelectItem value="without_preview">প্রিভিউ লিংক নেই</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {projectsError && <p role="alert" className="mt-3 text-sm text-destructive">{projectsError}</p>}
        {sourceAccountId && !projectsLoading && visibleProjects.length === 0 && !projectsError && <p className="mt-4 text-sm text-muted-foreground">{sourceProjects.length ? "এই খোঁজে কোনো প্রজেক্ট মেলেনি।" : "এই অ্যাকাউন্টের প্রজেক্ট আনতে “প্রজেক্ট আনুন”-এ চাপুন।"}</p>}
        <ul className="mt-4 space-y-3">
          {visibleProjects.map((project) => {
            const isSelected = selectedProject?.id === project.id;
            return <li key={project.id} className={`flex flex-wrap items-center justify-between gap-3 border p-3 ${isSelected ? "border-primary bg-primary/5" : "border-border"}`}>
              <div className="min-w-0">
                <p className="break-words font-semibold">{project.name}</p>
                <p className="break-all text-xs text-muted-foreground">আইডি: {project.id}</p>
                {project.url && <a href={project.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">প্রিভিউ খুলুন <ArrowUpRight size={12} /></a>}
              </div>
              <Button type="button" size="sm" variant={isSelected ? "default" : "outline"} onClick={() => setSelectedProject(isSelected ? null : project)}>
                {isSelected ? <><Check size={14} /> বাছাই হয়েছে</> : "বাছুন"}
              </Button>
            </li>;
          })}
        </ul>
      </section>

      <section aria-labelledby="wizard-heading" className="border-b border-border pb-7">
        <h2 id="wizard-heading" className="font-display text-xl">স্থানান্তরের ধাপ</h2>
        {!selectedProject && <p className="mt-2 text-sm text-muted-foreground">প্রথমে উপরে একটি প্রজেক্ট বাছুন।</p>}
        {selectedProject && <div className="mt-4 space-y-5">
          <p className="text-sm">বাছাই করা প্রজেক্ট: <strong className="break-words">{selectedProject.name}</strong> <span className="break-all text-xs text-muted-foreground">({selectedProject.id})</span></p>

          <ol className="space-y-4">
            <li className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center border border-primary bg-primary/10 text-primary"><Check size={15} /></span>
              <div><p className="font-medium">প্রজেক্ট বাছাই হয়েছে</p><p className="text-xs text-muted-foreground">{sourceAccount ? `${sourceAccount.label} থেকে` : ""}</p></div>
            </li>
            <li className="flex items-start gap-3">
              <span className={`grid size-7 shrink-0 place-items-center border ${destVerified ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>{destVerified ? <Check size={15} /> : "২"}</span>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="font-medium">গন্তব্য অ্যাকাউন্ট যাচাই করুন</p>
                <div className="grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_auto] sm:items-end">
                  <div className="space-y-2">
                    <Label htmlFor="dest-account">গন্তব্য অ্যাকাউন্ট</Label>
                    <Select value={destAccountId} onValueChange={(value) => { setDestAccountId(value); setDestVerified(false); setDestProjectCount(null); }}>
                      <SelectTrigger id="dest-account"><SelectValue placeholder="অ্যাকাউন্ট বাছুন" /></SelectTrigger>
                      <SelectContent>
                        {accounts.map((account) => <SelectItem key={account.id} value={account.id}>{account.label} — {account.email}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="button" variant="outline" onClick={() => void handleVerifyDestination()} disabled={!destAccountId || destVerifying || sameAccount}>
                    {destVerifying ? <LoaderCircle size={15} className="animate-spin" /> : <ShieldCheck size={15} />} গন্তব্য যাচাই করুন
                  </Button>
                </div>
                {sameAccount && <p className="text-xs text-destructive">উৎস ও গন্তব্য একই অ্যাকাউন্ট হতে পারবে না।</p>}
                {destVerified && destProjectCount !== null && <p className="text-xs text-muted-foreground">গন্তব্য অ্যাকাউন্ট যাচাই হয়েছে — {destProjectCount.toLocaleString("bn-BD")}টি প্রজেক্ট পাওয়া গেছে।</p>}
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className={`grid size-7 shrink-0 place-items-center border ${wizardStepReported ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>{wizardStepReported ? <Check size={15} /> : "৩"}</span>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="font-medium">Lovable-এ Transfer ownership করুন</p>
                <p className="text-xs leading-relaxed text-muted-foreground">Lovable-এ প্রজেক্টটি খুলে Project Settings → Transfer ownership থেকে গন্তব্য অ্যাকাউন্টে স্থানান্তর করুন। তারপর নিচের বোতামে চাপুন।</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" asChild>
                    <a href="https://lovable.dev" target="_blank" rel="noopener noreferrer">Lovable খুলুন <ArrowUpRight size={14} /></a>
                  </Button>
                  <Button type="button" onClick={() => void handleConfirmManualTransfer()} disabled={!destVerified || sameAccount || wizardBusy || wizardStepReported}>
                    {wizardBusy && !wizardStepReported ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowLeftRight size={15} />}
                    Lovable-এ স্থানান্তর সম্পন্ন করেছি
                  </Button>
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className={`grid size-7 shrink-0 place-items-center border ${wizardStepVerified ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : wizardStepFailed ? "border-destructive bg-destructive/10 text-destructive" : "border-border text-muted-foreground"}`}>{wizardStepVerified ? <Check size={15} /> : "৪"}</span>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="font-medium">গন্তব্যে যাচাই করুন</p>
                <p className="text-xs leading-relaxed text-muted-foreground">গন্তব্য অ্যাকাউন্টের প্রজেক্ট তালিকায় একই প্রজেক্ট আইডি পাওয়া গেলেই স্থানান্তর সফল দেখানো হবে।</p>
                {wizardRecord?.error_detail && <p role="alert" className="text-xs leading-relaxed text-destructive">{wizardRecord.error_detail}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => void handleWizardVerify()} disabled={!wizardStepReported || wizardStepVerified || wizardBusy}>
                    {wizardBusy && wizardStepReported && !wizardStepFailed ? <LoaderCircle size={15} className="animate-spin" /> : <ShieldCheck size={15} />} যাচাই করুন
                  </Button>
                  {wizardStepFailed && <Button type="button" variant="outline" onClick={() => void handleWizardRetry()} disabled={wizardBusy}>
                    <RefreshCw size={15} /> আবার যাচাইয়ের জন্য রাখুন
                  </Button>}
                </div>
                {wizardStepVerified && wizardRecord?.verified_at && <p className="text-xs text-muted-foreground">যাচাই হয়েছে: {formatDate(wizardRecord.verified_at)}</p>}
              </div>
            </li>
          </ol>
        </div>}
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
                <SelectItem value="verified">যাচাইকৃত</SelectItem>
                <SelectItem value="verification_failed">যাচাই ব্যর্থ</SelectItem>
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
            const sourceLabel = accounts.find((account) => account.id === record.source_account_id)?.label;
            const destLabel = accounts.find((account) => account.id === record.destination_account_id)?.label;
            return <article key={record.id} className="border-b border-border py-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words font-semibold">{record.project_name}</h3>
                    <span className={`inline-flex max-w-full items-center border px-2 py-1 text-[11px] leading-snug ${detail.className}`}>{detail.label}</span>
                  </div>
                  <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                    <div className="min-w-0"><dt className="text-muted-foreground">গন্তব্য</dt><dd className="break-all font-medium">{destLabel ? `${destLabel} — ` : ""}{record.destination_email}</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">প্রজেক্ট আইডি</dt><dd className="break-all font-medium">{record.project_id || "দেওয়া হয়নি"}</dd></div>
                    {sourceLabel && <div className="min-w-0"><dt className="text-muted-foreground">উৎস অ্যাকাউন্ট</dt><dd className="break-all font-medium">{sourceLabel}</dd></div>}
                    <div className="min-w-0 sm:col-span-2"><dt className="text-muted-foreground">তৈরির সময়</dt><dd>{formatDate(record.created_at)}</dd></div>
                    {record.verified_at && <div className="min-w-0 sm:col-span-2"><dt className="text-muted-foreground">যাচাইয়ের সময়</dt><dd>{formatDate(record.verified_at)}</dd></div>}
                  </dl>
                  {record.error_detail && <p role="alert" className="text-xs leading-relaxed text-destructive">{record.error_detail}</p>}
                  {recordEvents.length > 0 && <ol className="space-y-1 border-l border-border pl-3">
                    {recordEvents.map((recordEvent) => <li key={recordEvent.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                      <Clock3 size={12} className="shrink-0" />
                      <span>{eventLabels[recordEvent.event_type] ?? recordEvent.event_type}</span>
                      <time>{formatDate(recordEvent.created_at)}</time>
                    </li>)}
                  </ol>}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
                  {record.status === "pending_manual_transfer" && <Button type="button" size="sm" variant="outline" onClick={() => void handleRecordAction(record.id, "report_manual_transfer")} disabled={isBusy}>
                    {isBusy ? <LoaderCircle size={14} className="animate-spin" /> : <ArrowLeftRight size={14} />}
                    হাতে স্থানান্তর করেছি
                  </Button>}
                  {record.status === "awaiting_destination_verification" && <Button type="button" size="sm" onClick={() => void handleRecordAction(record.id, "verify")} disabled={isBusy}>
                    {isBusy ? <LoaderCircle size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                    যাচাই করুন
                  </Button>}
                  {record.status === "verification_failed" && <Button type="button" size="sm" variant="outline" onClick={() => void handleRecordAction(record.id, "retry")} disabled={isBusy}>
                    {isBusy ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    আবার চেষ্টা করুন
                  </Button>}
                  {record.status !== "cancelled" && record.status !== "verified" && <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" onClick={() => void handleRecordAction(record.id, "cancel")} disabled={isBusy}>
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
