import { type FormEvent, memo, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  GitBranch,
  Link2,
  Pencil,
  Plus,
  Star,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type {
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  NodeAttachment,
  RelationshipType,
} from '../../types/universe';
import { IMPORTANCE_LABELS, NODE_TYPE_META } from '../../data/nodeTypes';
import { RELATIONSHIP_META, RELATIONSHIP_TYPES } from '../../data/relationshipTypes';
import { NodeAttachmentsSection } from './NodeAttachmentsSection';

interface NodeDetailPanelProps {
  galaxies: KnowledgeGalaxyDef[];
  node: KnowledgeNode;
  allNodes: KnowledgeNode[];
  connections: NeuralConnection[];
  canStepPrev: boolean;
  canStepNext: boolean;
  onStepNode: (direction: -1 | 1) => void;
  onNavigateToNode: (node: KnowledgeNode) => void;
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
  onEdit: (node: KnowledgeNode) => void;
  onDelete: (nodeId: string) => void;
  onClose: () => void;
}

export const NodeDetailPanel = memo(function NodeDetailPanel({
  galaxies,
  node,
  allNodes,
  connections,
  canStepPrev,
  canStepNext,
  onStepNode,
  onNavigateToNode,
  onToggleFavorite,
  onUploadAttachment,
  onAddLinkAttachment,
  onDeleteAttachment,
  onAddConnection,
  onUpdateConnection,
  onDeleteConnection,
  onEdit,
  onDelete,
  onClose,
}: NodeDetailPanelProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [targetFilterGalaxy, setTargetFilterGalaxy] = useState<GalaxyCategoryId | 'ALL'>('ALL');
  const [targetSearch, setTargetSearch] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [relationshipType, setRelationshipType] = useState<RelationshipType>('Related to');
  const [connDescription, setConnDescription] = useState('');
  const [editingConnId, setEditingConnId] = useState<string | null>(null);
  const [editRelType, setEditRelType] = useState<RelationshipType>('Related to');
  const [editRelDesc, setEditRelDesc] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setComposerOpen(false);
    setEditingConnId(null);
  }, [node.id]);

  const typeMeta = NODE_TYPE_META[node.nodeType];
  const galaxy = galaxies.find((g) => g.id === node.category);

  const nodeMap = useMemo(() => {
    const map = new Map<string, KnowledgeNode>();
    for (const n of allNodes) map.set(n.id, n);
    return map;
  }, [allNodes]);

  const relatedConnections = useMemo(() => {
    return connections
      .filter((c) => c.sourceId === node.id || c.targetId === node.id)
      .map((c) => {
        const isSource = c.sourceId === node.id;
        const otherId = isSource ? c.targetId : c.sourceId;
        const otherNode = nodeMap.get(otherId);
        if (!otherNode) return null;
        return {
          connection: c,
          isSource,
          otherNode,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [connections, node.id, nodeMap]);

  const candidateTargets = useMemo(() => {
    const q = targetSearch.trim().toLowerCase();
    return allNodes.filter((cand) => {
      if (cand.id === node.id) return false;
      if (targetFilterGalaxy !== 'ALL' && cand.category !== targetFilterGalaxy) return false;
      if (q && !cand.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allNodes, node.id, targetFilterGalaxy, targetSearch]);

  useEffect(() => {
    if (composerOpen && (!selectedTargetId || !candidateTargets.some((c) => c.id === selectedTargetId))) {
      setSelectedTargetId(candidateTargets[0]?.id ?? '');
    }
  }, [composerOpen, candidateTargets, selectedTargetId]);

  const handleCreateConnection = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId) return;
    onAddConnection(
      node.id,
      selectedTargetId,
      relationshipType,
      connDescription.trim() || undefined,
    );
    setConnDescription('');
    setComposerOpen(false);
  };

  const handleStartEditConn = (conn: NeuralConnection) => {
    setEditingConnId(conn.id);
    setEditRelType(conn.relationshipType);
    setEditRelDesc(conn.description ?? '');
  };

  const handleSaveEditConn = (e: FormEvent, connId: string) => {
    e.preventDefault();
    onUpdateConnection(connId, editRelType, editRelDesc.trim() || undefined);
    setEditingConnId(null);
  };

  return (
    <aside
      className="nebula-glass hud-fade pointer-events-auto flex max-h-[calc(100dvh-16rem)] w-full max-w-[360px] flex-col rounded-2xl p-4 text-slate-100 sm:max-h-[calc(100dvh-13rem)] sm:w-96"
      aria-label={`Details for ${node.title}`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase ${typeMeta.badgeClass}`}
          >
            {node.nodeType}
          </span>
          {galaxy && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/15 bg-slate-900/70 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: galaxy.palette.rim }}
              />
              {galaxy.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleFavorite(node.id)}
            aria-label={node.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-amber-300"
          >
            <Star
              className={`h-4 w-4 ${
                node.isFavorite ? 'fill-amber-300 text-amber-300' : ''
              }`}
            />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close node details"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="nebula-scroll mt-2.5 space-y-3.5 overflow-y-auto pr-1">
        <div>
          <h2 className="font-display text-base font-semibold leading-snug text-slate-50">
            {node.title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1" title="Creation date">
              <Calendar className="h-3 w-3 text-slate-500" />
              Created {node.createdAt}
            </span>
            <span className="inline-flex items-center gap-1" title="Last updated date">
              <Clock className="h-3 w-3 text-slate-500" />
              Updated {node.updatedAt}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span>Importance</span>
              <span
                className="inline-flex items-center gap-0.5"
                aria-label={`Importance ${node.importance} of 5`}
              >
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <span
                    key={lvl}
                    className={`h-1.5 w-1.5 rounded-full ${
                      lvl <= node.importance ? 'bg-sky-300' : 'bg-slate-700'
                    }`}
                  />
                ))}
              </span>
              <span className="text-slate-300">
                {IMPORTANCE_LABELS[node.importance]}
              </span>
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-slate-300">
          {node.description || 'No description recorded for this celestial node.'}
        </p>

        {node.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {node.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-slate-400/15 bg-slate-900/65 px-2 py-0.5 font-mono text-[10px] text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Attachments Section (Images, PDFs, Documents, Reference Links) */}
        <NodeAttachmentsSection
          nodeId={node.id}
          attachments={node.attachments ?? []}
          onUploadFile={onUploadAttachment}
          onAddLink={onAddLinkAttachment}
          onDeleteAttachment={onDeleteAttachment}
        />

        {/* Neural Connections Section */}
        <div className="border-t border-slate-400/10 pt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
              <GitBranch className="h-3 w-3 text-sky-300" />
              <span>Neural Connections ({relatedConnections.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 transition-colors hover:bg-sky-500/25"
            >
              <Plus className="h-3 w-3" />
              <span>{composerOpen ? 'Close' : 'Connect'}</span>
            </button>
          </div>

          {/* Inline Connection Creator */}
          {composerOpen && (
            <form
              onSubmit={handleCreateConnection}
              className="mb-3 space-y-2 rounded-xl border border-sky-400/25 bg-slate-950/80 p-2.5"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-sky-200">
                <Link2 className="h-3 w-3" />
                <span>Connect to any node across galaxies</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Filter destination galaxy"
                  value={targetFilterGalaxy}
                  onChange={(e) =>
                    setTargetFilterGalaxy(e.target.value as GalaxyCategoryId | 'ALL')
                  }
                  className="rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-sky-400/45"
                >
                  <option value="ALL">All Galaxies</option>
                  {galaxies.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={targetSearch}
                  onChange={(e) => setTargetSearch(e.target.value)}
                  placeholder="Search target..."
                  aria-label="Search target node"
                  className="rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1 text-[10px] text-slate-200 placeholder-slate-500 outline-none focus:border-sky-400/45"
                />
              </div>

              <div>
                <label htmlFor="conn-target-select" className="sr-only">
                  Destination node
                </label>
                <select
                  id="conn-target-select"
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1.5 text-[11px] text-slate-100 outline-none focus:border-sky-400/45"
                >
                  {candidateTargets.length === 0 ? (
                    <option value="">No matching nodes</option>
                  ) : (
                    candidateTargets.map((cand) => {
                      const g = galaxies.find((x) => x.id === cand.category);
                      return (
                        <option key={cand.id} value={cand.id}>
                          [{g?.name ?? cand.category}] {cand.title}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="conn-rel-select" className="sr-only">
                  Relationship type
                </label>
                <select
                  id="conn-rel-select"
                  value={relationshipType}
                  onChange={(e) => setRelationshipType(e.target.value as RelationshipType)}
                  className="w-full rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1.5 text-[11px] text-slate-100 outline-none focus:border-sky-400/45"
                >
                  {RELATIONSHIP_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={connDescription}
                onChange={(e) => setConnDescription(e.target.value)}
                placeholder="Optional relationship description..."
                aria-label="Optional relationship description"
                className="w-full rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/45"
              />

              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-lg border border-slate-400/20 px-2.5 py-1 text-[10px] text-slate-300 hover:text-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedTargetId}
                  className="rounded-lg border border-sky-400/40 bg-sky-500/25 px-3 py-1 text-[10px] font-medium text-sky-100 hover:bg-sky-500/35 disabled:opacity-40"
                >
                  Link Nodes
                </button>
              </div>
            </form>
          )}

          {relatedConnections.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              No neural connections yet. Click Connect to link this node within or across galaxies.
            </p>
          ) : (
            <div className="space-y-2">
              {relatedConnections.map(({ connection, isSource, otherNode }) => {
                const relMeta = RELATIONSHIP_META[connection.relationshipType];
                const otherGal = galaxies.find((g) => g.id === otherNode.category);
                const isCross = otherNode.category !== node.category;
                const relText = isSource ? relMeta.label : relMeta.inverseLabel;
                const isEditingThis = editingConnId === connection.id;

                return (
                  <div
                    key={connection.id}
                    className="rounded-xl border border-slate-400/14 bg-slate-900/55 p-2.5 transition-colors hover:border-slate-400/28"
                  >
                    {isEditingThis ? (
                      <form
                        onSubmit={(e) => handleSaveEditConn(e, connection.id)}
                        className="space-y-2"
                      >
                        <select
                          aria-label="Edit relationship type"
                          value={editRelType}
                          onChange={(e) => setEditRelType(e.target.value as RelationshipType)}
                          className="w-full rounded-lg border border-slate-400/20 bg-slate-950/90 px-2 py-1 text-[11px] text-slate-100"
                        >
                          {RELATIONSHIP_TYPES.map((rt) => (
                            <option key={rt} value={rt}>
                              {rt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editRelDesc}
                          onChange={(e) => setEditRelDesc(e.target.value)}
                          placeholder="Optional description..."
                          className="w-full rounded-lg border border-slate-400/20 bg-slate-950/90 px-2 py-1 text-[11px] text-slate-100 placeholder-slate-500"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingConnId(null)}
                            className="rounded-md px-2 py-0.5 text-[10px] text-slate-400 hover:text-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-md bg-sky-500/25 px-2.5 py-0.5 text-[10px] font-medium text-sky-100 ring-1 ring-sky-400/35"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-wider uppercase ${relMeta.badgeClass}`}
                          >
                            {isSource ? `${relText} →` : `← ${relText}`}
                          </span>
                          <div className="flex items-center gap-1">
                            {isCross && (
                              <span className="rounded-full border border-slate-500/25 bg-slate-950/70 px-1.5 py-0.5 font-mono text-[8px] tracking-wider text-slate-300 uppercase">
                                Cross-Galaxy
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleStartEditConn(connection)}
                              aria-label="Edit connection"
                              className="rounded p-0.5 text-slate-500 hover:text-sky-300"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteConnection(connection.id)}
                              aria-label="Remove connection"
                              className="rounded p-0.5 text-slate-500 hover:text-rose-300"
                            >
                              <Unlink className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigateToNode(otherNode)}
                          className="mt-1.5 flex w-full items-center justify-between gap-2 text-left group"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-100 group-hover:text-sky-200">
                              {otherNode.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] text-slate-400 uppercase">
                              <span
                                className="inline-block h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: otherGal?.palette.rim }}
                              />
                              <span>
                                {otherGal?.name ?? otherNode.category} · {otherNode.nodeType}
                              </span>
                            </p>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-sky-300" />
                        </button>

                        {connection.description && (
                          <p className="mt-1.5 border-t border-slate-400/10 pt-1.5 text-[11px] leading-snug text-slate-400">
                            {connection.description}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions: Navigate + Edit + Delete */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-400/10 pt-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canStepPrev}
            onClick={() => onStepNode(-1)}
            aria-label="Previous node"
            className="rounded-lg border border-slate-400/15 bg-slate-900/70 p-1.5 text-slate-300 transition-colors hover:border-slate-300/30 hover:text-slate-100 disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canStepNext}
            onClick={() => onStepNode(1)}
            aria-label="Next node"
            className="rounded-lg border border-slate-400/15 bg-slate-900/70 p-1.5 text-slate-300 transition-colors hover:border-slate-300/30 hover:text-slate-100 disabled:opacity-35"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {confirmDelete ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-400/20 bg-slate-900/70 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onDelete(node.id)}
                className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/30"
              >
                Confirm Delete
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onEdit(node)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-400/20 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-400/35 hover:text-sky-200"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete node"
                className="flex items-center gap-1 rounded-lg border border-slate-400/20 bg-slate-900/70 px-2.5 py-1.5 text-[11px] text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Delete</span>
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
});
