import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  Compass,
  Flag,
  GitBranch,
  History,
  Orbit,
  Pencil,
  PlusCircle,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ActivityEntry,
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  TimelineEvent,
  TimelineFilterKind,
  TimelineGranularity,
} from '../../types/universe';
import {
  buildTimelineEvents,
  filterTimelineEvents,
  groupTimelineEvents,
} from '../../utils/timelineBuilder';

interface TimelineModalProps {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activityLog: ActivityEntry[];
  initialGalaxyId: GalaxyCategoryId | null;
  onNavigateToNode: (node: KnowledgeNode) => void;
  onNavigateToGalaxy: (galaxyId: GalaxyCategoryId) => void;
  onHighlightPeriodNodes: (nodeIds: string[]) => void;
  onClose: () => void;
}

const GRANULARITY_OPTIONS: { id: TimelineGranularity; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

const FILTER_OPTIONS: { id: TimelineFilterKind; label: string }[] = [
  { id: 'all', label: 'All Events' },
  { id: 'created', label: 'Node Creations' },
  { id: 'modified', label: 'Recently Modified' },
  { id: 'projects', label: 'Project Milestones' },
  { id: 'activity', label: 'Activity Log' },
];

export function TimelineModal({
  galaxies,
  nodes,
  connections,
  activityLog,
  initialGalaxyId,
  onNavigateToNode,
  onNavigateToGalaxy,
  onHighlightPeriodNodes,
  onClose,
}: TimelineModalProps) {
  const [granularity, setGranularity] = useState<TimelineGranularity>('monthly');
  const [filterKind, setFilterKind] = useState<TimelineFilterKind>('all');
  const [galaxyFilter, setGalaxyFilter] = useState<GalaxyCategoryId | 'ALL'>(
    initialGalaxyId ?? 'ALL',
  );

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

  const allEvents = useMemo(
    () =>
      buildTimelineEvents({
        nodes,
        connections,
        galaxies,
        activityLog,
      }),
    [nodes, connections, galaxies, activityLog],
  );

  const filteredEvents = useMemo(
    () => filterTimelineEvents(allEvents, filterKind, galaxyFilter),
    [allEvents, filterKind, galaxyFilter],
  );

  const buckets = useMemo(
    () => groupTimelineEvents(filteredEvents, granularity),
    [filteredEvents, granularity],
  );

  const handleSelectEvent = (ev: TimelineEvent) => {
    if (ev.nodeId) {
      const targetNode = nodes.find((n) => n.id === ev.nodeId);
      if (targetNode) {
        onNavigateToNode(targetNode);
        onClose();
        return;
      }
    }
    if (ev.galaxyId) {
      onNavigateToGalaxy(ev.galaxyId);
      onClose();
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Chronological Knowledge Timeline"
      onClick={onClose}
    >
      <div
        className="nebula-glass flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl p-5 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-400/12 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold tracking-[0.18em] text-slate-50 uppercase">
                Knowledge Timeline
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Chronological evolution built from {filteredEvents.length} actual database event(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close timeline"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls: Granularity, Galaxy Scope & Activity Filter */}
        <div className="mt-3 space-y-2.5 border-b border-slate-400/10 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Daily / Monthly / Yearly */}
            <div
              role="group"
              aria-label="Timeline granularity"
              className="inline-flex rounded-xl bg-slate-950/75 p-1 ring-1 ring-slate-400/15"
            >
              {GRANULARITY_OPTIONS.map((opt) => {
                const active = granularity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGranularity(opt.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Galaxy-Specific Timeline Selector */}
            <div className="flex items-center gap-2">
              <Orbit className="h-3.5 w-3.5 text-sky-300" />
              <select
                aria-label="Filter timeline by galaxy"
                value={galaxyFilter}
                onChange={(e) => setGalaxyFilter(e.target.value)}
                className="rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400/45"
              >
                <option value="ALL">All Galaxies</option>
                {galaxies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} Galaxy
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Activity Filter Pills */}
          <div className="nebula-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = filterKind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterKind(opt.id)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-slate-700/75 text-slate-100 ring-1 ring-slate-300/25'
                      : 'border border-slate-400/15 bg-slate-900/50 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological Event Stream */}
        <div className="nebula-scroll mt-3 flex-1 space-y-5 overflow-y-auto pr-1">
          {buckets.length === 0 ? (
            <div className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
              No historical records match this filter combination yet.
            </div>
          ) : (
            buckets.map((bucket) => (
              <section key={bucket.key} aria-label={bucket.label}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                    <h3 className="font-display text-xs font-semibold tracking-[0.14em] text-sky-200 uppercase">
                      {bucket.label}
                    </h3>
                    <span className="font-mono text-[10px] text-slate-400">
                      ({bucket.events.length} event{bucket.events.length === 1 ? '' : 's'})
                    </span>
                  </div>

                  {bucket.nodeIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onHighlightPeriodNodes(bucket.nodeIds);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200 hover:bg-amber-500/20"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Highlight in 3D</span>
                    </button>
                  )}
                </div>

                <ul className="space-y-2 border-l border-slate-700/75 pl-4">
                  {bucket.events.map((ev) => {
                    const navigable = Boolean(ev.nodeId || ev.galaxyId);
                    const Icon = ev.isProjectMilestone
                      ? Flag
                      : ev.eventKind === 'created'
                        ? PlusCircle
                        : ev.eventKind === 'modified'
                          ? Pencil
                          : ev.badgeLabel === 'Connected'
                            ? GitBranch
                            : History;

                    return (
                      <li key={ev.id}>
                        <button
                          type="button"
                          disabled={!navigable}
                          onClick={() => handleSelectEvent(ev)}
                          className={`group relative w-full rounded-xl border p-3 text-left transition-colors ${
                            ev.isProjectMilestone
                              ? 'border-cyan-400/25 bg-cyan-950/20 hover:border-cyan-300/45 hover:bg-cyan-950/35'
                              : 'border-slate-400/14 bg-slate-900/55 hover:border-sky-400/35 hover:bg-slate-800/70'
                          } disabled:cursor-default`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                                  ev.isProjectMilestone
                                    ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                                    : ev.eventKind === 'created'
                                      ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                                      : ev.eventKind === 'modified'
                                        ? 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                                        : 'border-slate-400/25 bg-slate-800/80 text-slate-200'
                                }`}
                              >
                                <Icon className="h-2.5 w-2.5" />
                                {ev.badgeLabel}
                              </span>

                              {ev.galaxyName && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-slate-400/15 bg-slate-950/65 px-2 py-0.5 font-mono text-[9px] text-slate-300">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: ev.galaxyColor }}
                                  />
                                  {ev.galaxyName}
                                </span>
                              )}
                            </div>

                            <span className="font-mono text-[10px] text-slate-400">
                              {ev.sortKey.endsWith('00:00') || ev.sortKey.endsWith('12:00')
                                ? ev.date
                                : ev.sortKey}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-slate-100 group-hover:text-sky-100">
                              {ev.title}
                            </p>
                            {navigable && (
                              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] text-sky-300 opacity-80 group-hover:opacity-100">
                                <Compass className="h-3 w-3" />
                                <span>Navigate</span>
                              </span>
                            )}
                          </div>

                          {ev.subtitle && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {ev.subtitle}
                            </p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
