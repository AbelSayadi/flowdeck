import { create } from "zustand";
import { buildToolsPrompt, getAiTool } from "@/ai/toolRegistry";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type {
  AgentProfile,
  AiConversation,
  AiMessage,
  AiProviderView,
  AiTaskEntry,
  AiToolCall,
  CreateAgentProfileInput,
  CreateMcpServerInput,
  McpServer,
  UpdateAiProviderInput,
} from "@/types/core";

interface AIStoreState {
  providers: AiProviderView[];
  profiles: AgentProfile[];
  mcpServers: McpServer[];
  conversations: AiConversation[];
  activeConversationId: string | null;
  messages: AiMessage[];
  tasks: AiTaskEntry[];
  sending: boolean;
  error: string | null;
  turnToken: number;

  loadAll: () => Promise<void>;
  loadProviders: () => Promise<void>;
  updateProvider: (input: UpdateAiProviderInput) => Promise<void>;
  setActiveProvider: (id: string) => Promise<void>;
  testProvider: (id: string) => Promise<string>;

  loadProfiles: () => Promise<void>;
  createProfile: (input: CreateAgentProfileInput) => Promise<void>;
  setActiveProfile: (id: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;

  loadMcpServers: () => Promise<void>;
  createMcpServer: (input: CreateMcpServerInput) => Promise<void>;
  toggleMcpServer: (id: string, enabled: boolean) => Promise<void>;
  deleteMcpServer: (id: string) => Promise<void>;
  probeMcpServer: (id: string) => Promise<McpServer>;

  selectConversation: (id: string) => Promise<void>;
  createConversation: (title?: string) => Promise<AiConversation>;
  deleteConversation: (id: string) => Promise<void>;

  sendMessage: (text: string) => Promise<void>;
  cancelTurn: () => void;
  approveToolCall: (messageId: string, toolCall: AiToolCall) => Promise<void>;
  rejectToolCall: (messageId: string, toolCall: AiToolCall) => Promise<void>;
  clearError: () => void;
}

export const useAIStore = create<AIStoreState>((set, get) => ({
  providers: [],
  profiles: [],
  mcpServers: [],
  conversations: [],
  activeConversationId: null,
  messages: [],
  tasks: [],
  sending: false,
  error: null,
  turnToken: 0,

  async loadAll() {
    const [providers, profiles, mcpServers, conversations, tasks] =
      await Promise.all([
        api.listAiProviders(),
        api.listAgentProfiles(),
        api.listMcpServers(),
        api.listAiConversations(),
        api.listAiTasks(100),
      ]);
    const activeId =
      get().activeConversationId &&
      conversations.some((c) => c.id === get().activeConversationId)
        ? get().activeConversationId
        : (conversations[0]?.id ?? null);
    const messages = activeId ? await api.listAiMessages(activeId) : [];
    set({
      providers,
      profiles,
      mcpServers,
      conversations,
      activeConversationId: activeId,
      messages,
      tasks,
    });
  },

  async loadProviders() {
    const providers = await api.listAiProviders();
    set({ providers });
  },

  async updateProvider(input) {
    await api.updateAiProvider(input);
    await get().loadProviders();
  },

  async setActiveProvider(id) {
    const providers = await api.setActiveAiProvider(id);
    set({ providers });
  },

  async testProvider(id) {
    return api.testAiProvider(id);
  },

  async loadProfiles() {
    const profiles = await api.listAgentProfiles();
    set({ profiles });
  },

  async createProfile(input) {
    await api.createAgentProfile(input);
    await get().loadProfiles();
  },

  async setActiveProfile(id) {
    const profiles = await api.setActiveAgentProfile(id);
    set({ profiles });
  },

  async deleteProfile(id) {
    await api.deleteAgentProfile(id);
    await get().loadProfiles();
  },

  async loadMcpServers() {
    const mcpServers = await api.listMcpServers();
    set({ mcpServers });
  },

  async createMcpServer(input) {
    await api.createMcpServer(input);
    await get().loadMcpServers();
  },

  async toggleMcpServer(id, enabled) {
    await api.toggleMcpServer(id, enabled);
    await get().loadMcpServers();
  },

  async deleteMcpServer(id) {
    await api.deleteMcpServer(id);
    await get().loadMcpServers();
  },

  async probeMcpServer(id) {
    const updated = await api.probeMcpServer(id);
    await get().loadMcpServers();
    return updated;
  },

  async selectConversation(id) {
    const messages = await api.listAiMessages(id);
    set({ activeConversationId: id, messages, error: null });
  },

  async createConversation(title = "New Conversation") {
    const conv = await api.createAiConversation(title);
    const conversations = await api.listAiConversations();
    set({
      conversations,
      activeConversationId: conv.id,
      messages: [],
      error: null,
    });
    return conv;
  },

  async deleteConversation(id) {
    await api.deleteAiConversation(id);
    const conversations = await api.listAiConversations();
    const nextId =
      get().activeConversationId === id
        ? (conversations[0]?.id ?? null)
        : get().activeConversationId;
    const messages = nextId ? await api.listAiMessages(nextId) : [];
    set({ conversations, activeConversationId: nextId, messages });
  },

  async sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || get().sending) return;

    const myToken = get().turnToken + 1;
    set({ sending: true, error: null, turnToken: myToken });

    try {
      let convId = get().activeConversationId;
      if (!convId) {
        const created = await get().createConversation(trimmed.slice(0, 48));
        convId = created.id;
      }

      const userMsg = await api.saveAiMessage({
        conversationId: convId,
        role: "user",
        content: trimmed,
        plan: [],
        toolCalls: [],
      });
      set((s) => ({ messages: [...s.messages, userMsg] }));

      const history = get()
        .messages.slice(-12)
        .map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        }));

      const activeProfile = get().profiles.find((p) => p.isActive);
      const response = await api.aiOrchestratorTurn({
        history,
        toolsPrompt: buildToolsPrompt(),
        profilePrompt: activeProfile?.systemPrompt ?? null,
      });

      if (get().turnToken !== myToken) return;

      const assistantMsg = await api.saveAiMessage({
        conversationId: convId,
        role: "assistant",
        content: response.reply,
        plan: response.plan,
        toolCalls: response.toolCalls,
      });

      const conversations = await api.listAiConversations();
      set((s) => ({
        messages: [...s.messages, assistantMsg],
        conversations,
        sending: false,
      }));
    } catch (err) {
      if (get().turnToken !== myToken) return;
      set({
        sending: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  cancelTurn() {
    set((s) => ({ sending: false, turnToken: s.turnToken + 1 }));
  },

  async approveToolCall(messageId, toolCall) {
    const convId = get().activeConversationId;
    if (!convId) return;

    const toolDef = getAiTool(toolCall.toolName);
    let status = "completed";
    let resultSummary = "";

    try {
      if (!toolDef) {
        throw new Error(`Unknown or unapproved tool: ${toolCall.toolName}`);
      }
      resultSummary = await toolDef.execute(toolCall.args);
    } catch (err) {
      status = "failed";
      resultSummary = err instanceof Error ? err.message : String(err);
    }

    const updatedMessages = get().messages.map((msg) => {
      if (msg.id !== messageId) return msg;
      return {
        ...msg,
        toolCalls: msg.toolCalls.map((tc) =>
          tc.id === toolCall.id ? { ...tc, status, resultSummary } : tc
        ),
      };
    });

    const targetMsg = updatedMessages.find((m) => m.id === messageId);
    if (targetMsg) {
      await api.updateAiMessageTools(messageId, targetMsg.toolCalls);
    }

    await api.recordAiTask({
      conversationId: convId,
      toolName: toolCall.toolName,
      argsJson: JSON.stringify(toolCall.args),
      status,
      resultSummary,
    });

    const tasks = await api.listAiTasks(100);
    set({ messages: updatedMessages, tasks });
    await useAppStore.getState().refreshActivity();
  },

  async rejectToolCall(messageId, toolCall) {
    const convId = get().activeConversationId;
    if (!convId) return;

    const updatedMessages = get().messages.map((msg) => {
      if (msg.id !== messageId) return msg;
      return {
        ...msg,
        toolCalls: msg.toolCalls.map((tc) =>
          tc.id === toolCall.id
            ? { ...tc, status: "rejected", resultSummary: "Rejected by user." }
            : tc
        ),
      };
    });

    const targetMsg = updatedMessages.find((m) => m.id === messageId);
    if (targetMsg) {
      await api.updateAiMessageTools(messageId, targetMsg.toolCalls);
    }

    await api.recordAiTask({
      conversationId: convId,
      toolName: toolCall.toolName,
      argsJson: JSON.stringify(toolCall.args),
      status: "rejected",
      resultSummary: "Rejected by user.",
    });

    const tasks = await api.listAiTasks(100);
    set({ messages: updatedMessages, tasks });
    await useAppStore.getState().refreshActivity();
  },

  clearError() {
    set({ error: null });
  },
}));
