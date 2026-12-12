import { type FormEvent, useEffect, useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import type {
  KnowledgeGalaxyDef,
  KnowledgeNode,
  RelationshipType,
} from '../../types/universe';
import { RELATIONSHIP_TYPES } from '../../data/relationshipTypes';

interface ConnectionModalProps {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  defaultSourceId?: string;
  onCreateConnection: (
    sourceId: string,
    targetId: string,
    relationshipType: RelationshipType,
    description?: string,
  ) => void;
  onClose: () => void;
}

export function ConnectionModal({
  galaxies,
  nodes,
  defaultSourceId,
  onCreateConnection,
  onClose,
}: ConnectionModalProps) {
  const [sourceId, setSourceId] = useState(defaultSourceId || nodes[0]?.id || '');
  const [targetId, setTargetId] = useState(
    nodes.find((n) => n.id !== (defaultSourceId || nodes[0]?.id))?.id || '',
  );
  const [relationshipType, setRelationshipType] = useState<RelationshipType>('Related to');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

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

  const galaxyName = (cat: string) =>
    galaxies.find((g) => g.id === cat)?.name ?? cat;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId || sourceId === targetId) {
      setError('Select two distinct nodes to establish a neural connection.');
      return;
    }
    onCreateConnection(
      sourceId,
      targetId,
      relationshipType,
      description.trim() || undefined,
    );
    onClose();
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Connect knowledge nodes"
    >
      <div className="nebula-glass flex w-full max-w-md flex-col rounded-2xl p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-sky-300" />
            <div>
              <h2 className="font-display text-sm font-semibold tracking-[0.16em] text-slate-50 uppercase">
                Connect Knowledge Nodes
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Link any two nodes within or across galaxies
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connection modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="quick-conn-src" className="mb-1 block text-xs font-medium text-slate-200">
              Source Node
            </label>
            <select
              id="quick-conn-src"
              value={sourceId}
              onChange={(e) => {
                setSourceId(e.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  [{galaxyName(n.category)}] {n.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quick-conn-rel" className="mb-1 block text-xs font-medium text-slate-200">
              Relationship Type
            </label>
            <select
              id="quick-conn-rel"
              value={relationshipType}
              onChange={(e) => setRelationshipType(e.target.value as RelationshipType)}
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
            >
              {RELATIONSHIP_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quick-conn-dst" className="mb-1 block text-xs font-medium text-slate-200">
              Destination Node
            </label>
            <select
              id="quick-conn-dst"
              value={targetId}
              onChange={(e) => {
                setTargetId(e.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
            >
              {nodes
                .filter((n) => n.id !== sourceId)
                .map((n) => (
                  <option key={n.id} value={n.id}>
                    [{galaxyName(n.category)}] {n.title}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="quick-conn-desc" className="mb-1 block text-xs font-medium text-slate-200">
              Description (optional)
            </label>
            <textarea
              id="quick-conn-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain why these concepts are linked..."
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-400/12 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-400/20 bg-slate-900/70 px-4 py-2 text-xs text-slate-300 hover:text-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
            >
              Create Connection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
