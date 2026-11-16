import { useState } from "react";
import { Check, LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adminAuth } from "@/lib/admin-auth";
import { createSummarySourceKey, type SummaryInput } from "@/lib/series-summary";

interface BengaliSummaryDraftProps {
  input: SummaryInput;
  onApprove: (summary: string) => void;
}

const BengaliSummaryDraft = ({ input, onApprove }: BengaliSummaryDraftProps) => {
  const [draft, setDraft] = useState("");
  const [generatedFrom, setGeneratedFrom] = useState<string | null>(null);
  const [approvedFrom, setApprovedFrom] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const sourceKey = createSummarySourceKey(input);
  const isCurrentDraft = generatedFrom === sourceKey;
  const isApproved = approvedFrom === sourceKey;

  const generateDraft = async () => {
    setGenerating(true);
    setErrorMessage("");
    setApprovedFrom(null);
    const requestedSource = sourceKey;

    try {
      const { data: { session } } = await adminAuth.auth.getSession();
      if (!session?.access_token) throw new Error("অ্যাডমিন হিসেবে আবার প্রবেশ করুন।");

      const { data, error } = await adminAuth.functions.invoke<{ summary?: string; error?: string }>(
        "generate-bengali-series-summary",
        {
          body: input,
          headers: { Authorization: `Bearer ${session.access_token}` },
        },
      );
      if (error) throw new Error(data?.error || error.message || "খসড়া তৈরি করা যায়নি।");
      if (data?.error) throw new Error(data.error);
      if (!data?.summary?.trim()) throw new Error("Lovable AI কোনো সারাংশ ফেরত দেয়নি।");

      setDraft(data.summary.trim());
      setGeneratedFrom(requestedSource);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "বাংলা সারাংশ তৈরি করা যায়নি।");
    } finally {
      setGenerating(false);
    }
  };

  const approveDraft = () => {
    const reviewedSummary = draft.trim();
    if (!reviewedSummary || !isCurrentDraft) return;
    onApprove(reviewedSummary);
    setApprovedFrom(sourceKey);
  };

  return (
    <section className="space-y-2.5 border-t border-border pt-3" aria-label="বাংলা সারাংশের খসড়া">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm">বাংলা সারাংশ</h3>
          <p className="text-[10px] text-muted-foreground">Lovable AI-এর খসড়া সম্পাদনা করে অনুমোদন করুন</p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={generateDraft} disabled={generating}>
          {generating ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {generating ? "তৈরি হচ্ছে…" : "খসড়া তৈরি"}
        </Button>
      </div>

      {draft && (
        <div className="space-y-2">
          <Textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setApprovedFrom(null);
            }}
            rows={4}
            maxLength={1200}
            aria-label="বাংলা সারাংশ সম্পাদনা"
            className="text-xs"
          />
          {!isCurrentDraft ? (
            <p className="text-xs text-destructive">সিরিজের তথ্য বদলেছে। অনুমোদনের আগে নতুন খসড়া তৈরি করুন।</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={approveDraft} disabled={!draft.trim() || isApproved}>
                <Check /> {isApproved ? "অনুমোদিত" : "অনুমোদন করে ব্যবহার করুন"}
              </Button>
              {isApproved && <span className="text-xs text-muted-foreground">সারাংশটি ফর্মে যোগ হয়েছে; সংরক্ষণ করলে প্রকাশিত হবে।</span>}
            </div>
          )}
        </div>
      )}

      {errorMessage && <p role="alert" className="text-xs text-destructive">{errorMessage}</p>}
    </section>
  );
};

export default BengaliSummaryDraft;