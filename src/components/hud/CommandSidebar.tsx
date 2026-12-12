import { memo, useMemo } from 'react';
import {
  Bot,
  Brain,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Orbit,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  ActivityEntry,
  CommandSection,
  GalaxyCategoryId,
  ImportanceLevel,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  NodeType,
  UniverseSettings,
} from '../../types/universe';
import {
  buildTimelineEvents,
  groupTimelineEvents,
} from '../../utils/timelineBuilder';
import { NODE_TYPES, NODE_TYPE_META } from '../../data/nodeTypes';
import { SettingsPopover } from './SettingsPopover';

interface CommandSidebarProps {
  expanded: boolean;
  activeSection: CommandSection;
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activityLog: ActivityEntry[];
  nodeCountsByGalaxy: Record<string, number>;
  activeGalaxyId: GalaxyCategoryId | null;
  selectedNode: KnowledgeNode | null;
  settings: UniverseSettings;
  searchQuery: string;
  filterType: NodeType | 'ALL';
  filterCategory: GalaxyCategoryId | 'ALL';
  minImportance: ImportanceLevel | 0;
  matchingNodes: KnowledgeNode[];
  onToggleExpanded: () => void;
  onSelectSection: (section: CommandSection) => void;
  onEnterUniverse: () => void;
  onEnterGalaxy: (galaxyId: GalaxyCategoryId) => void;
  onSelectNode: (node: KnowledgeNode) => void;
  onToggleFavorite: (nodeId: string) => void;
  onSearchChange: (q: string) => void;
  onFilterTypeChange: (t: NodeType | 'ALL') => void;
  onFilterCategoryChange: (c: GalaxyCategoryId | 'ALL') => void;
  onMinImportanceChange: (imp: ImportanceLevel | 0) => void;
  onOpenCreateGalaxy: () => void;
  onOpenAiCompanion: () => void;
  onOpenIntelligenceHub: () => void;
  onOpenTimelineModal: () => void;
  onUpdateSettings: (patch: Partial<UniverseSettings>) => void;
  onResetCamera: () => void;
  onResetSampleNodes: () => void;
}

const NAV_ITEMS: {
  id: CommandSection | 'insights';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'universe', label: 'Universe', icon: Globe },
  { id: 'galaxies', label: 'Galaxies', icon: Orbit },
  { id: 'nodes', label: 'All Nodes', icon: Sparkles },
  { id: 'activity', label: 'Recent Activity', icon: Clock },
  { id: 'favourites', label: 'Favourites', icon: Star },
  { id: 'timeline', label: 'Timeline', icon: CalendarRange },
  { id: 'ai', label: 'AI Assistant', icon: Bot },
  { id: 'insights', label: 'Knowledge Intelligence', icon: Brain },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const CommandSidebar = memo(function CommandSidebar({
  expanded,
  activeSection,
  galaxies,
  nodes,
  connections,
  activityLog,
  nodeCountsByGalaxy,
  activeGalaxyId,
  selectedNode,
  settings,
  searchQuery,
  filterType,
  filterCategory,
  minImportance,
  matchingNodes,
  onToggleExpanded,
  onSelectSection,
  onEnterUniverse,
  onEnterGalaxy,
  onSelectNode,
  onToggleFavorite,
  onSearchChange,
  onFilterTypeChange,
  onFilterCategoryChange,
  onMinImportanceChange,
  onOpenCreateGalaxy,
  onOpenAiCompanion,
  onOpenIntelligenceHub,
  onOpenTimelineModal,
  onUpdateSettings,
  onResetCamera,
  onResetSampleNodes,
}: CommandSidebarProps) {
  const favourites = useMemo(
    () => nodes.filter((n) => Boolean(n.isFavorite)),
    [nodes],
  );

  const timelineGroups = useMemo(() => {
    const events = buildTimelineEvents({
      nodes,
      connections,
      galaxies,
      activityLog,
    });
    return groupTimelineEvents(events, 'monthly');
  }, [nodes, connections, galaxies, activityLog]);

  return (
    <div className="pointer-events-auto flex items-start gap-2">
      {/* Compact Vertical Icon Rail */}
      <nav
        aria-label="Command Centre navigation"
        className="nebula-glass flex flex-col items-center gap-1 rounded-2xl p-1.5"
      >
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-label={expanded ? 'Collapse command panel' : 'Expand command panel'}
          aria-expanded={expanded}
          className="mb-1 flex h-8 w-8 items-center justify-center rounded-xl border border-slate-400/15 bg-slate-900/60 text-slate-300 transition-colors hover:border-sky-400/40 hover:text-sky-200"
        >
          {expanded ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCurrent =
            item.id === 'universe'
              ? !activeGalaxyId && (!expanded || activeSection === 'universe')
              : expanded && activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => {
                if (item.id === 'universe') {
                  onEnterUniverse();
                  onSelectSection('universe');
                } else if (item.id === 'ai') {
                  onOpenAiCompanion();
                } else if (item.id === 'insights') {
                  onOpenIntelligenceHub();
                } else {
                  onSelectSection(item.id);
                }
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                isCurrent
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </nav>

      {/* Expandable Glassmorphic Control Panel */}
      {expanded && (
        <aside
          aria-label="Command Centre panel"
          className="nebula-glass hud-fade flex max-h-[calc(100dvh-16rem)] w-[calc(100vw-5.5rem)] max-w-[300px] flex-col rounded-2xl p-3.5 text-slate-100 sm:max-h-[calc(100dvh-13.5rem)] sm:w-76"
        >
          {activeSection === 'galaxies' && (
            <>
              <div className="flex items-center justify-between border-b border-slate-400/10 pb-2.5">
                <div>
                  <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                    Galaxies ({galaxies.length})
                  </h2>
                  <p className="text-[10px] text-slate-400">Select a sector to enter</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenCreateGalaxy}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-1 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
                >
                  <Plus className="h-3 w-3" />
                  <span>New</span>
                </button>
              </div>
              <ul className="nebula-scroll mt-2.5 space-y-1.5 overflow-y-auto pr-1">
                {galaxies.map((g) => {
                  const active = activeGalaxyId === g.id;
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => onEnterGalaxy(g.id)}
                        className={`w-full rounded-xl p-2.5 text-left transition-colors ${
                          active
                            ? 'bg-slate-800/85 ring-1 ring-sky-400/45'
                            : 'bg-slate-900/50 hover:bg-slate-800/65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: g.palette.rim }}
                            />
                            <span className="font-display text-xs font-medium text-slate-100">
                              {g.name}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-slate-400">
                            {nodeCountsByGalaxy[g.id] ?? 0} nodes
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">
                          {g.description}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {(activeSection === 'nodes' || activeSection === 'universe') && (
            <>
              <div className="flex items-center justify-between border-b border-slate-400/10 pb-2">
                <div>
                  <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                    All Nodes
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    {matchingNodes.length} of {nodes.length} nodes
                  </p>
                </div>
              </div>
              <div className="relative mt-2.5">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter nodes..."
                  className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Filter by galaxy"
                  value={filterCategory}
                  onChange={(e) => onFilterCategoryChange(e.target.value)}
                  className="rounded-lg border border-slate-400/15 bg-slate-950/80 px-2 py-1 text-[10px] text-slate-200"
                >
                  <option value="ALL">All Galaxies</option>
                  {galaxies.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by type"
                  value={filterType}
                  onChange={(e) => onFilterTypeChange(e.target.value as NodeType | 'ALL')}
                  className="rounded-lg border border-slate-400/15 bg-slate-950/80 px-2 py-1 text-[10px] text-slate-200"
                >
                  <option value="ALL">All Types</option>
                  {NODE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <select
                aria-label="Filter by minimum importance"
                value={minImportance}
                onChange={(e) =>
                  onMinImportanceChange(Number(e.target.value) as ImportanceLevel | 0)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-400/15 bg-slate-950/80 px-2 py-1 text-[10px] text-slate-200"
              >
                <option value={0}>Any Importance</option>
                <option value={3}>Importance 3+</option>
                <option value={4}>Importance 4+</option>
                <option value={5}>Pillars (5)</option>
              </select>
              <ul className="nebula-scroll mt-2.5 space-y-1.5 overflow-y-auto pr-1">
                {matchingNodes.map((n) => {
                  const meta = NODE_TYPE_META[n.nodeType];
                  const isSel = selectedNode?.id === n.id;
                  const galName = galaxies.find((g) => g.id === n.category)?.name ?? n.category;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => onSelectNode(n)}
                        className={`w-full rounded-xl px-2.5 py-2 text-left transition-colors ${
                          isSel
                            ? 'bg-slate-800/85 ring-1 ring-sky-400/45'
                            : 'bg-slate-900/50 hover:bg-slate-800/65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-medium text-slate-100">
                            {n.title}
                          </span>
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] text-slate-400">
                          <span>
                            {galName} · {n.nodeType}
                          </span>
                          <span>Imp {n.importance}/5</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {activeSection === 'activity' && (
            <>
              <div className="border-b border-slate-400/10 pb-2">
                <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                  Recent Activity
                </h2>
                <p className="text-[10px] text-slate-400">Latest universe mutations &amp; visits</p>
              </div>
              <ul className="nebula-scroll mt-2.5 space-y-2 overflow-y-auto pr-1">
                {activityLog.length === 0 ? (
                  <li className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-3 text-center text-[11px] leading-relaxed text-slate-400">
                    No session actions logged yet. Create, edit, link, or explore a galaxy to record live history.
                  </li>
                ) : (
                  activityLog.map((entry) => {
                    const targetNode = entry.targetNodeId
                      ? nodes.find((n) => n.id === entry.targetNodeId)
                      : undefined;
                    return (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-2.5"
                      >
                        <button
                          type="button"
                          disabled={!targetNode && !entry.targetGalaxyId}
                          onClick={() => {
                            if (targetNode) onSelectNode(targetNode);
                            else if (entry.targetGalaxyId) onEnterGalaxy(entry.targetGalaxyId);
                          }}
                          className="w-full text-left disabled:cursor-default"
                        >
                          <p className="text-[11px] font-medium text-slate-100">
                            {entry.label}
                          </p>
                          <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-slate-400">
                            <span>{entry.detail}</span>
                            <span>{entry.timestamp}</span>
                          </div>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </>
          )}

          {activeSection === 'favourites' && (
            <>
              <div className="border-b border-slate-400/10 pb-2">
                <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                  Favourites ({favourites.length})
                </h2>
                <p className="text-[10px] text-slate-400">Pinned celestial anchors</p>
              </div>
              <ul className="nebula-scroll mt-2.5 space-y-1.5 overflow-y-auto pr-1">
                {favourites.length === 0 ? (
                  <li className="rounded-xl bg-slate-900/50 p-3 text-center text-[11px] text-slate-400">
                    Star any node in the Node Inspector to pin it here.
                  </li>
                ) : (
                  favourites.map((n) => {
                    const galName =
                      galaxies.find((g) => g.id === n.category)?.name ?? n.category;
                    return (
                      <li
                        key={n.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/55 px-2.5 py-2 hover:bg-slate-800/65"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectNode(n)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-[11px] font-medium text-slate-100">
                            {n.title}
                          </p>
                          <p className="font-mono text-[9px] text-slate-400">
                            {galName} · {n.nodeType}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(n.id)}
                          aria-label={`Unstar ${n.title}`}
                          className="shrink-0 p-1 text-amber-300 hover:text-amber-200"
                        >
                          <Star className="h-3.5 w-3.5 fill-amber-300" />
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </>
          )}

          {activeSection === 'timeline' && (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/10 pb-2">
                <div>
                  <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                    Knowledge Timeline
                  </h2>
                  <p className="text-[10px] text-slate-400">From actual DB records</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTimelineModal}
                  className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
                >
                  Full View
                </button>
              </div>
              <div className="nebula-scroll mt-2.5 space-y-3 overflow-y-auto pr-1">
                {timelineGroups.map((group) => (
                  <div key={group.key}>
                    <p className="mb-1 font-mono text-[10px] tracking-[0.14em] text-sky-300 uppercase">
                      {group.label}
                    </p>
                    <ul className="space-y-1 border-l border-slate-700/70 pl-2.5">
                      {group.events.slice(0, 10).map((ev) => (
                        <li key={ev.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (ev.nodeId) {
                                const target = nodes.find((n) => n.id === ev.nodeId);
                                if (target) onSelectNode(target);
                              } else if (ev.galaxyId) {
                                onEnterGalaxy(ev.galaxyId);
                              }
                            }}
                            className="w-full rounded-lg px-2 py-1 text-left hover:bg-slate-800/60"
                          >
                            <p className="truncate text-[11px] font-medium text-slate-200">
                              {ev.title}
                            </p>
                            <div className="flex items-center justify-between font-mono text-[9px] text-slate-500">
                              <span>{ev.badgeLabel}</span>
                              <span>{ev.date}</span>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeSection === 'ai' && (
            <div className="space-y-3 py-2">
              <div className="border-b border-slate-400/10 pb-2">
                <h2 className="font-display text-xs font-semibold tracking-[0.18em] uppercase">
                  AI Companion
                </h2>
                <p className="text-[10px] text-slate-400">
                  Server-backed grounded synthesis
                </p>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">
                Use the floating AI Companion panel to search your knowledge base, highlight 3D nodes, or authorize new creations.
              </p>
              <button
                type="button"
                onClick={onOpenAiCompanion}
                className="w-full rounded-xl border border-sky-400/40 bg-sky-500/20 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
              >
                Open Floating AI Companion
              </button>
              <button
                type="button"
                onClick={onOpenIntelligenceHub}
                className="w-full rounded-xl border border-amber-400/35 bg-amber-500/15 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/25"
              >
                Open Knowledge Intelligence Hub
              </button>
            </div>
          )}

          {activeSection === 'settings' && (
            <div className="nebula-scroll overflow-y-auto pr-1">
              <SettingsPopover
                embedded
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onResetCamera={onResetCamera}
                onResetSampleNodes={onResetSampleNodes}
                onClose={onToggleExpanded}
              />
            </div>
          )}
        </aside>
      )}
    </div>
  );
});
