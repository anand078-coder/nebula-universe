import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Compass,
  CopyCheck,
  GitBranch,
  Lightbulb,
  Loader2,
  Merge,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ConnectionSuggestion,
  DuplicatePairItem,
  IntelligenceReport,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  RelationshipType,
} from '../../types/universe';
import { RELATIONSHIP_META } from '../../data/relationshipTypes';

interface IntelligenceHubModalProps {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  onApproveConnection: (
    sourceId: string,
    targetId: string,
    relationshipType: RelationshipType,
    description?: string,
  ) => Promise<void> | void;
  onApproveDuplicateMerge: (primaryId: string, duplicateId: string) => Promise<void> | void;
  onHighlightNodes: (nodeIds: string[], connectionIds: string[]) => void;
  onNavigateToNode: (node: KnowledgeNode) => void;
  onOpenDiscoveryInAi: (prompt: string) => void;
  onClose: () => void;
}

type HubTab = 'summaries' | 'suggestions' | 'gaps' | 'duplicates';

const DISCOVERY_PROMPTS = [
  'What connections exist between my interests?',
  'Which projects share similar ideas?',
  'What have I forgotten to explore?',
];

export function IntelligenceHubModal({
  galaxies,
  nodes,
  connections,
  onApproveConnection,
  onApproveDuplicateMerge,
  onHighlightNodes,
  onNavigateToNode,
  onOpenDiscoveryInAi,
  onClose,
}: IntelligenceHubModalProps) {
  const [tab, setTab] = useState<HubTab>('summaries');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<IntelligenceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [handledSuggestions, setHandledSuggestions] = useState<
    Record<string, 'approved' | 'dismissed'>
  >({});
  const [confirmMergeId, setConfirmMergeId] = useState<string | null>(null);
  const [mergedIds, setMergedIds] = useState<Set<string>>(() => new Set());
  const [dismissedDupIds, setDismissedDupIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const runAnalysis = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/intelligence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'analyze',
            nodes,
            connections,
            galaxies: galaxies.map((g) => ({
              id: g.id,
              name: g.name,
              designation: g.designation,
            })),
          }),
        });
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const data = (await res.json()) as IntelligenceReport;
        if (!cancelled) setReport(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to analyze knowledge graph.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    runAnalysis();
    return () => {
      cancelled = true;
    };
  }, [galaxies, nodes, connections]);

  const handleApproveSug = async (s: ConnectionSuggestion) => {
    await onApproveConnection(s.sourceId, s.targetId, s.relationshipType, s.reason);
    setHandledSuggestions((prev) => ({ ...prev, [s.id]: 'approved' }));
  };

  const handleConfirmMerge = async (pair: DuplicatePairItem) => {
    await onApproveDuplicateMerge(pair.primaryNode.id, pair.duplicateNode.id);
    setMergedIds((prev) => new Set([...prev, pair.id]));
    setConfirmMergeId(null);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Knowledge Intelligence Hub"
      onClick={onClose}
    >
      <div
        className="nebula-glass flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl p-5 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
              <Brain className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold tracking-[0.18em] text-slate-50 uppercase">
                Knowledge Intelligence
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Summaries, non-automatic link suggestions, gap analysis, and duplicate review
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Knowledge Intelligence"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="nebula-scroll mt-3 flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-400/10 pb-2.5">
          {[
            { id: 'summaries' as const, label: 'Summaries & Discovery', icon: Sparkles },
            {
              id: 'suggestions' as const,
              label: `Connection Suggestions (${report?.connectionSuggestions.length ?? 0})`,
              icon: GitBranch,
            },
            {
              id: 'gaps' as const,
              label: `Knowledge Gaps (${report?.knowledgeGaps.length ?? 0})`,
              icon: Lightbulb,
            },
            {
              id: 'duplicates' as const,
              label: `Duplicates (${report?.duplicatePairs.length ?? 0})`,
              icon: CopyCheck,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/40'
                    : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="nebula-scroll mt-3 flex-1 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
              <span>Analyzing {nodes.length} nodes and {connections.length} pathways...</span>
            </div>
          ) : error || !report ? (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-4 text-xs text-rose-200">
              {error || 'Unable to generate knowledge intelligence report.'}
            </div>
          ) : (
            <>
              {tab === 'summaries' && (
                <div className="space-y-5">
                  {/* AI Discovery Quick Questions */}
                  <div>
                    <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-sky-300 uppercase">
                      AI Discovery Prompts
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {DISCOVERY_PROMPTS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            onOpenDiscoveryInAi(q);
                            onClose();
                          }}
                          className="rounded-xl border border-slate-400/20 bg-slate-900/65 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-sky-400/40 hover:text-sky-100"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Connected Clusters */}
                  <div>
                    <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                      Connected Knowledge Clusters ({report.summaries.clusterSummaries.length})
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {report.summaries.clusterSummaries.map((cluster) => (
                        <div
                          key={cluster.id}
                          className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-slate-100">
                              {cluster.title}
                            </p>
                            <span className="shrink-0 font-mono text-[10px] text-sky-300">
                              {cluster.size} nodes
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                            {cluster.summary}
                          </p>
                          <div className="mt-2 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onHighlightNodes(cluster.nodeIds, cluster.connectionIds);
                                const hub = nodes.find((n) => n.id === cluster.hubNodeId);
                                if (hub) onNavigateToNode(hub);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[10px] text-amber-100 hover:bg-amber-500/20"
                            >
                              <Compass className="h-3 w-3" />
                              <span>Highlight &amp; Focus Cluster</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Project Summaries */}
                  <div>
                    <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                      Project Summaries ({report.summaries.projectSummaries.length})
                    </h3>
                    <div className="space-y-2">
                      {report.summaries.projectSummaries.map((proj) => (
                        <div
                          key={proj.nodeId}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-slate-400/15 bg-slate-900/55 p-3 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-100">
                                {proj.title}
                              </span>
                              <span className="font-mono text-[9px] text-slate-400 uppercase">
                                {proj.category}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                              {proj.summary}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const target = nodes.find((n) => n.id === proj.nodeId);
                              if (target) onNavigateToNode(target);
                              onClose();
                            }}
                            className="shrink-0 self-start rounded-lg border border-slate-400/20 bg-slate-950/70 px-2.5 py-1 text-[10px] text-sky-200 hover:border-sky-400/40 sm:self-center"
                          >
                            Open Node
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Galaxy Summaries */}
                  <div>
                    <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                      Galaxy Summaries ({report.summaries.galaxySummaries.length})
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {report.summaries.galaxySummaries.map((gs) => (
                        <div
                          key={gs.galaxyId}
                          className="rounded-xl border border-slate-400/15 bg-slate-900/55 p-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-xs font-semibold text-slate-100">
                              {gs.name}
                            </span>
                            <span className="font-mono text-[9px] text-slate-400">
                              {gs.designation}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                            {gs.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'suggestions' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-400">
                    Suggested relationships are generated from shared concepts, tags, and cross-galaxy structure. No connection is created without your explicit approval.
                  </p>
                  {report.connectionSuggestions.length === 0 ? (
                    <div className="rounded-xl bg-slate-900/55 p-4 text-center text-xs text-slate-400">
                      No pending connection suggestions right now.
                    </div>
                  ) : (
                    report.connectionSuggestions.map((s) => {
                      const status = handledSuggestions[s.id];
                      const relMeta = RELATIONSHIP_META[s.relationshipType];
                      return (
                        <div
                          key={s.id}
                          className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${relMeta.badgeClass}`}
                              >
                                {s.relationshipType}
                              </span>
                              {s.isCrossGalaxy && (
                                <span className="rounded-full border border-slate-500/25 bg-slate-950/70 px-2 py-0.5 font-mono text-[9px] text-slate-300 uppercase">
                                  Cross-Galaxy
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-sky-300">
                              {s.confidence}% confidence
                            </span>
                          </div>

                          <p className="mt-1.5 text-xs font-medium text-slate-100">
                            {s.sourceTitle} ({s.sourceCategory}) → {s.targetTitle} ({s.targetCategory})
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{s.reason}</p>

                          <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onHighlightNodes([s.sourceId, s.targetId], []);
                                const src = nodes.find((n) => n.id === s.sourceId);
                                if (src) onNavigateToNode(src);
                                onClose();
                              }}
                              className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-300 hover:text-slate-100"
                            >
                              Preview in 3D
                            </button>

                            {status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                                <Check className="h-3 w-3" />
                                Connected
                              </span>
                            ) : status === 'dismissed' ? (
                              <span className="font-mono text-[10px] text-slate-500">
                                Dismissed
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHandledSuggestions((prev) => ({
                                      ...prev,
                                      [s.id]: 'dismissed',
                                    }))
                                  }
                                  className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-400 hover:text-slate-200"
                                >
                                  Dismiss
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveSug(s)}
                                  className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1 text-[10px] font-medium text-sky-100 hover:bg-sky-500/30"
                                >
                                  Approve &amp; Connect
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'gaps' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-400">
                    Areas with sparse details, missing connections, or underrepresented evidence layers.
                  </p>
                  {report.knowledgeGaps.length === 0 ? (
                    <div className="rounded-xl bg-slate-900/55 p-4 text-center text-xs text-slate-400">
                      No significant knowledge gaps identified.
                    </div>
                  ) : (
                    report.knowledgeGaps.map((gap) => (
                      <div
                        key={gap.id}
                        className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] text-amber-200 uppercase">
                            {gap.kind}
                          </span>
                          <span className="font-mono text-[9px] text-slate-400 uppercase">
                            {gap.galaxyName}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-100">
                          {gap.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-300">{gap.detail}</p>
                        <p className="mt-1 text-[11px] text-sky-300/90">
                          Suggestion: {gap.suggestion}
                        </p>
                        {gap.nodeId && (
                          <div className="mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                const target = nodes.find((n) => n.id === gap.nodeId);
                                if (target) {
                                  onHighlightNodes([target.id], []);
                                  onNavigateToNode(target);
                                }
                                onClose();
                              }}
                              className="rounded-lg border border-slate-400/20 bg-slate-950/70 px-2.5 py-1 text-[10px] text-sky-200 hover:border-sky-400/40"
                            >
                              Inspect Node
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'duplicates' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-400">
                    Potential duplicate pairs detected by title and concept similarity. Merging transfers tags, attachments, and connections onto the primary node and requires explicit confirmation.
                  </p>
                  {report.duplicatePairs.length === 0 ? (
                    <div className="rounded-xl bg-slate-900/55 p-4 text-center text-xs text-slate-400">
                      No potentially duplicate nodes detected across your universe.
                    </div>
                  ) : (
                    report.duplicatePairs.map((pair) => {
                      const isMerged = mergedIds.has(pair.id);
                      const isDismissed = dismissedDupIds.has(pair.id);
                      const confirming = confirmMergeId === pair.id;
                      return (
                        <div
                          key={pair.id}
                          className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] text-amber-300">
                              {pair.similarityPct}% similarity · {pair.reason}
                            </span>
                          </div>
                          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="rounded-lg border border-sky-400/25 bg-slate-950/70 p-2">
                              <span className="font-mono text-[9px] text-sky-300 uppercase">
                                Keep Primary ({pair.primaryGalaxy})
                              </span>
                              <p className="mt-0.5 text-xs font-medium text-slate-100">
                                {pair.primaryNode.title}
                              </p>
                            </div>
                            <div className="rounded-lg border border-rose-400/25 bg-slate-950/70 p-2">
                              <span className="font-mono text-[9px] text-rose-300 uppercase">
                                Merge Duplicate ({pair.duplicateGalaxy})
                              </span>
                              <p className="mt-0.5 text-xs font-medium text-slate-100">
                                {pair.duplicateNode.title}
                              </p>
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center justify-end gap-2">
                            {isMerged ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                                <Check className="h-3 w-3" />
                                Merged into primary node
                              </span>
                            ) : isDismissed ? (
                              <span className="font-mono text-[10px] text-slate-500">
                                Kept separate
                              </span>
                            ) : confirming ? (
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-[10px] text-rose-200">
                                  <AlertTriangle className="h-3 w-3" />
                                  Remove duplicate after merging?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmMergeId(null)}
                                  className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-300"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmMerge(pair)}
                                  className="rounded-lg border border-rose-400/45 bg-rose-500/25 px-3 py-1 text-[10px] font-medium text-rose-100 hover:bg-rose-500/35"
                                >
                                  Confirm Merge
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDismissedDupIds((prev) => new Set([...prev, pair.id]))
                                  }
                                  className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-400 hover:text-slate-200"
                                >
                                  Keep Separate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmMergeId(pair.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-[10px] font-medium text-amber-100 hover:bg-amber-500/30"
                                >
                                  <Merge className="h-3 w-3" />
                                  <span>Review Merge</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
