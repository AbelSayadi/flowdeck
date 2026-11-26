import { Lightbulb } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/stores/useAppStore";

interface PlannedPageProps {
  title: string;
  phase: string;
  description: string;
  icon: ReactNode;
  highlights: string[];
}

export function PlannedPage({
  title,
  phase,
  description,
  icon,
  highlights,
}: PlannedPageProps) {
  const setActivePage = useAppStore((s) => s.setActivePage);

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description={description}
        actions={<Badge variant="accent">Scheduled for {phase}</Badge>}
      />

      <Card>
        <CardContent className="space-y-4 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-[var(--fd-accent)]">
              {icon}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Not yet implemented in Phase 1
              </h2>
              <p className="text-xs text-zinc-400">
                FlowDeck is being built phase by phase. This section will become active in {phase}.
              </p>
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-2 pt-1 text-xs text-zinc-300 sm:grid-cols-2">
            {highlights.map((item) => (
              <li
                key={item}
                className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2"
              >
                {item}
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setActivePage("ideas-vault")}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Capture an idea for {title} in Ideas Vault
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
