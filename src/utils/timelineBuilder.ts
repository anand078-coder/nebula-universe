import type {
  ActivityEntry,
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  TimelineEvent,
  TimelineFilterKind,
  TimelineGranularity,
} from '../types/universe';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatTimelineBucketLabel(
  key: string,
  granularity: TimelineGranularity,
): string {
  if (granularity === 'yearly') return key;
  if (granularity === 'monthly') {
    const [y, m] = key.split('-');
    const monthIndex = Number(m) - 1;
    if (y && monthIndex >= 0 && monthIndex < 12) {
      return `${MONTH_NAMES[monthIndex]} ${y}`;
    }
    return key;
  }
  return key; // YYYY-MM-DD
}

export function buildTimelineEvents({
  nodes,
  connections,
  galaxies,
  activityLog,
}: {
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  galaxies: KnowledgeGalaxyDef[];
  activityLog: ActivityEntry[];
}): TimelineEvent[] {
  const galaxyMap = new Map<string, KnowledgeGalaxyDef>();
  for (const g of galaxies) galaxyMap.set(g.id, g);

  const nodeMap = new Map<string, KnowledgeNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  const events: TimelineEvent[] = [];

  // 1. Node creation & modification records directly from actual node records
  for (const node of nodes) {
    const gal = galaxyMap.get(node.category);
    const isProject = node.nodeType === 'Project';

    const linkedIds = connections
      .filter((c) => c.sourceId === node.id || c.targetId === node.id)
      .map((c) => (c.sourceId === node.id ? c.targetId : c.sourceId));

    events.push({
      id: `tl-create-${node.id}`,
      eventKind: 'created',
      isProjectMilestone: isProject,
      date: node.createdAt,
      sortKey: `${node.createdAt} 00:00`,
      title: node.title,
      subtitle: `${isProject ? 'Project milestone initiated' : `${node.nodeType} created`} in ${gal?.name ?? node.category}`,
      badgeLabel: isProject ? 'Project Milestone' : 'Created',
      galaxyId: node.category,
      galaxyName: gal?.name ?? node.category,
      galaxyColor: gal?.palette.rim ?? '#60a5fa',
      nodeId: node.id,
      associatedNodeIds: [node.id, ...linkedIds.slice(0, 3)],
    });

    if (node.updatedAt && node.updatedAt > node.createdAt) {
      events.push({
        id: `tl-mod-${node.id}`,
        eventKind: 'modified',
        isProjectMilestone: isProject,
        date: node.updatedAt,
        sortKey: `${node.updatedAt} 12:00`,
        title: node.title,
        subtitle: `Modified ${node.nodeType.toLowerCase()} in ${gal?.name ?? node.category} · ${node.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}`.trim(),
        badgeLabel: isProject ? 'Project Update' : 'Modified',
        galaxyId: node.category,
        galaxyName: gal?.name ?? node.category,
        galaxyColor: gal?.palette.rim ?? '#60a5fa',
        nodeId: node.id,
        associatedNodeIds: [node.id],
      });
    }
  }

  // 2. Real persisted user activity records
  for (const act of activityLog) {
    const datePart = act.timestamp.slice(0, 10);
    const targetNode = act.targetNodeId ? nodeMap.get(act.targetNodeId) : undefined;
    const galId = act.targetGalaxyId ?? targetNode?.category;
    const gal = galId ? galaxyMap.get(galId) : undefined;

    const badgeLabel =
      act.action === 'connection-created'
        ? 'Connected'
        : act.action === 'galaxy-created'
          ? 'New Galaxy'
          : act.action === 'galaxy-visited'
            ? 'Explored'
            : act.action === 'node-deleted'
              ? 'Deleted'
              : act.action === 'node-created'
                ? 'Logged Creation'
                : 'Logged Edit';

    events.push({
      id: `tl-act-${act.id}`,
      eventKind: 'activity',
      isProjectMilestone: targetNode?.nodeType === 'Project',
      date: datePart,
      sortKey: act.timestamp,
      title: act.label,
      subtitle: act.detail,
      badgeLabel,
      galaxyId: galId,
      galaxyName: gal?.name,
      galaxyColor: gal?.palette.rim ?? '#94a3b8',
      nodeId: targetNode?.id,
      associatedNodeIds: targetNode ? [targetNode.id] : [],
    });
  }

  return events.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
}

export function filterTimelineEvents(
  events: TimelineEvent[],
  filterKind: TimelineFilterKind,
  galaxyFilter: GalaxyCategoryId | 'ALL',
): TimelineEvent[] {
  return events.filter((ev) => {
    if (galaxyFilter !== 'ALL' && ev.galaxyId !== galaxyFilter) return false;
    if (filterKind === 'created' && ev.eventKind !== 'created') return false;
    if (filterKind === 'modified' && ev.eventKind !== 'modified') return false;
    if (filterKind === 'projects' && !ev.isProjectMilestone) return false;
    if (filterKind === 'activity' && ev.eventKind !== 'activity') return false;
    return true;
  });
}

export interface TimelineBucket {
  key: string;
  label: string;
  events: TimelineEvent[];
  nodeIds: string[];
}

export function groupTimelineEvents(
  events: TimelineEvent[],
  granularity: TimelineGranularity,
): TimelineBucket[] {
  const buckets = new Map<string, TimelineEvent[]>();

  for (const ev of events) {
    const key =
      granularity === 'yearly'
        ? ev.date.slice(0, 4)
        : granularity === 'monthly'
          ? ev.date.slice(0, 7)
          : ev.date;

    const list = buckets.get(key) ?? [];
    list.push(ev);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, bucketEvents]) => ({
      key,
      label: formatTimelineBucketLabel(key, granularity),
      events: bucketEvents,
      nodeIds: Array.from(
        new Set(bucketEvents.flatMap((e) => e.associatedNodeIds)),
      ),
    }));
}
