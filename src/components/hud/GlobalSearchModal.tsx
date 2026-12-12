import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  FolderKanban,
  Hash,
  Orbit,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
} from '../../types/universe';
import { NODE_TYPE_META } from '../../data/nodeTypes';

interface GlobalSearchModalProps {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  onSelectNode: (node: KnowledgeNode) => void;
  onSelectGalaxy: (galaxyId: string) => void;
  onClose: () => void;
}

type SearchScope = 'all' | 'semantic' | 'projects' | 'tags';

interface SemanticMatchInfo {
  nodeId: string;
  relevance: number;
  reasons: string[];
}

export function GlobalSearchModal({
  galaxies,
  nodes,
  connections,
  onSelectNode,
  onSelectGalaxy,
  onClose,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [semanticHits, setSemanticHits] = useState<SemanticMatchInfo[]>([]);
  const [semanticLoading, setSemanticLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const galaxyMap = useMemo(() => {
    const map = new Map<string, KnowledgeGalaxyDef>();
    for (const g of galaxies) map.set(g.id, g);
    return map;
  }, [galaxies]);

  const exactMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedGalaxies =
      scope === 'all' && q
        ? galaxies.filter(
            (g) =>
              g.name.toLowerCase().includes(q) ||
              g.description.toLowerCase().includes(q) ||
              g.designation.toLowerCase().includes(q),
          )
        : [];

    const matchedNodes = nodes.filter((n) => {
      if (scope === 'projects' && n.nodeType !== 'Project') return false;
      if (!q) return scope === 'projects' ? n.nodeType === 'Project' : true;

      const galaxyName = galaxyMap.get(n.category)?.name.toLowerCase() ?? '';
      if (scope === 'tags') {
        return n.tags.some((t) => t.toLowerCase().includes(q));
      }
      return (
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        galaxyName.includes(q) ||
        n.nodeType.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return { matchedGalaxies, matchedNodes };
  }, [galaxies, nodes, query, scope, galaxyMap]);

  // Trigger server-side semantic search when in 'semantic' scope OR when natural-language query has 0 exact hits
  useEffect(() => {
    const q = query.trim();
    const shouldRunSemantic =
      q.length >= 2 &&
      (scope === 'semantic' ||
        (scope === 'all' &&
          exactMatches.matchedGalaxies.length === 0 &&
          exactMatches.matchedNodes.length === 0));

    if (!shouldRunSemantic) {
      setSemanticHits([]);
      setSemanticLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSemanticLoading(true);
      try {
        const res = await fetch('/api/ai/intelligence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'semantic-search',
            query: q,
            nodes,
            connections,
            galaxies: galaxies.map((g) => ({ id: g.id, name: g.name })),
          }),
        });
        if (!res.ok) throw new Error('Semantic search failed');
        const data = (await res.json()) as { matches?: SemanticMatchInfo[] };
        if (!cancelled) {
          setSemanticHits(data.matches ?? []);
        }
      } catch {
        if (!cancelled) setSemanticHits([]);
      } finally {
        if (!cancelled) setSemanticLoading(false);
      }
    }, 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    query,
    scope,
    nodes,
    connections,
    galaxies,
    exactMatches.matchedGalaxies.length,
    exactMatches.matchedNodes.length,
  ]);

  const semanticNodeRows = useMemo(() => {
    const nodeMap = new Map<string, KnowledgeNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    return semanticHits
      .map((hit) => {
        const node = nodeMap.get(hit.nodeId);
        return node ? { node, relevance: hit.relevance, reasons: hit.reasons } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [semanticHits, nodes]);

  const usingSemantic =
    scope === 'semantic' ||
    (scope === 'all' &&
      query.trim().length >= 2 &&
      exactMatches.matchedGalaxies.length === 0 &&
      exactMatches.matchedNodes.length === 0 &&
      semanticNodeRows.length > 0);

  const flatResults = useMemo(() => {
    if (usingSemantic) {
      return semanticNodeRows.map((item) => ({
        kind: 'semantic-node' as const,
        node: item.node,
        relevance: item.relevance,
        reasons: item.reasons,
      }));
    }
    return [
      ...exactMatches.matchedGalaxies.map((g) => ({
        kind: 'galaxy' as const,
        galaxy: g,
      })),
      ...exactMatches.matchedNodes.slice(0, 24).map((n) => ({
        kind: 'node' as const,
        node: n,
      })),
    ];
  }, [usingSemantic, semanticNodeRows, exactMatches]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope, usingSemantic]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatResults.length === 0 ? 0 : (prev + 1) % flatResults.length,
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatResults.length === 0
            ? 0
            : (prev - 1 + flatResults.length) % flatResults.length,
        );
      } else if (e.key === 'Enter' && flatResults[activeIndex]) {
        e.preventDefault();
        const item = flatResults[activeIndex];
        if (item.kind === 'galaxy') {
          onSelectGalaxy(item.galaxy.id);
        } else {
          onSelectNode(item.node);
        }
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flatResults, activeIndex, onSelectGalaxy, onSelectNode, onClose]);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-start justify-center bg-slate-950/68 p-4 pt-16 backdrop-blur-sm sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Global universe search"
      onClick={onClose}
    >
      <div
        className="nebula-glass flex max-h-[75vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-400/12 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-sky-300" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask in natural language or search titles, tags, projects..."
            aria-label="Global search input"
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/10 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                scope === 'all'
                  ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Smart All</span>
            </button>
            <button
              type="button"
              onClick={() => setScope('semantic')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                scope === 'semantic'
                  ? 'bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Brain className="h-3 w-3" />
              <span>Semantic NL</span>
            </button>
            <button
              type="button"
              onClick={() => setScope('projects')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                scope === 'projects'
                  ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FolderKanban className="h-3 w-3" />
              <span>Projects</span>
            </button>
            <button
              type="button"
              onClick={() => setScope('tags')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                scope === 'tags'
                  ? 'bg-violet-500/20 text-violet-100 ring-1 ring-violet-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Hash className="h-3 w-3" />
              <span>Tags</span>
            </button>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {semanticLoading
              ? 'Analyzing semantics...'
              : `${flatResults.length} results${usingSemantic ? ' · semantic' : ''}`}
          </span>
        </div>

        <div className="nebula-scroll overflow-y-auto p-2.5">
          {flatResults.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              {scope === 'semantic' && !query.trim()
                ? 'Type a natural-language question like "What have I learned about building businesses?"'
                : `No celestial nodes or galaxies match "${query}".`}
            </div>
          ) : (
            <ul className="space-y-1">
              {flatResults.map((item, idx) => {
                const isSelected = idx === activeIndex;
                if (item.kind === 'galaxy') {
                  const g = item.galaxy;
                  return (
                    <li key={`gal-${g.id}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectGalaxy(g.id);
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-slate-800/85 ring-1 ring-sky-400/40'
                            : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Orbit className="h-4 w-4 shrink-0" style={{ color: g.palette.rim }} />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-100">
                              {g.name} Galaxy
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {g.description}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[9px] text-sky-300 uppercase">
                          Enter Galaxy
                        </span>
                      </button>
                    </li>
                  );
                }

                const n = item.node;
                const gal = galaxyMap.get(n.category);
                const typeMeta = NODE_TYPE_META[n.nodeType];
                const isSem = item.kind === 'semantic-node';
                return (
                  <li key={`node-${n.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNode(n);
                        onClose();
                      }}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'bg-slate-800/85 ring-1 ring-sky-400/40'
                          : 'hover:bg-slate-900/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: typeMeta.color }}
                          />
                          <p className="truncate text-xs font-medium text-slate-100">
                            {n.title}
                          </p>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                          {n.description}
                        </p>
                        {isSem && item.reasons.length > 0 ? (
                          <p className="mt-1 font-mono text-[9px] text-amber-300/90">
                            {item.relevance}% match · {item.reasons[0]}
                          </p>
                        ) : (
                          n.tags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {n.tags.slice(0, 4).map((t) => (
                                <span
                                  key={t}
                                  className="rounded bg-slate-900/80 px-1.5 py-0.2 font-mono text-[9px] text-slate-400"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${typeMeta.badgeClass}`}
                        >
                          {n.nodeType}
                        </span>
                        <span className="font-mono text-[9px] text-slate-400">
                          {gal?.name ?? n.category}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-400/10 px-4 py-2 font-mono text-[10px] text-slate-500">
          <span>↑↓ Navigate · Enter Fly to target</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
