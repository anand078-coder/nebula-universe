import { memo, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Brain,
  Check,
  Compass,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AiCompanionResponse,
  AiProposedAction,
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
} from '../../types/universe';

interface AiCompanionFloatingProps {
  isOpen: boolean;
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activeGalaxyId: GalaxyCategoryId | null;
  selectedNode: KnowledgeNode | null;
  hasActiveHighlights: boolean;
  externalPrompt?: { id: number; text: string } | null;
  onToggleOpen: () => void;
  onOpenIntelligenceHub: () => void;
  onHighlightResults: (nodeIds: string[], connectionIds: string[]) => void;
  onClearHighlights: () => void;
  onNavigateToNode: (node: KnowledgeNode) => void;
  onAuthorizeAction: (action: AiProposedAction) => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'llm-grounded' | 'local-grounded';
  referencedNodeIds?: string[];
  actions?: AiProposedAction[];
}

const EXAMPLE_COMMANDS = [
  'What have I learned about building businesses?',
  'What connections exist between my interests?',
  'Which projects share similar ideas?',
  'What have I forgotten to explore?',
  'Create a node about Docker.',
];

export const AiCompanionFloating = memo(function AiCompanionFloating({
  isOpen,
  galaxies,
  nodes,
  connections,
  activeGalaxyId,
  selectedNode,
  hasActiveHighlights,
  externalPrompt,
  onToggleOpen,
  onOpenIntelligenceHub,
  onHighlightResults,
  onClearHighlights,
  onNavigateToNode,
  onAuthorizeAction,
}: AiCompanionFloatingProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionStates, setActionStates] = useState<
    Record<string, 'authorized' | 'dismissed'>
  >({});
  const [lastContextNodeIds, setLastContextNodeIds] = useState<string[]>([]);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      mode: 'local-grounded',
      text: 'NEBULA AI Companion online. I retrieve strictly from your actual knowledge base and always ask authorization before creating, editing, or deleting nodes.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastExternalPromptIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, isOpen]);

  const activeGalaxy = activeGalaxyId
    ? galaxies.find((g) => g.id === activeGalaxyId) ?? null
    : null;

  useEffect(() => {
    if (
      externalPrompt &&
      externalPrompt.id !== lastExternalPromptIdRef.current
    ) {
      lastExternalPromptIdRef.current = externalPrompt.id;
      void sendPrompt(externalPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  const sendPrompt = async (rawText: string) => {
    const prompt = rawText.trim();
    if (!prompt || loading) return;

    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: prompt,
    };

    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          nodes,
          connections,
          galaxies: galaxies.map((g) => ({
            id: g.id,
            name: g.name,
            designation: g.designation,
          })),
          activeGalaxyId,
          selectedNodeId: selectedNode?.id ?? null,
          contextNodeIds:
            lastContextNodeIds.length > 0
              ? lastContextNodeIds
              : selectedNode
                ? [selectedNode.id]
                : [],
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = (await response.json()) as AiCompanionResponse;

      if (data.referencedNodeIds.length > 0 || data.highlightConnectionIds.length > 0) {
        onHighlightResults(data.referencedNodeIds, data.highlightConnectionIds);
      }

      if (data.referencedNodeIds.length > 0) {
        setLastContextNodeIds(data.referencedNodeIds);
      }

      if (data.navigateToNodeId) {
        const navTarget = nodes.find((n) => n.id === data.navigateToNodeId);
        if (navTarget) {
          onNavigateToNode(navTarget);
        }
      }

      const botTurn: ChatTurn = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        mode: data.mode,
        referencedNodeIds: data.referencedNodeIds,
        actions: data.proposedActions,
      };
      setTurns((prev) => [...prev, botTurn]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Unable to reach the server-side AI endpoint (/api/ai/companion). Please verify the backend server is running.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="pointer-events-auto fixed right-4 bottom-4 z-40 hidden sm:right-6 sm:bottom-6 sm:block">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Open AI Companion"
          className="nebula-glass flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-400/45 hover:text-sky-100"
        >
          <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-300">
            <Bot className="h-3.5 w-3.5" />
            {hasActiveHighlights && (
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-amber-400" />
            )}
          </span>
          <span className="font-display tracking-wider">AI Companion</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="NEBULA AI Companion"
      className="nebula-glass hud-fade pointer-events-auto fixed right-4 bottom-4 z-40 flex max-h-[74dvh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl text-slate-100 shadow-2xl sm:right-6 sm:bottom-6 sm:w-[410px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-400/12 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xs font-semibold tracking-[0.18em] text-slate-50 uppercase">
                AI Companion
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[8px] tracking-wider text-emerald-300 uppercase">
                <ShieldCheck className="h-2.5 w-2.5" />
                Server API
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[9px] text-slate-400">
              {selectedNode
                ? `Focused: ${selectedNode.title}`
                : activeGalaxy
                  ? `Inside ${activeGalaxy.name}`
                  : 'Universe Overview'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {hasActiveHighlights && (
            <button
              type="button"
              onClick={onClearHighlights}
              className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 font-mono text-[9px] text-amber-200 hover:bg-amber-500/20"
            >
              Clear Highlights
            </button>
          )}
          <button
            type="button"
            onClick={onOpenIntelligenceHub}
            title="Knowledge Intelligence Hub"
            aria-label="Open Knowledge Intelligence Hub"
            className="rounded-lg p-1 text-amber-300 hover:bg-slate-800/60 hover:text-amber-200"
          >
            <Brain className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="Minimize AI Companion"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Command Chips */}
      <div className="nebula-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto overflow-y-hidden border-b border-slate-400/10 px-3 py-2">
        {EXAMPLE_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => sendPrompt(cmd)}
            className="shrink-0 rounded-full border border-slate-400/15 bg-slate-900/65 px-2.5 py-1 text-[10px] text-slate-300 transition-colors hover:border-sky-400/40 hover:text-sky-100"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Conversation Messages */}
      <div ref={scrollRef} className="nebula-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`rounded-2xl p-3 text-xs leading-relaxed ${
              turn.role === 'user'
                ? 'ml-8 bg-sky-500/15 text-sky-50 ring-1 ring-sky-400/30'
                : 'mr-2 bg-slate-900/75 text-slate-200 ring-1 ring-slate-400/12'
            }`}
          >
            <p className="whitespace-pre-line">{turn.text}</p>

            {/* Referenced Knowledge Nodes (3D highlighted + click to fly camera) */}
            {turn.referencedNodeIds && turn.referencedNodeIds.length > 0 && (
              <div className="mt-2.5 space-y-1 border-t border-slate-400/10 pt-2">
                <span className="block font-mono text-[9px] tracking-[0.14em] text-amber-300 uppercase">
                  Highlighted in Universe ({turn.referencedNodeIds.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {turn.referencedNodeIds.map((nid) => {
                    const n = nodes.find((item) => item.id === nid);
                    if (!n) return null;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onNavigateToNode(n)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-100 transition-colors hover:bg-amber-500/20"
                      >
                        <Compass className="h-3 w-3 text-amber-300" />
                        <span>{n.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Proposed Mutations Requiring Explicit User Authorization */}
            {turn.actions && turn.actions.length > 0 && (
              <div className="mt-2.5 space-y-2 border-t border-slate-400/10 pt-2">
                {turn.actions.map((action) => {
                  const status = actionStates[action.id];
                  return (
                    <div
                      key={action.id}
                      className={`rounded-xl border p-2.5 ${
                        action.requiresDestructiveConfirm
                          ? 'border-rose-400/35 bg-rose-950/30'
                          : 'border-sky-400/30 bg-slate-950/75'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {action.requiresDestructiveConfirm ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                        ) : (
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                        )}
                        <p className="text-[11px] font-medium text-slate-100">
                          {action.summary}
                        </p>
                      </div>

                      {status === 'authorized' ? (
                        <p className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                          <Check className="h-3 w-3" />
                          Authorized &amp; Applied
                        </p>
                      ) : status === 'dismissed' ? (
                        <p className="mt-2 font-mono text-[10px] text-slate-500">
                          Action dismissed
                        </p>
                      ) : (
                        <div className="mt-2 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setActionStates((prev) => ({
                                ...prev,
                                [action.id]: 'dismissed',
                              }))
                            }
                            className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-300 hover:text-slate-100"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAuthorizeAction(action);
                              setActionStates((prev) => ({
                                ...prev,
                                [action.id]: 'authorized',
                              }));
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-[10px] font-medium ${
                              action.requiresDestructiveConfirm
                                ? 'border-rose-400/45 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35'
                                : 'border-sky-400/45 bg-sky-500/25 text-sky-100 hover:bg-sky-500/35'
                            }`}
                          >
                            {action.requiresDestructiveConfirm
                              ? 'Confirm & Execute'
                              : 'Authorize & Apply'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-slate-900/70 px-3 py-2 text-[11px] text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
            <span>Querying knowledge graph...</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex items-center gap-2 border-t border-slate-400/12 bg-slate-950/60 p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask or command NEBULA AI..."
          aria-label="AI Companion command input"
          className="flex-1 rounded-xl border border-slate-400/20 bg-slate-900/80 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/45"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send AI command"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/20 text-sky-200 transition-colors hover:bg-sky-500/30 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
});
