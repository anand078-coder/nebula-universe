import {
  INITIAL_ACTIVITY_LOG,
  INITIAL_KNOWLEDGE_NODES,
  INITIAL_NEURAL_CONNECTIONS,
  KNOWLEDGE_GALAXIES,
} from '../data/galaxies';
import type {
  ActivityEntry,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
} from '../types/universe';

const GALAXIES_STORAGE_KEY = 'nebula.phase05.galaxies.v1';
const NODES_STORAGE_KEY = 'nebula.phase05.nodes.v1';
const CONNECTIONS_STORAGE_KEY = 'nebula.phase05.connections.v1';
const ACTIVITY_STORAGE_KEY = 'nebula.phase05.activity.v1';

export function loadGalaxies(): KnowledgeGalaxyDef[] {
  if (typeof window === 'undefined') return KNOWLEDGE_GALAXIES;
  try {
    const raw = window.localStorage.getItem(GALAXIES_STORAGE_KEY);
    if (!raw) return KNOWLEDGE_GALAXIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return KNOWLEDGE_GALAXIES;
    return parsed as KnowledgeGalaxyDef[];
  } catch {
    return KNOWLEDGE_GALAXIES;
  }
}

export function saveGalaxies(galaxies: KnowledgeGalaxyDef[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GALAXIES_STORAGE_KEY, JSON.stringify(galaxies));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadKnowledgeNodes(): KnowledgeNode[] {
  if (typeof window === 'undefined') return INITIAL_KNOWLEDGE_NODES;
  try {
    const raw = window.localStorage.getItem(NODES_STORAGE_KEY);
    if (!raw) return INITIAL_KNOWLEDGE_NODES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_KNOWLEDGE_NODES;
    return (parsed as KnowledgeNode[]).map((n) => ({
      ...n,
      updatedAt: n.updatedAt || n.createdAt,
      attachments: Array.isArray(n.attachments) ? n.attachments : [],
    }));
  } catch {
    return INITIAL_KNOWLEDGE_NODES;
  }
}

export function saveKnowledgeNodes(nodes: KnowledgeNode[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NODES_STORAGE_KEY, JSON.stringify(nodes));
  } catch {
    // Ignore
  }
}

export function loadNeuralConnections(): NeuralConnection[] {
  if (typeof window === 'undefined') return INITIAL_NEURAL_CONNECTIONS;
  try {
    const raw = window.localStorage.getItem(CONNECTIONS_STORAGE_KEY);
    if (!raw) return INITIAL_NEURAL_CONNECTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_NEURAL_CONNECTIONS;
    return parsed as NeuralConnection[];
  } catch {
    return INITIAL_NEURAL_CONNECTIONS;
  }
}

export function saveNeuralConnections(connections: NeuralConnection[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONNECTIONS_STORAGE_KEY, JSON.stringify(connections));
  } catch {
    // Ignore
  }
}

export function loadActivityLog(): ActivityEntry[] {
  if (typeof window === 'undefined') return INITIAL_ACTIVITY_LOG;
  try {
    const raw = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!raw) return INITIAL_ACTIVITY_LOG;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_ACTIVITY_LOG;
    return parsed as ActivityEntry[];
  } catch {
    return INITIAL_ACTIVITY_LOG;
  }
}

export function saveActivityLog(entries: ActivityEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(entries.slice(0, 40)));
  } catch {
    // Ignore
  }
}

export function resetUniverseDataStorage(): {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activity: ActivityEntry[];
} {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(GALAXIES_STORAGE_KEY);
      window.localStorage.removeItem(NODES_STORAGE_KEY);
      window.localStorage.removeItem(CONNECTIONS_STORAGE_KEY);
      window.localStorage.removeItem(ACTIVITY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return {
    galaxies: KNOWLEDGE_GALAXIES,
    nodes: INITIAL_KNOWLEDGE_NODES,
    connections: INITIAL_NEURAL_CONNECTIONS,
    activity: INITIAL_ACTIVITY_LOG,
  };
}
