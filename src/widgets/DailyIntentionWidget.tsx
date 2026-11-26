import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import { formatLocalDate } from "@/lib/date";
import type { WidgetInstance } from "@/types/core";

export function DailyIntentionWidget({
  instance,
  onUpdateConfig,
}: {
  instance: WidgetInstance;
  onUpdateConfig: (cfg: Record<string, unknown>) => void;
}) {
  const today = formatLocalDate();
  const storedDate =
    typeof instance.config.date === "string" ? instance.config.date : today;
  const initialGoal =
    storedDate === today && typeof instance.config.goal === "string"
      ? instance.config.goal
      : "";
  const initialReflection =
    storedDate === today && typeof instance.config.reflection === "string"
      ? instance.config.reflection
      : "";

  const [goal, setGoal] = useState(initialGoal);
  const [reflection, setReflection] = useState(initialReflection);

  useEffect(() => {
    setGoal(initialGoal);
    setReflection(initialReflection);
  }, [initialGoal, initialReflection]);

  useEffect(() => {
    if (goal === initialGoal && reflection === initialReflection) return;
    const t = window.setTimeout(() => {
      onUpdateConfig({
        ...instance.config,
        date: today,
        goal,
        reflection,
      });
    }, 450);
    return () => window.clearTimeout(t);
  }, [goal, reflection, initialGoal, initialReflection, today]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-zinc-400">
        <span className="flex items-center gap-1.5 font-medium text-amber-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Today&apos;s #1 Focus
        </span>
        <span className="font-mono text-[10px] text-zinc-500">{today}</span>
      </div>
      <Input
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        placeholder="What is the ONE thing that makes today a win?"
        className="h-8 text-xs font-medium"
      />
      <textarea
        value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        placeholder="Quick notes or evening reflection..."
        rows={3}
        className="w-full resize-none rounded-xl border border-white/[0.08] bg-black/20 p-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[var(--fd-accent-border)] focus:outline-none"
      />
    </div>
  );
}
