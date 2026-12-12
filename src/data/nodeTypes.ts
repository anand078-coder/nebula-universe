import type { ImportanceLevel, NodeType } from '../types/universe';

export interface NodeTypeMeta {
  type: NodeType;
  label: string;
  shapeLabel: string;
  color: string;
  glowColor: string;
  badgeClass: string;
}

export const NODE_TYPES: NodeType[] = [
  'Knowledge',
  'Idea',
  'Project',
  'Person',
  'Experience',
  'Resource',
  'Research',
];

export const NODE_TYPE_META: Record<NodeType, NodeTypeMeta> = {
  Knowledge: {
    type: 'Knowledge',
    label: 'Knowledge',
    shapeLabel: 'Atmospheric World',
    color: '#93c5fd',
    glowColor: '#3b82f6',
    badgeClass: 'border-sky-400/30 bg-sky-500/15 text-sky-200',
  },
  Idea: {
    type: 'Idea',
    label: 'Idea',
    shapeLabel: 'Octahedral Pulsar',
    color: '#fde68a',
    glowColor: '#f59e0b',
    badgeClass: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
  },
  Project: {
    type: 'Project',
    label: 'Project',
    shapeLabel: 'Ringed Orbital',
    color: '#67e8f9',
    glowColor: '#06b6d4',
    badgeClass: 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200',
  },
  Person: {
    type: 'Person',
    label: 'Person',
    shapeLabel: 'Binary Star',
    color: '#fbcfe8',
    glowColor: '#ec4899',
    badgeClass: 'border-pink-400/30 bg-pink-500/15 text-pink-200',
  },
  Experience: {
    type: 'Experience',
    label: 'Experience',
    shapeLabel: 'Faceted Relic',
    color: '#6ee7b7',
    glowColor: '#10b981',
    badgeClass: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200',
  },
  Resource: {
    type: 'Resource',
    label: 'Resource',
    shapeLabel: 'Astrolabe Beacon',
    color: '#cbd5e1',
    glowColor: '#64748b',
    badgeClass: 'border-slate-400/30 bg-slate-500/15 text-slate-200',
  },
  Research: {
    type: 'Research',
    label: 'Research',
    shapeLabel: 'Nebula Star',
    color: '#c4b5fd',
    glowColor: '#8b5cf6',
    badgeClass: 'border-violet-400/30 bg-violet-500/15 text-violet-200',
  },
};

export const IMPORTANCE_LABELS: Record<ImportanceLevel, string> = {
  1: 'Minor',
  2: 'Notable',
  3: 'Core',
  4: 'Anchor',
  5: 'Pillar',
};

export function getNodeVisualRadius(importance: ImportanceLevel): number {
  return 0.12 + importance * 0.036; // 0.156 .. 0.30
}
