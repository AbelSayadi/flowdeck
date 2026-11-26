import {
  Bot,
  Check,
  CheckCircle2,
  History,
  ListChecks,
  MessageSquare,
  Plus,
  Send,
  Settings,
  ShieldAlert,
  Square,
  Trash2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AI_TOOL_REGISTRY, getAiTool } from "@/ai/toolRegistry";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Textarea } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { cn, formatRelativeDate } from "@/lib/cn";
import { useAIStore } from "@/stores/useAIStore";
import { useAppStore } from "@/stores/useAppStore";

export function AIAssistantPage() {
  const setActivePage = useAppStore((s) => s.setActivePage);

  const providers = useAIStore((s) => s.providers);
  const profiles = useAIStore((s) => s.profiles);
  const conversations = useAIStore((s) => s.conversations);
  const activeConversationId = useAIStore((s) => s.activeConversationId);
  const messages = useAIStore((s) => s.messages);
  const tasks = useAIStore((s) => s.tasks);
  const sending = useAIStore((s) => s.sending);
  const error = useAIStore((s) => s.error);

  const loadAll = useAIStore((s) => s.loadAll);
  const setActiveProfile = useAIStore((s) => s.setActiveProfile);
  const createProfile = useAIStore((s) => s.createProfile);
  const selectConversation = useAIStore((s) => s.selectConversation);
  const createConversation = useAIStore((s) => s.createConversation);
  const deleteConversation = useAIStore((s) => s.deleteConversation);
  const sendMessage = useAIStore((s) => s.sendMessage);
  const cancelTurn = useAIStore((s) => s.cancelTurn);
  const approveToolCall = useAIStore((s) => s.approveToolCall);
  const rejectToolCall = useAIStore((s) => s.rejectToolCall);
  const clearError = useAIStore((s) => s.clearError);

  const [tab, setTab] = useState<"chat" | "history">("chat");
  const [prompt, setPrompt] = useState("");
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profName, setProfName] = useState("");
  const [profDesc, setProfDesc] = useState("");
  const [profPrompt, setProfPrompt] = useState("");

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeProvider = providers.find((p) => p.isActive);
  const activeProfile = profiles.find((p) => p.isActive);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || sending) return;
    const text = prompt;
    setPrompt("");
    await sendMessage(text);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Assistant"
        description="Optional orchestrator agent with structured task planning and explicit approval for FlowDeck tools."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {profiles.length > 0 && (
              <div className="flex items-center gap-1">
                <select
                  aria-label="Select agent profile"
                  value={activeProfile?.id ?? ""}
                  onChange={(e) => void setActiveProfile(e.target.value)}
                  className="h-8 rounded-lg border border-white/[0.10] bg-white/[0.06] px-2.5 text-xs text-zinc-100 focus:border-[var(--fd-accent-border)] focus:outline-none cursor-pointer"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id} className="bg-zinc-900">
                      Profile: {p.name}
                    </option>
                  ))}
                </select>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setProfileDialogOpen(true)}
                  title="New Agent Profile"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            {activeProvider && (
              <Badge variant="accent">
                {activeProvider.name} · {activeProvider.model}
              </Badge>
            )}
            <div className="fd-glass-well flex rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setTab("chat")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === "chat"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setTab("history")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === "history"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Tool History ({tasks.length})
              </button>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setActivePage("settings")}
            >
              <Settings className="h-3.5 w-3.5" />
              Providers
            </Button>
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-red-300 hover:text-red-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {tab === "chat" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
          <Card className="flex flex-col">
            <CardContent className="flex h-full flex-col gap-3">
              <Button
                size="sm"
                variant="primary"
                className="w-full justify-center"
                onClick={() => void createConversation("New Conversation")}
              >
                <Plus className="h-3.5 w-3.5" />
                New Conversation
              </Button>

              <div className="max-h-[430px] flex-1 space-y-1 overflow-y-auto">
                {conversations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    No conversations yet.
                  </p>
                ) : (
                  conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className={cn(
                        "group flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-xs transition-colors",
                        conv.id === activeConversationId
                          ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                          : "border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void selectConversation(conv.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{conv.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteConversation(conv.id)}
                        className="opacity-0 transition-opacity group-hover:opacity-100 text-zinc-500 hover:text-red-400 cursor-pointer"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-white/[0.08] pt-2.5 text-[11px] text-zinc-500">
                <div className="mb-1 font-medium text-zinc-400">
                  Approved Tools ({AI_TOOL_REGISTRY.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {AI_TOOL_REGISTRY.map((t) => (
                    <span
                      key={t.name}
                      className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="flex min-h-[540px] flex-col">
            <CardContent className="flex flex-1 flex-col justify-between gap-4">
              <div className="max-h-[430px] flex-1 space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.10] bg-white/[0.05] text-[var(--fd-accent)]">
                      <Bot className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-100">
                      FlowDeck Orchestrator
                    </h3>
                    <p className="mt-1 max-w-md text-xs text-zinc-400">
                      Ask the assistant to plan a task, inspect your notes/ideas/files, or prepare actions. Every tool call requires your explicit approval before executing.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {[
                        "List my ideas in Ideas Vault",
                        "Check my local system info",
                        "Create a quick note for today's priorities",
                      ].map((sample) => (
                        <Button
                          key={sample}
                          size="sm"
                          variant="secondary"
                          onClick={() => setPrompt(sample)}
                        >
                          {sample}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "rounded-2xl border p-3.5 text-sm",
                        msg.role === "user"
                          ? "ml-10 border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                          : "mr-6 border-white/[0.09] bg-black/25 text-zinc-100"
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="font-medium capitalize">
                          {msg.role === "user" ? "You" : "Orchestrator"}
                        </span>
                        <span>{formatRelativeDate(msg.createdAt)}</span>
                      </div>

                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-100">
                        {msg.content}
                      </p>

                      {msg.plan.length > 0 && (
                        <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                            <ListChecks className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                            Task Plan
                          </div>
                          <ol className="list-inside list-decimal space-y-1 text-xs text-zinc-300">
                            {msg.plan.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      )}

                      {msg.toolCalls.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {msg.toolCalls.map((tc) => {
                            const def = getAiTool(tc.toolName);
                            const pending = tc.status === "pending_approval";
                            return (
                              <div
                                key={tc.id}
                                className="rounded-xl border border-white/[0.10] bg-black/35 p-3 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <Wrench className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                                    <span className="font-mono font-semibold text-zinc-100">
                                      {tc.toolName}
                                    </span>
                                    {def?.sensitive && (
                                      <Badge variant="warning">
                                        <ShieldAlert className="h-3 w-3" />
                                        Action
                                      </Badge>
                                    )}
                                  </div>
                                  <Badge
                                    variant={
                                      tc.status === "completed"
                                        ? "success"
                                        : tc.status === "failed"
                                          ? "danger"
                                          : tc.status === "rejected"
                                            ? "muted"
                                            : "accent"
                                    }
                                  >
                                    {tc.status.replace("_", " ")}
                                  </Badge>
                                </div>

                                <p className="mt-1 text-[11px] text-zinc-400">
                                  {tc.reason}
                                </p>

                                <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.06] bg-black/40 p-2 font-mono text-[11px] text-zinc-300">
                                  {JSON.stringify(tc.args, null, 2)}
                                </pre>

                                {tc.resultSummary && (
                                  <div className="mt-2 whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 font-mono text-[11px] text-zinc-200">
                                    {tc.resultSummary}
                                  </div>
                                )}

                                {pending && (
                                  <div className="mt-2.5 flex items-center gap-2">
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      onClick={() =>
                                        void approveToolCall(msg.id, tc)
                                      }
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Approve & Execute
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        void rejectToolCall(msg.id, tc)
                                      }
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Reject
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="flex items-center gap-2 border-t border-white/[0.08] pt-3"
              >
                <Input
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    activeProvider
                      ? `Ask ${activeProvider.name} (${activeProvider.model})...`
                      : "Configure an AI provider in Settings first..."
                  }
                  disabled={sending}
                />
                {sending ? (
                  <Button variant="danger" onClick={cancelTurn}>
                    <Square className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!prompt.trim()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No AI tool executions yet"
          description="Approved or rejected tool calls requested by the AI orchestrator will be logged here."
        />
      ) : (
        <Card className="divide-y divide-white/[0.07] overflow-hidden">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-start justify-between gap-4 px-4 py-3 text-xs"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  {task.status === "completed" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                  <span className="font-mono font-semibold text-zinc-100">
                    {task.toolName}
                  </span>
                  <Badge
                    variant={
                      task.status === "completed"
                        ? "success"
                        : task.status === "failed"
                          ? "danger"
                          : "muted"
                    }
                  >
                    {task.status}
                  </Badge>
                </div>
                <p className="truncate font-mono text-[11px] text-zinc-400">
                  {task.resultSummary}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-zinc-500">
                {formatRelativeDate(task.createdAt)}
              </span>
            </div>
          ))}
        </Card>
      )}

      <Dialog
        open={profileDialogOpen}
        onClose={() => setProfileDialogOpen(false)}
        title="New Agent Profile"
        description="Create a specialized instruction profile for FlowDeck's orchestrator."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!profName.trim() || !profPrompt.trim()) return;
            await createProfile({
              name: profName,
              description: profDesc,
              systemPrompt: profPrompt,
              allowedTools: [],
            });
            setProfName("");
            setProfDesc("");
            setProfPrompt("");
            setProfileDialogOpen(false);
          }}
          className="space-y-3"
        >
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Profile Name
            </label>
            <Input
              value={profName}
              onChange={(e) => setProfName(e.target.value)}
              placeholder="e.g. GameVFXDB Producer"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Short Description
            </label>
            <Input
              value={profDesc}
              onChange={(e) => setProfDesc(e.target.value)}
              placeholder="Focuses on asset organization and checklists"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              System Instructions
            </label>
            <Textarea
              value={profPrompt}
              onChange={(e) => setProfPrompt(e.target.value)}
              placeholder="Always suggest concise steps and verify paths..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setProfileDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Profile
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
