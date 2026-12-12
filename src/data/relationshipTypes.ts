import type { RelationshipType } from '../types/universe';

export interface RelationshipTypeMeta {
  type: RelationshipType;
  label: string;
  inverseLabel: string;
  directional: boolean;
  dashed: boolean;
  color: string;
  pulseSpeed: number;
  badgeClass: string;
}

export const RELATIONSHIP_TYPES: RelationshipType[] = [
  'Related to',
  'Depends on',
  'Inspired by',
  'Part of',
  'Developed from',
  'Contradicts',
  'References',
];

export const RELATIONSHIP_META: Record<RelationshipType, RelationshipTypeMeta> = {
  'Related to': {
    type: 'Related to',
    label: 'Related to',
    inverseLabel: 'Related to',
    directional: false,
    dashed: false,
    color: '#60a5fa',
    pulseSpeed: 0.24,
    badgeClass: 'border-sky-400/30 bg-sky-500/15 text-sky-200',
  },
  'Depends on': {
    type: 'Depends on',
    label: 'Depends on',
    inverseLabel: 'Required by',
    directional: true,
    dashed: false,
    color: '#38bdf8',
    pulseSpeed: 0.38,
    badgeClass: 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200',
  },
  'Inspired by': {
    type: 'Inspired by',
    label: 'Inspired by',
    inverseLabel: 'Inspired',
    directional: true,
    dashed: false,
    color: '#fbbf24',
    pulseSpeed: 0.3,
    badgeClass: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
  },
  'Part of': {
    type: 'Part of',
    label: 'Part of',
    inverseLabel: 'Contains',
    directional: true,
    dashed: false,
    color: '#a78bfa',
    pulseSpeed: 0.28,
    badgeClass: 'border-violet-400/30 bg-violet-500/15 text-violet-200',
  },
  'Developed from': {
    type: 'Developed from',
    label: 'Developed from',
    inverseLabel: 'Evolved into',
    directional: true,
    dashed: false,
    color: '#34d399',
    pulseSpeed: 0.34,
    badgeClass: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200',
  },
  Contradicts: {
    type: 'Contradicts',
    label: 'Contradicts',
    inverseLabel: 'Contradicts',
    directional: false,
    dashed: true,
    color: '#fb7185',
    pulseSpeed: 0.42,
    badgeClass: 'border-rose-400/30 bg-rose-500/15 text-rose-200',
  },
  References: {
    type: 'References',
    label: 'References',
    inverseLabel: 'Referenced by',
    directional: true,
    dashed: true,
    color: '#cbd5e1',
    pulseSpeed: 0.26,
    badgeClass: 'border-slate-400/30 bg-slate-500/15 text-slate-200',
  },
};
