import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  ActivityEntry,
  AiProposedAction,
  CommandSection,
  GalaxyCategoryId,
  GalaxyFormValues,
  ImportanceLevel,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  NodeAttachment,
  NodeFormValues,
  NodeType,
  RelationshipType,
  TelemetryState,
  UniverseSettings,
  UserProfile,
} from './types/universe';
import {
  type HudProjectionRefs,
  UniverseCanvas,
} from './components/universe/UniverseCanvas';
import { UniverseHud } from './components/hud/UniverseHud';

const NodeEditorModal = lazy(() =>
  import('./components/hud/NodeEditorModal').then((m) => ({
    default: m.NodeEditorModal,
  })),
);
const GlobalSearchModal = lazy(() =>
  import('./components/hud/GlobalSearchModal').then((m) => ({
    default: m.GlobalSearchModal,
  })),
);
const GalaxyCreatorModal = lazy(() =>
  import('./components/hud/GalaxyCreatorModal').then((m) => ({
    default: m.GalaxyCreatorModal,
  })),
);
const ConnectionModal = lazy(() =>
  import('./components/hud/ConnectionModal').then((m) => ({
    default: m.ConnectionModal,
  })),
);
const AuthModal = lazy(() =>
  import('./components/hud/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const IntelligenceHubModal = lazy(() =>
  import('./components/hud/IntelligenceHubModal').then((m) => ({
    default: m.IntelligenceHubModal,
  })),
);
const TimelineModal = lazy(() =>
  import('./components/hud/TimelineModal').then((m) => ({
    default: m.TimelineModal,
  })),
);

function ModalLoadingFallback({ label }: { label: string }) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="nebula-glass flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs text-slate-200">
        <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
        <span>{label}</span>
      </div>
    </div>
  );
}
import {
  findAvailableGalaxyPosition,
  GALAXY_PALETTE_PRESETS,
} from './utils/galaxyPositioning';
import {
  loadActivityLog,
  loadGalaxies,
  loadKnowledgeNodes,
  loadNeuralConnections,
  resetUniverseDataStorage,
  saveActivityLog,
  saveGalaxies,
  saveKnowledgeNodes,
  saveNeuralConnections,
} from './utils/nodeStorage';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  addLinkAttachmentDb,
  classifyFileAttachment,
  createConnectionDb,
  createGalaxyDb,
  createNodeDb,
  deleteAttachmentDb,
  deleteConnectionDb,
  deleteNodeDb,
  loadUserUniverse,
  recordActivityDb,
  resetUserUniverseDb,
  updateConnectionDb,
  updateNodeDb,
  uploadFileAttachmentDb,
  validateAttachmentFile,
  validateReferenceUrl,
} from './services/nebulaRepository';

function getInitialMotionPreference(): boolean {
  if (typeof window === 'undefined') return true;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36).slice(-4)}-${rand}`;
}

function formatNowTimestamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

function getTodayIso(): string {
  return formatNowTimestamp().slice(0, 10);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function App() {
  const [settings, setSettings] = useState<UniverseSettings>(() => ({
    motionEnabled: getInitialMotionPreference(),
    quality: 'balanced',
    nebulaIntensity: 1.0,
    showLabels: true,
    showOrbits: true,
    showConnections: true,
  }));

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'error' | 'info';
    message: string;
  } | null>(null);

  const [galaxies, setGalaxies] = useState<KnowledgeGalaxyDef[]>(() => loadGalaxies());
  const [nodes, setNodes] = useState<KnowledgeNode[]>(() => loadKnowledgeNodes());
  const [connections, setConnections] = useState<NeuralConnection[]>(() =>
    loadNeuralConnections(),
  );
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>(() => loadActivityLog());

  const [resetCounter, setResetCounter] = useState(0);
  const [activeGalaxyId, setActiveGalaxyId] = useState<GalaxyCategoryId | null>(null);
  const [hoveredGalaxyId, setHoveredGalaxyId] = useState<GalaxyCategoryId | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Command Centre sidebar & search/filter state
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [activeSection, setActiveSection] = useState<CommandSection>('nodes');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<NodeType | 'ALL'>('ALL');
  const [filterCategory, setFilterCategory] = useState<GalaxyCategoryId | 'ALL'>('ALL');
  const [minImportance, setMinImportance] = useState<ImportanceLevel | 0>(0);

  // Modals & AI Companion state
  const [nodeEditorState, setNodeEditorState] = useState<{
    open: boolean;
    editingNode: KnowledgeNode | null;
  }>({ open: false, editingNode: null });
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [galaxyCreatorOpen, setGalaxyCreatorOpen] = useState(false);
  const [connectionModalOpen, setConnectionModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [intelligenceOpen, setIntelligenceOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiExternalPrompt, setAiExternalPrompt] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [aiHighlightedNodeIds, setAiHighlightedNodeIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [aiHighlightedConnectionIds, setAiHighlightedConnectionIds] = useState<
    Set<string>
  >(() => new Set());

  const galaxyLabelsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const nodeTooltipRef = useRef<HTMLDivElement | null>(null);
  const nodeTitleElRef = useRef<HTMLDivElement | null>(null);
  const nodeMetaElRef = useRef<HTMLSpanElement | null>(null);
  const nodeDescElRef = useRef<HTMLParagraphElement | null>(null);
  const connectionTooltipRef = useRef<HTMLDivElement | null>(null);
  const connectionTypeElRef = useRef<HTMLSpanElement | null>(null);
  const connectionRouteElRef = useRef<HTMLDivElement | null>(null);
  const connectionDescElRef = useRef<HTMLParagraphElement | null>(null);

  const projectionRefs = useMemo<HudProjectionRefs>(
    () => ({
      galaxyLabels: galaxyLabelsRef,
      hoverCard: hoverCardRef,
      nodeTooltip: nodeTooltipRef,
      nodeTitleEl: nodeTitleElRef,
      nodeMetaEl: nodeMetaElRef,
      nodeDescEl: nodeDescElRef,
      connectionTooltip: connectionTooltipRef,
      connectionTypeEl: connectionTypeElRef,
      connectionRouteEl: connectionRouteElRef,
      connectionDescEl: connectionDescElRef,
    }),
    [],
  );

  const [telemetry, setTelemetry] = useState<TelemetryState>({
    ra: '00h 00m 00s',
    dec: '+24° 33\'',
    distanceKly: 113.9,
    sector: 'LOCAL SUPERCLUSTER',
    fps: 60,
    starCount: 40300,
    isDefaultView: true,
    activeGalaxyId: null,
    hoveredGalaxyId: null,
    selectedNodeId: null,
  });

  // Hydrate authenticated user session & subscribe to Supabase auth changes
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const syncFromSession = async (
      user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null,
    ) => {
      if (!active) return;

      if (!user) {
        setCurrentUser(null);
        setGalaxies(loadGalaxies());
        setNodes(loadKnowledgeNodes());
        setConnections(loadNeuralConnections());
        setActivityLog(loadActivityLog());
        setActiveGalaxyId(null);
        setSelectedNodeId(null);
        setFilterCategory('ALL');
        return;
      }

      const displayName =
        (typeof user.user_metadata?.display_name === 'string' &&
          user.user_metadata.display_name) ||
        user.email?.split('@')[0] ||
        'Observer';

      setCurrentUser({
        id: user.id,
        email: user.email || '',
        displayName,
      });

      setSyncBusy(true);
      try {
        const universe = await loadUserUniverse(user.id);
        if (!active) return;
        setGalaxies(universe.galaxies);
        setNodes(universe.nodes);
        setConnections(universe.connections);
        setActivityLog(universe.activity);
        setActiveGalaxyId(null);
        setSelectedNodeId(null);
        setFilterCategory('ALL');
        setStatusBanner({
          kind: 'info',
          message: `Connected to private cloud memory (${displayName}).`,
        });
      } catch (err) {
        if (!active) return;
        setStatusBanner({
          kind: 'error',
          message:
            err instanceof Error
              ? `Cloud sync error: ${err.message}`
              : 'Failed to load cloud universe.',
        });
      } finally {
        if (active) setSyncBusy(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncFromSession(data.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncFromSession(session?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Local fallback persistence only when operating in local sandbox mode
  useEffect(() => {
    if (!currentUser) saveGalaxies(galaxies);
  }, [galaxies, currentUser]);

  useEffect(() => {
    if (!currentUser) saveKnowledgeNodes(nodes);
  }, [nodes, currentUser]);

  useEffect(() => {
    if (!currentUser) saveNeuralConnections(connections);
  }, [connections, currentUser]);

  useEffect(() => {
    if (!currentUser) saveActivityLog(activityLog);
  }, [activityLog, currentUser]);

  const recordActivity = useCallback(
    (entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
      setActivityLog((prev) => [
        {
          id: generateId('act'),
          timestamp: formatNowTimestamp(),
          ...entry,
        },
        ...prev.slice(0, 39),
      ]);
      if (currentUser) {
        recordActivityDb(currentUser.id, entry).catch(() => {
          // Activity logging failure should never block primary action
        });
      }
    },
    [currentUser],
  );

  const nodeCountsByGalaxy = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const g of galaxies) counts[g.id] = 0;
    for (const n of nodes) {
      counts[n.category] = (counts[n.category] ?? 0) + 1;
    }
    return counts;
  }, [galaxies, nodes]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    filterType !== 'ALL' ||
    filterCategory !== 'ALL' ||
    minImportance > 0;

  const matchingNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      if (filterCategory !== 'ALL' && n.category !== filterCategory) return false;
      if (filterType !== 'ALL' && n.nodeType !== filterType) return false;
      if (minImportance > 0 && n.importance < minImportance) return false;
      if (q) {
        const galName =
          galaxies.find((g) => g.id === n.category)?.name.toLowerCase() ?? '';
        const hay =
          `${n.title} ${n.description} ${n.tags.join(' ')} ${n.nodeType} ${galName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [nodes, galaxies, searchQuery, filterCategory, filterType, minImportance]);

  const filteredNodeIds = useMemo(() => {
    if (!hasActiveFilter) return null;
    return new Set(matchingNodes.map((n) => n.id));
  }, [hasActiveFilter, matchingNodes]);

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [nodes, selectedNodeId],
  );

  const handleUpdateSettings = useCallback((patch: Partial<UniverseSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetCamera = useCallback(() => {
    setActiveGalaxyId(null);
    setHoveredGalaxyId(null);
    setSelectedNodeId(null);
    setFilterCategory('ALL');
    setResetCounter((c) => c + 1);
  }, []);

  const handleEnterGalaxy = useCallback(
    (galaxyId: GalaxyCategoryId) => {
      setActiveGalaxyId(galaxyId);
      setHoveredGalaxyId(null);
      setSelectedNodeId(null);
      setFilterCategory(galaxyId);

      const g = galaxies.find((item) => item.id === galaxyId);
      if (g) {
        recordActivity({
          action: 'galaxy-visited',
          label: `Entered ${g.name} Galaxy`,
          detail: `${g.designation} · ${g.morphology.replace('-', ' ')}`,
          targetGalaxyId: g.id,
        });
      }
    },
    [galaxies, recordActivity],
  );

  const handleExitGalaxy = useCallback(() => {
    setActiveGalaxyId(null);
    setHoveredGalaxyId(null);
    setSelectedNodeId(null);
    setFilterCategory('ALL');
  }, []);

  const handleSelectNode = useCallback(
    (node: KnowledgeNode | null) => {
      if (!node) {
        setSelectedNodeId(null);
        return;
      }
      if (activeGalaxyId !== node.category) {
        setActiveGalaxyId(node.category);
        setHoveredGalaxyId(null);
        setFilterCategory(node.category);
      }
      setSelectedNodeId(node.id);
    },
    [activeGalaxyId],
  );

  const handleSelectSection = useCallback(
    (section: CommandSection) => {
      if (section === 'universe') {
        handleExitGalaxy();
        setSidebarExpanded(false);
        return;
      }
      if (sidebarExpanded && activeSection === section) {
        setSidebarExpanded(false);
        return;
      }
      setActiveSection(section);
      setSidebarExpanded(true);
    },
    [sidebarExpanded, activeSection, handleExitGalaxy],
  );

  const handleToggleFavorite = useCallback(
    async (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const nextFav = !target.isFavorite;
      const today = getTodayIso();

      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId ? { ...n, isFavorite: nextFav, updatedAt: today } : n,
        ),
      );

      if (currentUser) {
        try {
          await updateNodeDb(currentUser.id, nodeId, { isFavorite: nextFav });
        } catch (err) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === nodeId ? { ...n, isFavorite: target.isFavorite } : n,
            ),
          );
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to update favourite.',
          });
        }
      }
    },
    [nodes, currentUser],
  );

  const handleSaveNode = useCallback(
    async (values: NodeFormValues, existingId?: string) => {
      const today = getTodayIso();
      const galName =
        galaxies.find((g) => g.id === values.category)?.name ?? values.category;

      if (!values.title.trim()) {
        setStatusBanner({ kind: 'error', message: 'Node title cannot be empty.' });
        return;
      }

      if (existingId) {
        if (currentUser) {
          try {
            await updateNodeDb(currentUser.id, existingId, values);
          } catch (err) {
            setStatusBanner({
              kind: 'error',
              message: err instanceof Error ? err.message : 'Failed to update node.',
            });
            return;
          }
        }

        setNodes((prev) =>
          prev.map((item) =>
            item.id === existingId
              ? { ...item, ...values, updatedAt: today }
              : item,
          ),
        );
        setActiveGalaxyId(values.category);
        setFilterCategory(values.category);
        setSelectedNodeId(existingId);
        recordActivity({
          action: 'node-updated',
          label: `Updated ${values.title}`,
          detail: `${galName} · ${values.nodeType}`,
          targetNodeId: existingId,
          targetGalaxyId: values.category,
        });
      } else {
        let createdNode: KnowledgeNode;
        if (currentUser) {
          try {
            createdNode = await createNodeDb(currentUser.id, values);
          } catch (err) {
            setStatusBanner({
              kind: 'error',
              message: err instanceof Error ? err.message : 'Failed to create node.',
            });
            return;
          }
        } else {
          createdNode = {
            id: generateId(values.category.slice(0, 3)),
            ...values,
            updatedAt: today,
            attachments: [],
          };
        }

        setNodes((prev) => [createdNode, ...prev]);
        setActiveGalaxyId(createdNode.category);
        setFilterCategory(createdNode.category);
        setSelectedNodeId(createdNode.id);
        recordActivity({
          action: 'node-created',
          label: `Created ${createdNode.title}`,
          detail: `${galName} · ${createdNode.nodeType}`,
          targetNodeId: createdNode.id,
          targetGalaxyId: createdNode.category,
        });
      }
      setNodeEditorState({ open: false, editingNode: null });
    },
    [galaxies, currentUser, recordActivity],
  );

  const handleDeleteNode = useCallback(
    async (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;

      if (currentUser) {
        try {
          await deleteNodeDb(currentUser.id, nodeId);
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to delete node.',
          });
          return;
        }
      }

      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setConnections((prev) =>
        prev.filter((c) => c.sourceId !== nodeId && c.targetId !== nodeId),
      );
      setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
      recordActivity({
        action: 'node-deleted',
        label: `Deleted ${target.title}`,
        detail: `${target.nodeType}`,
      });
    },
    [nodes, currentUser, recordActivity],
  );

  const handleCreateGalaxy = useCallback(
    async (values: GalaxyFormValues) => {
      const slugBase =
        values.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'custom';
      const slug = `${slugBase}-${Date.now().toString(36).slice(-3)}`;
      const preset =
        GALAXY_PALETTE_PRESETS.find((p) => p.id === values.palettePresetId) ??
        GALAXY_PALETTE_PRESETS[0];
      const designation = `NGX-${String(galaxies.length + 1).padStart(2, '0')}`;
      const position = findAvailableGalaxyPosition(galaxies);

      const baseDef: Omit<KnowledgeGalaxyDef, 'id'> = {
        designation,
        name: values.name,
        description: values.description,
        position,
        tilt: [0.28, -0.22, 0.16],
        radius: 6.5,
        morphology: values.morphology,
        coreStructure: values.coreStructure,
        baseParticleCount: 3400,
        rotationSpeed: 0.032,
        palette: preset.palette,
      };

      let newGalaxy: KnowledgeGalaxyDef;
      if (currentUser) {
        try {
          newGalaxy = await createGalaxyDb(currentUser.id, baseDef, slug);
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to create galaxy.',
          });
          return;
        }
      } else {
        newGalaxy = { id: slug, ...baseDef };
      }

      setGalaxies((prev) => [...prev, newGalaxy]);
      setGalaxyCreatorOpen(false);
      setActiveGalaxyId(newGalaxy.id);
      setFilterCategory(newGalaxy.id);
      setSelectedNodeId(null);

      recordActivity({
        action: 'galaxy-created',
        label: `Created ${values.name} Galaxy`,
        detail: `${designation} · ${values.morphology.replace('-', ' ')}`,
        targetGalaxyId: newGalaxy.id,
      });
    },
    [galaxies, currentUser, recordActivity],
  );

  const handleAddConnection = useCallback(
    async (
      sourceId: string,
      targetId: string,
      relationshipType: RelationshipType,
      description?: string,
    ) => {
      if (sourceId === targetId) {
        setStatusBanner({
          kind: 'error',
          message: 'Cannot link a node to itself.',
        });
        return;
      }

      const duplicate = connections.some(
        (c) =>
          c.sourceId === sourceId &&
          c.targetId === targetId &&
          c.relationshipType === relationshipType,
      );
      if (duplicate) {
        setStatusBanner({
          kind: 'info',
          message: 'That neural connection already exists.',
        });
        return;
      }

      const src = nodes.find((n) => n.id === sourceId);
      const dst = nodes.find((n) => n.id === targetId);
      if (!src || !dst) {
        setStatusBanner({
          kind: 'error',
          message: 'Both source and destination nodes must exist to create a link.',
        });
        return;
      }

      let newConn: NeuralConnection;
      if (currentUser) {
        try {
          newConn = await createConnectionDb(
            currentUser.id,
            sourceId,
            targetId,
            relationshipType,
            description,
          );
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to create connection.',
          });
          return;
        }
      } else {
        newConn = {
          id: generateId('conn'),
          sourceId,
          targetId,
          relationshipType,
          description,
        };
      }

      setConnections((prev) => [newConn, ...prev]);

      const today = getTodayIso();
      setNodes((prev) =>
        prev.map((n) =>
          n.id === sourceId || n.id === targetId ? { ...n, updatedAt: today } : n,
        ),
      );

      recordActivity({
        action: 'connection-created',
        label: `Linked ${src.title} → ${dst.title}`,
        detail: relationshipType,
        targetNodeId: src.id,
        targetGalaxyId: src.category,
      });
    },
    [connections, nodes, currentUser, recordActivity],
  );

  const handleUpdateConnection = useCallback(
    async (
      connectionId: string,
      relationshipType: RelationshipType,
      description?: string,
    ) => {
      if (currentUser) {
        try {
          await updateConnectionDb(
            currentUser.id,
            connectionId,
            relationshipType,
            description,
          );
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to update connection.',
          });
          return;
        }
      }

      setConnections((prev) =>
        prev.map((c) =>
          c.id === connectionId
            ? { ...c, relationshipType, description }
            : c,
        ),
      );
    },
    [currentUser],
  );

  const handleDeleteConnection = useCallback(
    async (connectionId: string) => {
      if (currentUser) {
        try {
          await deleteConnectionDb(currentUser.id, connectionId);
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to remove connection.',
          });
          return;
        }
      }

      setConnections((prev) => prev.filter((c) => c.id !== connectionId));
    },
    [currentUser],
  );

  const handleUploadAttachment = useCallback(
    async (nodeId: string, file: File) => {
      const validationErr = validateAttachmentFile(file);
      if (validationErr) throw new Error(validationErr);

      let attachment: NodeAttachment;
      if (currentUser) {
        attachment = await uploadFileAttachmentDb(currentUser.id, nodeId, file);
      } else {
        const dataUrl = await readFileAsDataUrl(file);
        attachment = {
          id: generateId('att'),
          nodeId,
          kind: classifyFileAttachment(file),
          name: file.name,
          url: dataUrl,
          mimeType: file.type || null,
          sizeBytes: file.size,
          createdAt: getTodayIso(),
        };
      }

      const today = getTodayIso();
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                updatedAt: today,
                attachments: [attachment, ...(n.attachments ?? [])],
              }
            : n,
        ),
      );

      const node = nodes.find((n) => n.id === nodeId);
      if (node) {
        recordActivity({
          action: 'node-updated',
          label: `Attached ${attachment.name} to ${node.title}`,
          detail: attachment.kind.toUpperCase(),
          targetNodeId: nodeId,
          targetGalaxyId: node.category,
        });
      }
    },
    [currentUser, nodes, recordActivity],
  );

  const handleAddLinkAttachment = useCallback(
    async (nodeId: string, name: string, rawUrl: string) => {
      const urlErr = validateReferenceUrl(rawUrl);
      if (urlErr) throw new Error(urlErr);

      let attachment: NodeAttachment;
      if (currentUser) {
        attachment = await addLinkAttachmentDb(currentUser.id, nodeId, name, rawUrl);
      } else {
        const cleanUrl = rawUrl.trim();
        attachment = {
          id: generateId('att'),
          nodeId,
          kind: 'link',
          name: name.trim() || new URL(cleanUrl).hostname,
          url: cleanUrl,
          createdAt: getTodayIso(),
        };
      }

      const today = getTodayIso();
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                updatedAt: today,
                attachments: [attachment, ...(n.attachments ?? [])],
              }
            : n,
        ),
      );

      const node = nodes.find((n) => n.id === nodeId);
      if (node) {
        recordActivity({
          action: 'node-updated',
          label: `Linked reference "${attachment.name}" on ${node.title}`,
          detail: 'REFERENCE LINK',
          targetNodeId: nodeId,
          targetGalaxyId: node.category,
        });
      }
    },
    [currentUser, nodes, recordActivity],
  );

  const handleDeleteAttachment = useCallback(
    async (nodeId: string, attachment: NodeAttachment) => {
      if (currentUser) {
        await deleteAttachmentDb(currentUser.id, attachment);
      }

      const today = getTodayIso();
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                updatedAt: today,
                attachments: (n.attachments ?? []).filter((a) => a.id !== attachment.id),
              }
            : n,
        ),
      );
    },
    [currentUser],
  );

  const handleResetSampleNodes = useCallback(async () => {
    if (currentUser) {
      setSyncBusy(true);
      try {
        const restored = await resetUserUniverseDb(currentUser.id);
        setGalaxies(restored.galaxies);
        setNodes(restored.nodes);
        setConnections(restored.connections);
        setActivityLog(restored.activity);
      } catch (err) {
        setStatusBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Failed to reset cloud universe.',
        });
      } finally {
        setSyncBusy(false);
      }
    } else {
      const restored = resetUniverseDataStorage();
      setGalaxies(restored.galaxies);
      setNodes(restored.nodes);
      setConnections(restored.connections);
      setActivityLog(restored.activity);
    }

    setSelectedNodeId(null);
    setActiveGalaxyId(null);
    setFilterCategory('ALL');
    setAiHighlightedNodeIds(new Set());
    setAiHighlightedConnectionIds(new Set());
  }, [currentUser]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setStatusBanner({ kind: 'info', message: 'Signed out cleanly.' });
  }, []);

  const handleHighlightAiResults = useCallback(
    (nodeIds: string[], connectionIds: string[]) => {
      setAiHighlightedNodeIds(new Set(nodeIds));
      setAiHighlightedConnectionIds(new Set(connectionIds));
    },
    [],
  );

  const handleClearAiHighlights = useCallback(() => {
    setAiHighlightedNodeIds(new Set());
    setAiHighlightedConnectionIds(new Set());
  }, []);

  const handleMergeDuplicateNodes = useCallback(
    async (primaryId: string, duplicateId: string) => {
      if (primaryId === duplicateId) return;
      const primary = nodes.find((n) => n.id === primaryId);
      const dup = nodes.find((n) => n.id === duplicateId);
      if (!primary || !dup) return;

      const mergedTags = Array.from(new Set([...primary.tags, ...dup.tags]));
      const mergedDescription =
        dup.description.trim() && dup.description.trim() !== primary.description.trim()
          ? `${primary.description.trim()}\n\n[Merged from "${dup.title}"]: ${dup.description.trim()}`.trim()
          : primary.description;

      const today = getTodayIso();
      const updatedValues: NodeFormValues = {
        title: primary.title,
        description: mergedDescription,
        category: primary.category,
        nodeType: primary.nodeType,
        tags: mergedTags,
        importance: Math.max(primary.importance, dup.importance) as ImportanceLevel,
        createdAt: primary.createdAt,
      };

      if (currentUser) {
        try {
          await updateNodeDb(currentUser.id, primary.id, updatedValues);
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to merge primary node.',
          });
          return;
        }
      }

      // Re-route connections touching duplicate onto primary (avoiding self-loops & duplicates)
      const existingPairKeys = new Set(
        connections
          .filter((c) => c.sourceId !== duplicateId && c.targetId !== duplicateId)
          .map((c) => `${c.sourceId}::${c.targetId}::${c.relationshipType}`),
      );

      const transferredConns: NeuralConnection[] = [];
      for (const c of connections) {
        if (c.sourceId !== duplicateId && c.targetId !== duplicateId) continue;
        const newSrc = c.sourceId === duplicateId ? primaryId : c.sourceId;
        const newDst = c.targetId === duplicateId ? primaryId : c.targetId;
        if (newSrc === newDst) continue;
        const key = `${newSrc}::${newDst}::${c.relationshipType}`;
        if (existingPairKeys.has(key)) continue;
        existingPairKeys.add(key);

        if (currentUser) {
          try {
            const created = await createConnectionDb(
              currentUser.id,
              newSrc,
              newDst,
              c.relationshipType,
              c.description,
            );
            transferredConns.push(created);
          } catch {
            // Skip conflicting duplicate
          }
        } else {
          transferredConns.push({
            id: generateId('conn'),
            sourceId: newSrc,
            targetId: newDst,
            relationshipType: c.relationshipType,
            description: c.description,
          });
        }
      }

      if (currentUser) {
        try {
          await deleteNodeDb(currentUser.id, duplicateId);
        } catch (err) {
          setStatusBanner({
            kind: 'error',
            message: err instanceof Error ? err.message : 'Failed to remove merged duplicate.',
          });
          return;
        }
      }

      setNodes((prev) =>
        prev
          .filter((n) => n.id !== duplicateId)
          .map((n) =>
            n.id === primaryId
              ? {
                  ...n,
                  ...updatedValues,
                  updatedAt: today,
                  attachments: [
                    ...(n.attachments ?? []),
                    ...(dup.attachments ?? []),
                  ],
                }
              : n,
          ),
      );
      setConnections((prev) => [
        ...transferredConns,
        ...prev.filter((c) => c.sourceId !== duplicateId && c.targetId !== duplicateId),
      ]);
      setSelectedNodeId(primaryId);
      setActiveGalaxyId(primary.category);
      setFilterCategory(primary.category);
      recordActivity({
        action: 'node-updated',
        label: `Merged "${dup.title}" into "${primary.title}"`,
        detail: `${mergedTags.length} tags · ${transferredConns.length} links preserved`,
        targetNodeId: primaryId,
        targetGalaxyId: primary.category,
      });
    },
    [nodes, connections, currentUser, recordActivity],
  );

  const handleAuthorizeAiAction = useCallback(
    async (action: AiProposedAction) => {
      const today = getTodayIso();

      try {
        if (action.kind === 'create-node') {
          const p = action.payload as unknown as NodeFormValues;
          await handleSaveNode(p);
        } else if (action.kind === 'update-node') {
          const p = action.payload as {
            nodeId: string;
            patch: Partial<NodeFormValues>;
          };
          const target = nodes.find((n) => n.id === p.nodeId);
          if (target) {
            await handleSaveNode(
              {
                title: p.patch.title ?? target.title,
                description: p.patch.description ?? target.description,
                category: p.patch.category ?? target.category,
                nodeType: p.patch.nodeType ?? target.nodeType,
                tags: p.patch.tags ?? target.tags,
                importance: p.patch.importance ?? target.importance,
                createdAt: target.createdAt,
              },
              target.id,
            );
            setAiHighlightedNodeIds(new Set([target.id]));
          }
        } else if (action.kind === 'delete-node') {
          const nodeId = String(action.payload.nodeId || '');
          if (nodeId) {
            await handleDeleteNode(nodeId);
            setAiHighlightedNodeIds((prev) => {
              const next = new Set(prev);
              next.delete(nodeId);
              return next;
            });
          }
        } else if (action.kind === 'create-connection') {
          const p = action.payload as {
            sourceId: string;
            targetId: string;
            relationshipType: RelationshipType;
            description?: string;
          };
          await handleAddConnection(
            p.sourceId,
            p.targetId,
            p.relationshipType,
            p.description,
          );
          setAiHighlightedNodeIds(new Set([p.sourceId, p.targetId]));
        } else if (action.kind === 'create-connection-with-nodes') {
          const p = action.payload as {
            existingSourceId: string | null;
            existingTargetId: string | null;
            createSource: NodeFormValues | null;
            createTarget: NodeFormValues | null;
            relationshipType: RelationshipType;
            description?: string;
          };

          let srcId = p.existingSourceId;
          let dstId = p.existingTargetId;
          const createdList: KnowledgeNode[] = [];

          if (!srcId && p.createSource) {
            const created = currentUser
              ? await createNodeDb(currentUser.id, p.createSource)
              : { ...p.createSource, id: generateId(p.createSource.category.slice(0, 3)), updatedAt: today, attachments: [] };
            srcId = created.id;
            createdList.push(created);
          }
          if (!dstId && p.createTarget) {
            const created = currentUser
              ? await createNodeDb(currentUser.id, p.createTarget)
              : { ...p.createTarget, id: generateId(p.createTarget.category.slice(0, 3)), updatedAt: today, attachments: [] };
            dstId = created.id;
            createdList.push(created);
          }

          if (createdList.length > 0) {
            setNodes((prev) => [...createdList, ...prev]);
          }

          if (srcId && dstId) {
            const conn = currentUser
              ? await createConnectionDb(
                  currentUser.id,
                  srcId,
                  dstId,
                  p.relationshipType,
                  p.description,
                )
              : {
                  id: generateId('conn'),
                  sourceId: srcId,
                  targetId: dstId,
                  relationshipType: p.relationshipType,
                  description: p.description,
                };
            setConnections((prev) => [conn, ...prev]);
            setAiHighlightedNodeIds(new Set([srcId, dstId]));
            setAiHighlightedConnectionIds(new Set([conn.id]));

            const targetGal =
              createdList[0]?.category ??
              nodes.find((n) => n.id === srcId)?.category ??
              activeGalaxyId;
            if (targetGal) {
              setActiveGalaxyId(targetGal);
              setFilterCategory(targetGal);
            }
            setSelectedNodeId(srcId);
            recordActivity({
              action: 'connection-created',
              label: `AI Authorized: Linked ${createdList.map((n) => n.title).join(' & ') || 'nodes'}`,
              detail: p.relationshipType,
              targetNodeId: srcId,
            });
          }
        } else if (action.kind === 'create-project-bundle') {
          const p = action.payload as {
            node: NodeFormValues;
            sourceNodeIds: string[];
            relationshipType: RelationshipType;
          };
          const projNode = currentUser
            ? await createNodeDb(currentUser.id, p.node)
            : {
                ...p.node,
                id: generateId(p.node.category.slice(0, 3)),
                updatedAt: today,
                attachments: [],
              };

          const newConns: NeuralConnection[] = [];
          for (const sid of p.sourceNodeIds || []) {
            if (sid === projNode.id) continue;
            const conn = currentUser
              ? await createConnectionDb(
                  currentUser.id,
                  projNode.id,
                  sid,
                  p.relationshipType || 'Developed from',
                  `Synthesized into ${projNode.title}.`,
                )
              : {
                  id: generateId('conn'),
                  sourceId: projNode.id,
                  targetId: sid,
                  relationshipType: p.relationshipType || 'Developed from',
                  description: `Synthesized into ${projNode.title}.`,
                };
            newConns.push(conn);
          }

          setNodes((prev) => [projNode, ...prev]);
          setConnections((prev) => [...newConns, ...prev]);
          setActiveGalaxyId(projNode.category);
          setFilterCategory(projNode.category);
          setSelectedNodeId(projNode.id);
          setAiHighlightedNodeIds(new Set([projNode.id, ...(p.sourceNodeIds || [])]));
          setAiHighlightedConnectionIds(new Set(newConns.map((c) => c.id)));
          recordActivity({
            action: 'node-created',
            label: `AI Authorized: Created Project ${projNode.title}`,
            detail: `${newConns.length} linked notes`,
            targetNodeId: projNode.id,
            targetGalaxyId: projNode.category,
          });
        }
      } catch (err) {
        setStatusBanner({
          kind: 'error',
          message:
            err instanceof Error
              ? `AI action failed: ${err.message}`
              : 'Failed to apply authorized AI action.',
        });
      }
    },
    [
      activeGalaxyId,
      currentUser,
      handleAddConnection,
      handleDeleteNode,
      handleSaveNode,
      nodes,
      recordActivity,
    ],
  );

  const handleToggleSidebar = useCallback(() => {
    setSidebarExpanded((prev) => !prev);
  }, []);
  const handleSearchChange = useCallback((q: string) => setSearchQuery(q), []);
  const handleOpenCreateNodeModal = useCallback(
    () => setNodeEditorState({ open: true, editingNode: null }),
    [],
  );
  const handleOpenEditModal = useCallback(
    (node: KnowledgeNode) => setNodeEditorState({ open: true, editingNode: node }),
    [],
  );
  const handleOpenCreateGalaxyModal = useCallback(() => setGalaxyCreatorOpen(true), []);
  const handleOpenConnectionModal = useCallback(() => setConnectionModalOpen(true), []);
  const handleOpenGlobalSearch = useCallback(() => setGlobalSearchOpen(true), []);
  const handleOpenAiAssistant = useCallback(() => setAiOpen((prev) => !prev), []);
  const handleOpenIntelligenceHub = useCallback(() => setIntelligenceOpen(true), []);
  const handleOpenTimelineModal = useCallback(() => setTimelineOpen(true), []);
  const handleOpenAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const handleDismissBanner = useCallback(() => setStatusBanner(null), []);

  const anyModalOpen =
    nodeEditorState.open ||
    globalSearchOpen ||
    galaxyCreatorOpen ||
    connectionModalOpen ||
    authModalOpen ||
    intelligenceOpen ||
    timelineOpen;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
        return;
      }

      if (anyModalOpen) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'r' || event.key === 'R') {
        handleResetCamera();
      } else if (event.key === 'Escape') {
        if (selectedNodeId) {
          setSelectedNodeId(null);
        } else if (sidebarExpanded) {
          setSidebarExpanded(false);
        } else if (activeGalaxyId) {
          handleExitGalaxy();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    anyModalOpen,
    activeGalaxyId,
    selectedNodeId,
    sidebarExpanded,
    handleResetCamera,
    handleExitGalaxy,
  ]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#02040a]">
      <UniverseCanvas
        settings={settings}
        galaxies={galaxies}
        nodes={nodes}
        connections={connections}
        filteredNodeIds={filteredNodeIds}
        aiHighlightedNodeIds={aiHighlightedNodeIds}
        aiHighlightedConnectionIds={aiHighlightedConnectionIds}
        resetCounter={resetCounter}
        activeGalaxyId={activeGalaxyId}
        hoveredGalaxyId={hoveredGalaxyId}
        selectedNodeId={selectedNodeId}
        projectionRefs={projectionRefs}
        onHoverGalaxy={setHoveredGalaxyId}
        onEnterGalaxy={handleEnterGalaxy}
        onSelectNode={handleSelectNode}
        onTelemetryUpdate={setTelemetry}
      />

      <UniverseHud
        settings={settings}
        telemetry={telemetry}
        galaxies={galaxies}
        nodes={nodes}
        connections={connections}
        activityLog={activityLog}
        nodeCountsByGalaxy={nodeCountsByGalaxy}
        matchingNodes={matchingNodes}
        activeGalaxyId={activeGalaxyId}
        hoveredGalaxyId={hoveredGalaxyId}
        selectedNode={selectedNode}
        sidebarExpanded={sidebarExpanded}
        activeSection={activeSection}
        aiOpen={aiOpen}
        hasAiHighlights={
          aiHighlightedNodeIds.size > 0 || aiHighlightedConnectionIds.size > 0
        }
        aiExternalPrompt={aiExternalPrompt}
        currentUser={currentUser}
        isCloudConfigured={isSupabaseConfigured}
        syncBusy={syncBusy}
        statusBanner={statusBanner}
        searchQuery={searchQuery}
        filterType={filterType}
        filterCategory={filterCategory}
        minImportance={minImportance}
        projectionRefs={projectionRefs}
        onUpdateSettings={handleUpdateSettings}
        onResetCamera={handleResetCamera}
        onResetSampleNodes={handleResetSampleNodes}
        onEnterGalaxy={handleEnterGalaxy}
        onExitGalaxy={handleExitGalaxy}
        onToggleSidebar={handleToggleSidebar}
        onSelectSection={handleSelectSection}
        onSearchChange={handleSearchChange}
        onFilterTypeChange={setFilterType}
        onFilterCategoryChange={setFilterCategory}
        onMinImportanceChange={setMinImportance}
        onSelectNode={handleSelectNode}
        onToggleFavorite={handleToggleFavorite}
        onUploadAttachment={handleUploadAttachment}
        onAddLinkAttachment={handleAddLinkAttachment}
        onDeleteAttachment={handleDeleteAttachment}
        onAddConnection={handleAddConnection}
        onUpdateConnection={handleUpdateConnection}
        onDeleteConnection={handleDeleteConnection}
        onOpenCreateNodeModal={handleOpenCreateNodeModal}
        onOpenCreateGalaxyModal={handleOpenCreateGalaxyModal}
        onOpenConnectionModal={handleOpenConnectionModal}
        onOpenGlobalSearch={handleOpenGlobalSearch}
        onOpenAiAssistant={handleOpenAiAssistant}
        onOpenIntelligenceHub={handleOpenIntelligenceHub}
        onOpenTimelineModal={handleOpenTimelineModal}
        onOpenAuthModal={handleOpenAuthModal}
        onSignOut={handleSignOut}
        onDismissBanner={handleDismissBanner}
        onHighlightAiResults={handleHighlightAiResults}
        onClearAiHighlights={handleClearAiHighlights}
        onAuthorizeAiAction={handleAuthorizeAiAction}
        onOpenEditModal={handleOpenEditModal}
        onDeleteNode={handleDeleteNode}
      />

      {globalSearchOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Opening Universal Search..." />}>
          <GlobalSearchModal
            galaxies={galaxies}
            nodes={nodes}
            connections={connections}
            onSelectNode={handleSelectNode}
            onSelectGalaxy={handleEnterGalaxy}
            onClose={() => setGlobalSearchOpen(false)}
          />
        </Suspense>
      )}

      {intelligenceOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Analyzing Knowledge Graph..." />}>
          <IntelligenceHubModal
            galaxies={galaxies}
            nodes={nodes}
            connections={connections}
            onApproveConnection={handleAddConnection}
            onApproveDuplicateMerge={handleMergeDuplicateNodes}
            onHighlightNodes={handleHighlightAiResults}
            onNavigateToNode={handleSelectNode}
            onOpenDiscoveryInAi={(promptText) => {
              setAiOpen(true);
              setAiExternalPrompt({ id: Date.now(), text: promptText });
            }}
            onClose={() => setIntelligenceOpen(false)}
          />
        </Suspense>
      )}

      {galaxyCreatorOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Opening Galaxy Architect..." />}>
          <GalaxyCreatorModal
            onCreateGalaxy={handleCreateGalaxy}
            onClose={() => setGalaxyCreatorOpen(false)}
          />
        </Suspense>
      )}

      {connectionModalOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Opening Pathway Linker..." />}>
          <ConnectionModal
            galaxies={galaxies}
            nodes={nodes}
            defaultSourceId={selectedNode?.id}
            onCreateConnection={handleAddConnection}
            onClose={() => setConnectionModalOpen(false)}
          />
        </Suspense>
      )}

      {timelineOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Reconstructing Chronology..." />}>
          <TimelineModal
            galaxies={galaxies}
            nodes={nodes}
            connections={connections}
            activityLog={activityLog}
            initialGalaxyId={activeGalaxyId}
            onNavigateToNode={handleSelectNode}
            onNavigateToGalaxy={handleEnterGalaxy}
            onHighlightPeriodNodes={(nodeIds) =>
              handleHighlightAiResults(nodeIds, [])
            }
            onClose={() => setTimelineOpen(false)}
          />
        </Suspense>
      )}

      {nodeEditorState.open && (
        <Suspense fallback={<ModalLoadingFallback label="Opening Node Editor..." />}>
          <NodeEditorModal
            galaxies={galaxies}
            initialNode={nodeEditorState.editingNode}
            defaultCategory={
              activeGalaxyId ?? galaxies[1]?.id ?? galaxies[0]?.id ?? 'technology'
            }
            onSave={handleSaveNode}
            onClose={() => setNodeEditorState({ open: false, editingNode: null })}
          />
        </Suspense>
      )}

      {authModalOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Opening Authentication..." />}>
          <AuthModal onClose={() => setAuthModalOpen(false)} />
        </Suspense>
      )}
    </main>
  );
}

export default App;
