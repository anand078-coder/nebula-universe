import { type FormEvent, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  GalaxyCategoryId,
  ImportanceLevel,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NodeFormValues,
  NodeType,
} from '../../types/universe';
import { IMPORTANCE_LABELS, NODE_TYPES, NODE_TYPE_META } from '../../data/nodeTypes';

interface NodeEditorModalProps {
  galaxies: KnowledgeGalaxyDef[];
  initialNode: KnowledgeNode | null;
  defaultCategory: GalaxyCategoryId;
  onSave: (values: NodeFormValues, existingId?: string) => void;
  onClose: () => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function NodeEditorModal({
  galaxies,
  initialNode,
  defaultCategory,
  onSave,
  onClose,
}: NodeEditorModalProps) {
  const [title, setTitle] = useState(initialNode?.title ?? '');
  const [description, setDescription] = useState(initialNode?.description ?? '');
  const [category, setCategory] = useState<GalaxyCategoryId>(
    initialNode?.category ?? defaultCategory,
  );
  const [nodeType, setNodeType] = useState<NodeType>(
    initialNode?.nodeType ?? 'Knowledge',
  );
  const [tags, setTags] = useState<string[]>(initialNode?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [importance, setImportance] = useState<ImportanceLevel>(
    initialNode?.importance ?? 3,
  );
  const [createdAt, setCreatedAt] = useState(
    initialNode?.createdAt ?? getTodayDateString(),
  );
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

  const addDraftTags = (raw: string): string[] => {
    const tokens = raw
      .split(',')
      .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);
    if (tokens.length === 0) return tags;
    const merged = Array.from(new Set([...tags, ...tokens]));
    setTags(merged);
    setTagDraft('');
    return merged;
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addDraftTags(tagDraft);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please provide a title for this knowledge node.');
      return;
    }

    const finalTags = tagDraft.trim() ? addDraftTags(tagDraft) : tags;

    onSave(
      {
        title: trimmedTitle,
        description: description.trim(),
        category,
        nodeType,
        tags: finalTags,
        importance,
        createdAt: createdAt || getTodayDateString(),
      },
      initialNode?.id,
    );
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={initialNode ? 'Edit knowledge node' : 'Create knowledge node'}
    >
      <div className="nebula-glass flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-[0.16em] text-slate-50 uppercase">
              {initialNode ? 'Edit Knowledge Node' : 'Create Knowledge Node'}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Place a new celestial object inside your knowledge universe
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="nebula-scroll mt-4 space-y-3.5 overflow-y-auto pr-1">
          {error && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="node-title" className="mb-1 block text-xs font-medium text-slate-200">
              Title <span className="text-sky-300">*</span>
            </label>
            <input
              id="node-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Quantum Computing Basics"
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="node-category" className="mb-1 block text-xs font-medium text-slate-200">
                Category (Galaxy)
              </label>
              <select
                id="node-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GalaxyCategoryId)}
                className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              >
                {galaxies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-type" className="mb-1 block text-xs font-medium text-slate-200">
                Node Type
              </label>
              <select
                id="node-type"
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as NodeType)}
                className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              >
                {NODE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t} — {NODE_TYPE_META[t].shapeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="node-description" className="mb-1 block text-xs font-medium text-slate-200">
              Description
            </label>
            <textarea
              id="node-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize key insights, context, or significance..."
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1 block text-xs font-medium text-slate-200">
                Importance ({IMPORTANCE_LABELS[importance]})
              </span>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-950/70 p-1 ring-1 ring-slate-400/15">
                {([1, 2, 3, 4, 5] as ImportanceLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setImportance(lvl)}
                    className={`rounded-lg py-1.5 font-mono text-[11px] transition-colors ${
                      importance === lvl
                        ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="node-date" className="mb-1 block text-xs font-medium text-slate-200">
                Creation Date
              </label>
              <input
                id="node-date"
                type="date"
                value={createdAt}
                onChange={(e) => setCreatedAt(e.target.value)}
                className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-400/50"
              />
            </div>
          </div>

          <div>
            <label htmlFor="node-tags" className="mb-1 block text-xs font-medium text-slate-200">
              Tags
            </label>
            <div className="flex gap-2">
              <input
                id="node-tags"
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Type tag and press Enter or comma..."
                className="flex-1 rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
              />
              <button
                type="button"
                onClick={() => addDraftTags(tagDraft)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-400/20 bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-400/40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-400/20 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] text-slate-200"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      aria-label={`Remove tag ${tag}`}
                      className="text-slate-400 hover:text-rose-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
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
              className="rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-100 transition-colors hover:bg-sky-500/30"
            >
              {initialNode ? 'Save Changes' : 'Create Node'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
