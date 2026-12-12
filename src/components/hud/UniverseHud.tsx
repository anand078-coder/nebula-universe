import { lazy, memo, Suspense, useCallback, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Brain,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  GitBranch,
  Loader2,
  LogIn,
  LogOut,
  Orbit,
  Plus,
  RotateCcw,
  Search,
  Settings,
  User,
} from 'lucide-react';
import type {
  ActivityEntry,
  CommandSection,
  GalaxyCategoryId,
  ImportanceLevel,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  NodeAttachment,
  NodeType,
  RelationshipType,
  TelemetryState,
  UniverseSettings,
  UserProfile,
} from '../../types/universe';
import type { HudProjectionRefs } from '../universe/UniverseCanvas';
import { NebulaLogo } from './NebulaLogo';
import { SettingsPopover } from './SettingsPopover';
import { CommandSidebar } from './CommandSidebar';
import { AiCompanionFloating } from './AiCompanionFloating';

const NodeDetailPanel = lazy(() =>
  import('./NodeDetailPanel').then((m) => ({ default: m.NodeDetailPanel })),
);

interface UniverseHudProps {
  settings: UniverseSettings;
  telemetry: TelemetryState;
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activityLog: ActivityEntry[];
  nodeCountsByGalaxy: Record<string, number>;
  matchingNodes: KnowledgeNode[];
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  selectedNode: KnowledgeNode | null;
  sidebarExpanded: boolean;
  activeSection: CommandSection;
  aiOpen: boolean;
  hasAiHighlights: boolean;
  aiExternalPrompt: { id: number; text: string } | null;
  currentUser: UserProfile | null;
  isCloudConfigured: boolean;
  syncBusy: boolean;
  statusBanner: { kind: 'error' | 'info'; message: string } | null;
  searchQuery: string;
  filterType: NodeType | 'ALL';
  filterCategory: GalaxyCategoryId | 'ALL';
  minImportance: ImportanceLevel | 0;
  projectionRefs: HudProjectionRefs;
  onUpdateSettings: (patch: Partial<UniverseSettings>) => void;
  onResetCamera: () => void;
  onResetSampleNodes: () => void;
  onEnterGalaxy: (galaxyId: GalaxyCategoryId) => void;
  onExitGalaxy: () => void;
  onToggleSidebar: () => void;
  onSelectSection: (section: CommandSection) => void;
  onSearchChange: (q: string) => void;
  onFilterTypeChange: (t: NodeType | 'ALL') => void;
  onFilterCategoryChange: (c: GalaxyCategoryId | 'ALL') => void;
  onMinImportanceChange: (imp: ImportanceLevel | 0) => void;
  onSelectNode: (node: KnowledgeNode | null) => void;
  onToggleFavorite: (nodeId: string) => void;
  onUploadAttachment: (nodeId: string, file: File) => Promise<void>;
  onAddLinkAttachment: (nodeId: string, name: string, url: string) => Promise<void>;
  onDeleteAttachment: (nodeId: string, attachment: NodeAttachment) => Promise<void>;
  onAddConnection: (
    sourceId: string,
    targetId: string,
    relationshipType: RelationshipType,
    description?: string,
  ) => void;
  onUpdateConnection: (
    connectionId: string,
    relationshipType: RelationshipType,
    description?: string,
  ) => void;
  onDeleteConnection: (connectionId: string) => void;
  onOpenCreateNodeModal: () => void;
  onOpenCreateGalaxyModal: () => void;
  onOpenConnectionModal: () => void;
  onOpenGlobalSearch: () => void;
  onOpenAiAssistant: () => void;
  onOpenIntelligenceHub: () => void;
  onOpenTimelineModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onDismissBanner: () => void;
  onHighlightAiResults: (nodeIds: string[], connectionIds: string[]) => void;
  onClearAiHighlights: () => void;
  onAuthorizeAiAction: (action: import('../../types/universe').AiProposedAction) => void;
  onOpenEditModal: (node: KnowledgeNode) => void;
  onDeleteNode: (nodeId: string) => void;
}

export const UniverseHud = memo(function UniverseHud({
  settings,
  telemetry,
  galaxies,
  nodes,
  connections,
  activityLog,
  nodeCountsByGalaxy,
  matchingNodes,
  activeGalaxyId,
  hoveredGalaxyId,
  selectedNode,
  sidebarExpanded,
  activeSection,
  aiOpen,
  hasAiHighlights,
  aiExternalPrompt,
  currentUser,
  isCloudConfigured,
  syncBusy,
  statusBanner,
  searchQuery,
  filterType,
  filterCategory,
  minImportance,
  projectionRefs,
  onUpdateSettings,
  onResetCamera,
  onResetSampleNodes,
  onEnterGalaxy,
  onExitGalaxy,
  onToggleSidebar,
  onSelectSection,
  onSearchChange,
  onFilterTypeChange,
  onFilterCategoryChange,
  onMinImportanceChange,
  onSelectNode,
  onToggleFavorite,
  onUploadAttachment,
  onAddLinkAttachment,
  onDeleteAttachment,
  onAddConnection,
  onUpdateConnection,
  onDeleteConnection,
  onOpenCreateNodeModal,
  onOpenCreateGalaxyModal,
  onOpenConnectionModal,
  onOpenGlobalSearch,
  onOpenAiAssistant,
  onOpenIntelligenceHub,
  onOpenTimelineModal,
  onOpenAuthModal,
  onSignOut,
  onDismissBanner,
  onHighlightAiResults,
  onClearAiHighlights,
  onAuthorizeAiAction,
  onOpenEditModal,
  onDeleteNode,
}: UniverseHudProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const activeGalaxy = activeGalaxyId
    ? galaxies.find((g) => g.id === activeGalaxyId) ?? null
    : null;

  const hoveredGalaxy = hoveredGalaxyId
    ? galaxies.find((g) => g.id === hoveredGalaxyId) ?? null
    : null;

  const activeIndex = activeGalaxy
    ? galaxies.findIndex((g) => g.id === activeGalaxy.id)
    : -1;

  const handleStepGalaxy = (direction: -1 | 1) => {
    if (galaxies.length === 0) return;
    if (activeIndex < 0) {
      onEnterGalaxy(galaxies[0].id);
      return;
    }
    const nextIdx = (activeIndex + direction + galaxies.length) % galaxies.length;
    onEnterGalaxy(galaxies[nextIdx].id);
  };

  const stepList = activeGalaxyId
    ? matchingNodes.filter((n) => n.category === activeGalaxyId)
    : matchingNodes;
  const selectedStepIndex = selectedNode
    ? stepList.findIndex((n) => n.id === selectedNode.id)
    : -1;

  const handleStepNode = (direction: -1 | 1) => {
    if (stepList.length === 0) return;
    if (selectedStepIndex < 0) {
      onSelectNode(stepList[0]);
      return;
    }
    const nextIdx = (selectedStepIndex + direction + stepList.length) % stepList.length;
    onSelectNode(stepList[nextIdx]);
  };

  const handleClearSelection = useCallback(() => {
    onSelectNode(null);
  }, [onSelectNode]);

  return (
    <>
      {/* Screen-Projected 3D Labels & Hover Tooltips */}
      <div
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
        aria-hidden="true"
      >
        {galaxies.map((g) => (
          <div
            key={g.id}
            ref={(el) => {
              projectionRefs.galaxyLabels.current[g.id] = el;
            }}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 select-none whitespace-nowrap rounded-lg border border-slate-400/20 bg-slate-950/75 px-2.5 py-1 backdrop-blur-md transition-opacity duration-150"
          >
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: g.palette.rim }}
              />
              <span className="font-display text-[11px] font-medium tracking-wide text-slate-100">
                {g.name}
              </span>
              <span className="font-mono text-[9px] text-slate-400">
                {nodeCountsByGalaxy[g.id] ?? 0}
              </span>
            </div>
          </div>
        ))}

        {/* Hovered Galaxy Floating Inspection Card */}
        <div
          ref={projectionRefs.hoverCard}
          style={{ opacity: 0 }}
          className="nebula-glass absolute top-0 left-0 w-64 select-none rounded-2xl p-3.5 text-slate-100 shadow-2xl transition-opacity duration-150"
        >
          {hoveredGalaxy && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: hoveredGalaxy.palette.rim }}
                  />
                  <span className="font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                    {hoveredGalaxy.designation}
                  </span>
                </div>
                <span className="rounded-full border border-slate-400/20 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  {nodeCountsByGalaxy[hoveredGalaxy.id] ?? 0} nodes
                </span>
              </div>
              <div className="mt-1.5 font-display text-sm font-semibold tracking-wide text-slate-50">
                {hoveredGalaxy.name}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {hoveredGalaxy.description}
              </p>
              <div className="mt-2 border-t border-slate-400/10 pt-1.5 font-mono text-[9px] tracking-[0.14em] text-sky-300/90 uppercase">
                Click to enter galaxy
              </div>
            </>
          )}
        </div>

        {/* Hovered 3D Knowledge Node Tooltip */}
        <div
          ref={projectionRefs.nodeTooltip}
          style={{ opacity: 0 }}
          className="nebula-glass absolute top-0 left-0 w-64 select-none rounded-xl p-3 text-slate-100 shadow-xl transition-opacity duration-150"
        >
          <span
            ref={projectionRefs.nodeMetaEl}
            className="block font-mono text-[9px] tracking-[0.14em] text-sky-300 uppercase"
          />
          <div
            ref={projectionRefs.nodeTitleEl}
            className="mt-0.5 font-display text-xs font-semibold text-slate-50"
          />
          <p
            ref={projectionRefs.nodeDescEl}
            className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-300"
          />
        </div>

        {/* Hovered 3D Neural Pathway Tooltip */}
        <div
          ref={projectionRefs.connectionTooltip}
          style={{ opacity: 0 }}
          className="nebula-glass absolute top-0 left-0 w-72 select-none rounded-xl p-3 text-slate-100 shadow-xl transition-opacity duration-150"
        >
          <span
            ref={projectionRefs.connectionTypeEl}
            className="block font-mono text-[9px] tracking-[0.16em] uppercase"
          />
          <div
            ref={projectionRefs.connectionRouteEl}
            className="mt-0.5 font-display text-xs font-semibold leading-snug text-slate-50"
          />
          <p
            ref={projectionRefs.connectionDescEl}
            className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-300"
          />
        </div>
      </div>

      {/* Main Command Centre Interface */}
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-5">
        {/* Top Bar: Logo | Quick Actions Bar | Controls & Profile */}
        <header className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-3 select-none">
            <button
              type="button"
              onClick={activeGalaxy ? onExitGalaxy : onResetCamera}
              className="nebula-pill flex h-10 w-10 items-center justify-center rounded-xl text-slate-100 transition-colors hover:border-slate-300/30 focus-visible:outline-2 focus-visible:outline-sky-400"
              aria-label={activeGalaxy ? 'Return to main universe' : 'Reset universe view'}
            >
              <NebulaLogo className="h-6 w-6" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm font-semibold tracking-[0.26em] text-slate-100 sm:text-base">
                  NEBULA
                </h1>
                <span className="hidden rounded-full border border-slate-400/20 bg-slate-900/60 px-2 py-0.5 font-mono text-[9px] tracking-[0.14em] text-slate-400 uppercase sm:inline-block">
                  PH-10
                </span>
              </div>
              <p className="text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                {activeGalaxy
                  ? `${activeGalaxy.designation} · ${activeGalaxy.name}`
                  : 'Command Centre'}
              </p>
            </div>
          </div>

          {/* Quick Actions Toolbar (Desktop Center / Compact Icons on Small Screens) */}
          <div
            aria-label="Quick actions"
            className="pointer-events-auto nebula-pill hidden items-center gap-1 rounded-2xl p-1 lg:flex"
          >
            <button
              type="button"
              onClick={onOpenCreateNodeModal}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-sky-100 transition-colors hover:bg-sky-500/20"
            >
              <Plus className="h-3.5 w-3.5 text-sky-300" />
              <span>Node</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateGalaxyModal}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800/70"
            >
              <Orbit className="h-3.5 w-3.5 text-sky-300" />
              <span>Galaxy</span>
            </button>
            <button
              type="button"
              onClick={onOpenConnectionModal}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800/70"
            >
              <GitBranch className="h-3.5 w-3.5 text-sky-300" />
              <span>Connect</span>
            </button>
            <span className="mx-0.5 h-4 w-px bg-slate-700/70" aria-hidden="true" />
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200 transition-colors hover:bg-slate-800/70"
            >
              <Search className="h-3.5 w-3.5 text-sky-300" />
              <span>Search</span>
              <kbd className="rounded bg-slate-900/90 px-1 py-0.5 font-mono text-[9px] text-slate-400">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={onOpenAiAssistant}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                aiOpen
                  ? 'bg-sky-500/20 text-sky-100'
                  : 'text-slate-200 hover:bg-slate-800/70'
              }`}
            >
              <Bot className="h-3.5 w-3.5 text-sky-300" />
              <span>AI</span>
            </button>
            <button
              type="button"
              onClick={onOpenIntelligenceHub}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800/70"
            >
              <Brain className="h-3.5 w-3.5 text-amber-300" />
              <span>Insights</span>
            </button>
            <button
              type="button"
              onClick={onOpenTimelineModal}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800/70"
            >
              <CalendarRange className="h-3.5 w-3.5 text-sky-300" />
              <span>Timeline</span>
            </button>
          </div>

          {/* Top-Right Controls */}
          <div className="pointer-events-auto relative flex items-center gap-1.5 sm:gap-2">
            {activeGalaxy && (
              <button
                type="button"
                onClick={onExitGalaxy}
                aria-label="Return to universe"
                className="nebula-pill flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-300/40 hover:bg-slate-900/80 sm:px-3"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-sky-300" />
                <span className="hidden sm:inline">Universe</span>
              </button>
            )}

            {/* Mobile/Tablet quick-action icons */}
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              aria-label="Global search"
              className="nebula-pill flex h-9 w-9 items-center justify-center rounded-xl text-slate-200 hover:border-slate-300/30 lg:hidden"
            >
              <Search className="h-4 w-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={onOpenCreateNodeModal}
              aria-label="Create knowledge node"
              className="nebula-pill flex h-9 w-9 items-center justify-center rounded-xl border-sky-400/30 text-sky-100 hover:bg-sky-500/15 lg:hidden"
            >
              <Plus className="h-4 w-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={onOpenConnectionModal}
              aria-label="Connect nodes"
              className="nebula-pill hidden h-9 w-9 items-center justify-center rounded-xl text-slate-200 hover:border-slate-300/30 sm:flex lg:hidden"
            >
              <GitBranch className="h-4 w-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={onOpenIntelligenceHub}
              aria-label="Open Knowledge Intelligence Hub"
              className="nebula-pill hidden h-9 w-9 items-center justify-center rounded-xl text-slate-200 hover:border-slate-300/30 sm:flex lg:hidden"
            >
              <Brain className="h-4 w-4 text-amber-300" />
            </button>
            <button
              type="button"
              onClick={onOpenTimelineModal}
              aria-label="Open Chronological Timeline"
              className="nebula-pill hidden h-9 w-9 items-center justify-center rounded-xl text-slate-200 hover:border-slate-300/30 sm:flex lg:hidden"
            >
              <CalendarRange className="h-4 w-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={onOpenAiAssistant}
              aria-label="Open AI Companion"
              className={`nebula-pill flex h-9 w-9 items-center justify-center rounded-xl transition-colors lg:hidden ${
                aiOpen
                  ? 'border-sky-400/45 text-sky-200'
                  : 'text-slate-200 hover:border-slate-300/30'
              }`}
            >
              <Bot className="h-4 w-4 text-sky-300" />
            </button>

            {!activeGalaxy && !telemetry.isDefaultView && (
              <button
                type="button"
                onClick={onResetCamera}
                title="Reset camera (R)"
                aria-label="Reset camera view"
                className="nebula-pill hidden h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs text-slate-300 transition-colors hover:border-slate-300/30 hover:text-slate-100 sm:flex"
              >
                <RotateCcw className="h-3.5 w-3.5 text-sky-300" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSettingsOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Open universe settings"
              aria-expanded={settingsOpen}
              className={`nebula-pill flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                settingsOpen
                  ? 'border-sky-400/40 text-sky-200'
                  : 'text-slate-300 hover:border-slate-300/30 hover:text-slate-100'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setSettingsOpen(false);
              }}
              aria-label="Explorer profile"
              aria-expanded={profileOpen}
              className={`nebula-pill flex h-9 items-center gap-2 rounded-xl px-2.5 transition-colors ${
                profileOpen
                  ? 'border-sky-400/40 text-sky-200'
                  : 'text-slate-300 hover:border-slate-300/30 hover:text-slate-100'
              }`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800/90 text-slate-300 ring-1 ring-slate-400/20">
                <User className="h-3 w-3" />
              </span>
              <span className="hidden font-sans text-xs font-medium text-slate-300 sm:inline">
                {currentUser ? currentUser.displayName : 'Sign In'}
              </span>
              {currentUser ? (
                <Cloud className="hidden h-3 w-3 text-emerald-300 sm:block" />
              ) : (
                <CloudOff className="hidden h-3 w-3 text-slate-500 sm:block" />
              )}
            </button>

            {settingsOpen && (
              <div className="absolute top-12 right-0 z-40">
                <SettingsPopover
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                  onResetCamera={onResetCamera}
                  onResetSampleNodes={onResetSampleNodes}
                  onClose={() => setSettingsOpen(false)}
                />
              </div>
            )}

            {profileOpen && (
              <div
                className="nebula-glass hud-fade absolute top-12 right-0 z-40 w-68 rounded-2xl p-4 text-slate-200"
                role="dialog"
                aria-label="Observer session & profile"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800/80 ring-1 ring-slate-400/20">
                    <User className="h-4 w-4 text-sky-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-medium tracking-wider text-slate-100 uppercase">
                      {currentUser ? currentUser.displayName : 'Local Observer'}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {currentUser
                        ? currentUser.email
                        : isCloudConfigured
                          ? 'Signed out · Local preview'
                          : 'Local Sandbox · No Cloud Env'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 border-t border-slate-400/10 pt-2.5 text-[11px] leading-relaxed text-slate-400">
                  {galaxies.length} galaxies · {nodes.length} nodes ·{' '}
                  {connections.length} neural connections.
                </p>

                <div className="mt-3 border-t border-slate-400/10 pt-2.5">
                  {currentUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-400/20 bg-slate-900/75 py-1.5 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-200"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenAuthModal();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/20 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>
                        {isCloudConfigured ? 'Sign In / Register' : 'Cloud Sync Setup'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Status / Error Banner */}
        {(statusBanner || syncBusy) && (
          <div
            className="pointer-events-auto mx-auto mt-2 max-w-md"
            role={statusBanner?.kind === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            <div
              className={`nebula-glass flex items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-xs ${
                statusBanner?.kind === 'error'
                  ? 'border-rose-400/40 text-rose-100'
                  : 'border-sky-400/35 text-sky-100'
              }`}
            >
              <span className="flex items-center gap-2">
                {syncBusy && (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-300" />
                )}
                <span>
                  {syncBusy
                    ? 'Synchronizing private universe memory...'
                    : statusBanner?.message}
                </span>
              </span>
              {statusBanner && (
                <button
                  type="button"
                  onClick={onDismissBanner}
                  className="text-[10px] text-slate-400 hover:text-slate-100"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* Middle Row: Left Collapsible Command Sidebar & Right Contextual Node Inspector */}
        <div className="my-auto flex items-center justify-between gap-3">
          <div className={selectedNode ? 'hidden md:block' : 'block'}>
            <CommandSidebar
              expanded={sidebarExpanded}
              activeSection={activeSection}
              galaxies={galaxies}
              nodes={nodes}
              connections={connections}
              activityLog={activityLog}
              nodeCountsByGalaxy={nodeCountsByGalaxy}
              activeGalaxyId={activeGalaxyId}
              selectedNode={selectedNode}
              settings={settings}
              searchQuery={searchQuery}
              filterType={filterType}
              filterCategory={filterCategory}
              minImportance={minImportance}
              matchingNodes={matchingNodes}
              onToggleExpanded={onToggleSidebar}
              onSelectSection={onSelectSection}
              onEnterUniverse={onExitGalaxy}
              onEnterGalaxy={onEnterGalaxy}
              onSelectNode={onSelectNode}
              onToggleFavorite={onToggleFavorite}
              onSearchChange={onSearchChange}
              onFilterTypeChange={onFilterTypeChange}
              onFilterCategoryChange={onFilterCategoryChange}
              onMinImportanceChange={onMinImportanceChange}
              onOpenCreateGalaxy={onOpenCreateGalaxyModal}
              onOpenAiCompanion={onOpenAiAssistant}
              onOpenIntelligenceHub={onOpenIntelligenceHub}
              onOpenTimelineModal={onOpenTimelineModal}
              onUpdateSettings={onUpdateSettings}
              onResetCamera={onResetCamera}
              onResetSampleNodes={onResetSampleNodes}
            />
          </div>

          <div className="ml-auto">
            {selectedNode && (
              <Suspense
                fallback={
                  <aside className="nebula-glass pointer-events-auto flex w-80 items-center justify-center rounded-2xl p-6 text-xs text-slate-300">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-300" />
                    Loading node inspector...
                  </aside>
                }
              >
                <NodeDetailPanel
                  galaxies={galaxies}
                  node={selectedNode}
                  allNodes={nodes}
                  connections={connections}
                  canStepPrev={stepList.length > 1}
                  canStepNext={stepList.length > 1}
                  onStepNode={handleStepNode}
                  onNavigateToNode={onSelectNode}
                  onToggleFavorite={onToggleFavorite}
                  onUploadAttachment={onUploadAttachment}
                  onAddLinkAttachment={onAddLinkAttachment}
                  onDeleteAttachment={onDeleteAttachment}
                  onAddConnection={onAddConnection}
                  onUpdateConnection={onUpdateConnection}
                  onDeleteConnection={onDeleteConnection}
                  onEdit={onOpenEditModal}
                  onDelete={onDeleteNode}
                  onClose={handleClearSelection}
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <footer className="grid grid-cols-1 items-end gap-2.5 lg:grid-cols-[1fr_auto_1fr]">
          <div className="pointer-events-auto order-2 justify-self-start lg:order-1">
            <div className="nebula-pill inline-flex flex-col gap-1 rounded-xl px-3.5 py-2.5 font-mono text-[10px] text-slate-400">
              <div className="flex items-center gap-2 text-slate-300">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: activeGalaxy ? activeGalaxy.palette.rim : '#38bdf8',
                  }}
                />
                <span className="tracking-[0.16em] uppercase">{telemetry.sector}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
                <span>
                  RA <strong className="font-normal text-slate-200">{telemetry.ra}</strong>
                </span>
                <span>
                  DEC <strong className="font-normal text-slate-200">{telemetry.dec}</strong>
                </span>
                <span>
                  DIST{' '}
                  <strong className="font-normal text-slate-200">
                    {telemetry.distanceKly} kly
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-3 text-[9px] text-slate-500">
                <span>{telemetry.starCount.toLocaleString()} PARTICLES</span>
                <span>{nodes.length} NODES</span>
                <span>{connections.length} LINKS</span>
                <span>{telemetry.fps} FPS</span>
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col items-center gap-2 lg:order-2">
            <nav
              aria-label="Galaxy navigation"
              className="pointer-events-auto nebula-pill nebula-scroll hidden max-w-[92vw] items-center gap-1 overflow-x-auto rounded-full px-1.5 py-1 sm:flex"
            >
              <button
                type="button"
                onClick={onExitGalaxy}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  !activeGalaxy
                    ? 'bg-slate-700/65 text-slate-100 ring-1 ring-slate-300/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Universe
              </button>
              {galaxies.map((g) => {
                const isCurrent = activeGalaxy?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onEnterGalaxy(g.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isCurrent
                        ? 'bg-slate-700/70 text-slate-100 ring-1 ring-slate-300/25'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: g.palette.rim }}
                    />
                    <span>{g.name}</span>
                    <span className="font-mono text-[9px] text-slate-400">
                      {nodeCountsByGalaxy[g.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </nav>

            <nav
              aria-label="Mobile galaxy navigation"
              className="pointer-events-auto nebula-pill flex items-center gap-1.5 rounded-full px-2 py-1 sm:hidden"
            >
              <button
                type="button"
                onClick={() => handleStepGalaxy(-1)}
                aria-label="Previous galaxy"
                className="rounded-full p-1 text-slate-300 hover:text-slate-100"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  activeGalaxy ? onExitGalaxy() : galaxies[0] && onEnterGalaxy(galaxies[0].id)
                }
                className="flex items-center gap-1.5 px-1.5 text-[11px] font-medium text-slate-100"
              >
                {activeGalaxy ? (
                  <>
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: activeGalaxy.palette.rim }}
                    />
                    <span>{activeGalaxy.name}</span>
                    <span className="font-mono text-[9px] text-slate-400">
                      ({nodeCountsByGalaxy[activeGalaxy.id] ?? 0})
                    </span>
                  </>
                ) : (
                  <span>Explore {galaxies.length} Galaxies</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleStepGalaxy(1)}
                aria-label="Next galaxy"
                className="rounded-full p-1 text-slate-300 hover:text-slate-100"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </nav>

            <div className="nebula-pill rounded-full px-4 py-1 text-center text-[11px] tracking-wide text-slate-400 select-none">
              <span className="hidden sm:inline">
                {activeGalaxy ? (
                  <>
                    Drag to orbit <span className="mx-1.5 text-slate-600">·</span>{' '}
                    Click node or pathway <span className="mx-1.5 text-slate-600">·</span>{' '}
                    <kbd className="font-mono text-[10px] text-slate-300">Esc</kbd> return
                  </>
                ) : (
                  <>
                    Drag to orbit <span className="mx-1.5 text-slate-600">·</span> Scroll to zoom{' '}
                    <span className="mx-1.5 text-slate-600">·</span> Click galaxy or pathway{' '}
                    <span className="mx-1.5 text-slate-600">·</span>{' '}
                    <kbd className="font-mono text-[10px] text-slate-300">R</kbd> reset
                  </>
                )}
              </span>
              <span className="sm:hidden">
                {activeGalaxy
                  ? 'Drag to orbit · Tap node · Tap Universe to exit'
                  : 'Drag to orbit · Pinch to zoom · Tap galaxy'}
              </span>
            </div>
          </div>

          <div className="hidden lg:order-3 lg:block" />
        </footer>
      </div>

      <AiCompanionFloating
        isOpen={aiOpen}
        galaxies={galaxies}
        nodes={nodes}
        connections={connections}
        activeGalaxyId={activeGalaxyId}
        selectedNode={selectedNode}
        hasActiveHighlights={hasAiHighlights}
        externalPrompt={aiExternalPrompt}
        onToggleOpen={onOpenAiAssistant}
        onOpenIntelligenceHub={onOpenIntelligenceHub}
        onHighlightResults={onHighlightAiResults}
        onClearHighlights={onClearAiHighlights}
        onNavigateToNode={onSelectNode}
        onAuthorizeAction={onAuthorizeAiAction}
      />
    </>
  );
});
