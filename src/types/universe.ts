export type QualityPreset = 'low' | 'balanced' | 'high';

export type GalaxyMorphology =
  | 'grand-spiral'
  | 'barred-spiral'
  | 'starburst'
  | 'lenticular'
  | 'elliptical-ring'
  | 'dwarf-spiral';

export type CoreStructure =
  | 'binary-astrolabe'
  | 'crystalline-gyro'
  | 'twin-protostar'
  | 'accretion-beacon'
  | 'concentric-halo'
  | 'warm-hearth';

export type GalaxyCategoryId = string;

export type NodeType =
  | 'Knowledge'
  | 'Idea'
  | 'Project'
  | 'Person'
  | 'Experience'
  | 'Resource'
  | 'Research';

export type ImportanceLevel = 1 | 2 | 3 | 4 | 5;

export type RelationshipType =
  | 'Related to'
  | 'Depends on'
  | 'Inspired by'
  | 'Part of'
  | 'Developed from'
  | 'Contradicts'
  | 'References';

export type CommandSection =
  | 'universe'
  | 'galaxies'
  | 'nodes'
  | 'activity'
  | 'favourites'
  | 'timeline'
  | 'ai'
  | 'settings';

export interface NeuralConnection {
  id: string;
  sourceId: string;
  targetId: string;
  relationshipType: RelationshipType;
  description?: string;
}

export type AttachmentKind = 'image' | 'pdf' | 'document' | 'link';

export interface NodeAttachment {
  id: string;
  nodeId: string;
  kind: AttachmentKind;
  name: string;
  url: string;
  storagePath?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
}

export interface KnowledgeNode {
  id: string;
  title: string;
  description: string;
  category: GalaxyCategoryId;
  nodeType: NodeType;
  tags: string[];
  importance: ImportanceLevel;
  createdAt: string; // YYYY-MM-DD
  updatedAt: string; // YYYY-MM-DD
  isFavorite?: boolean;
  attachments?: NodeAttachment[];
}

export interface NodeFormValues {
  title: string;
  description: string;
  category: GalaxyCategoryId;
  nodeType: NodeType;
  tags: string[];
  importance: ImportanceLevel;
  createdAt: string;
}

export interface GalaxyFormValues {
  name: string;
  description: string;
  morphology: GalaxyMorphology;
  coreStructure: CoreStructure;
  palettePresetId: string;
}

export interface ActivityEntry {
  id: string;
  action: 'node-created' | 'node-updated' | 'node-deleted' | 'connection-created' | 'galaxy-created' | 'galaxy-visited';
  label: string;
  detail: string;
  timestamp: string;
  targetNodeId?: string;
  targetGalaxyId?: GalaxyCategoryId;
}

export interface UniverseSettings {
  motionEnabled: boolean;
  quality: QualityPreset;
  nebulaIntensity: number;
  showLabels: boolean;
  showOrbits: boolean;
  showConnections: boolean;
}

export interface GalaxyPalette {
  core: string;
  inner: string;
  outer: string;
  accent: string;
  rim: string;
}

export interface KnowledgeGalaxyDef {
  id: GalaxyCategoryId;
  designation: string;
  name: string;
  description: string;
  position: [number, number, number];
  tilt: [number, number, number];
  radius: number;
  morphology: GalaxyMorphology;
  coreStructure: CoreStructure;
  baseParticleCount: number;
  rotationSpeed: number;
  palette: GalaxyPalette;
}

export interface TelemetryState {
  ra: string;
  dec: string;
  distanceKly: number;
  sector: string;
  fps: number;
  starCount: number;
  isDefaultView: boolean;
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  selectedNodeId: string | null;
}

export type AiActionKind =
  | 'create-node'
  | 'update-node'
  | 'delete-node'
  | 'create-connection'
  | 'create-connection-with-nodes'
  | 'create-project-bundle';

export interface AiProposedAction {
  id: string;
  kind: AiActionKind;
  summary: string;
  requiresDestructiveConfirm: boolean;
  payload: Record<string, unknown>;
}

export interface AiCompanionResponse {
  reply: string;
  mode: 'llm-grounded' | 'local-grounded';
  referencedNodeIds: string[];
  highlightConnectionIds: string[];
  navigateToNodeId: string | null;
  proposedActions: AiProposedAction[];
}

export interface ConnectionSuggestion {
  id: string;
  sourceId: string;
  targetId: string;
  sourceTitle: string;
  targetTitle: string;
  sourceCategory: string;
  targetCategory: string;
  relationshipType: RelationshipType;
  confidence: number;
  reason: string;
  isCrossGalaxy: boolean;
}

export interface GalaxySummaryItem {
  galaxyId: string;
  name: string;
  designation: string;
  nodeCount: number;
  internalLinks: number;
  crossLinks: number;
  topTags: string[];
  summary: string;
  nodeIds: string[];
}

export interface ProjectSummaryItem {
  nodeId: string;
  title: string;
  category: string;
  connectionCount: number;
  connectedTitles: string[];
  summary: string;
  connectionIds: string[];
}

export interface ClusterSummaryItem {
  id: string;
  title: string;
  size: number;
  galaxies: string[];
  hubNodeId: string;
  nodeIds: string[];
  connectionIds: string[];
  summary: string;
}

export interface KnowledgeGapItem {
  id: string;
  kind: string;
  title: string;
  galaxyName: string;
  nodeId?: string;
  galaxyId: string;
  detail: string;
  suggestion: string;
  severity: number;
}

export interface DuplicatePairItem {
  id: string;
  primaryNode: KnowledgeNode;
  duplicateNode: KnowledgeNode;
  primaryGalaxy: string;
  duplicateGalaxy: string;
  similarityPct: number;
  reason: string;
}

export interface IntelligenceReport {
  connectionSuggestions: ConnectionSuggestion[];
  summaries: {
    galaxySummaries: GalaxySummaryItem[];
    projectSummaries: ProjectSummaryItem[];
    clusterSummaries: ClusterSummaryItem[];
  };
  knowledgeGaps: KnowledgeGapItem[];
  duplicatePairs: DuplicatePairItem[];
}

export type TimelineGranularity = 'daily' | 'monthly' | 'yearly';

export type TimelineFilterKind =
  | 'all'
  | 'created'
  | 'modified'
  | 'projects'
  | 'activity';

export interface TimelineEvent {
  id: string;
  eventKind: 'created' | 'modified' | 'activity';
  isProjectMilestone: boolean;
  date: string; // YYYY-MM-DD
  sortKey: string; // YYYY-MM-DD HH:MM
  title: string;
  subtitle: string;
  badgeLabel: string;
  galaxyId?: GalaxyCategoryId;
  galaxyName?: string;
  galaxyColor?: string;
  nodeId?: string;
  associatedNodeIds: string[];
}
