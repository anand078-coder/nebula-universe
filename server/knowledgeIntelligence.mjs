/**
 * Server-side Knowledge Intelligence engine for NEBULA (Phase 08).
 * Implements semantic natural-language search, non-destructive connection suggestions,
 * multi-level summarization (node, galaxy, project, cluster), knowledge gap analysis,
 * duplicate detection, and cross-interest discovery strictly grounded in stored data.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'about', 'for', 'with', 'to', 'of', 'in', 'on', 'and', 'or',
  'my', 'me', 'i', 'we', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has',
  'had', 'do', 'does', 'did', 'what', 'which', 'who', 'where', 'when', 'why', 'how',
  'find', 'show', 'tell', 'give', 'summarize', 'summary', 'explain', 'related',
  'similar', 'between', 'exist', 'learned', 'learn', 'forgotten', 'forget', 'explore',
  'worked', 'all', 'some', 'any', 'this', 'that', 'these', 'those', 'from', 'into',
]);

// Concept & domain synonym clusters so natural-language queries match differently worded notes
const CONCEPT_GROUPS = [
  ['business', 'businesses', 'startup', 'startups', 'company', 'companies', 'venture', 'ventures', 'enterprise', 'saas', 'pricing', 'revenue', 'economics', 'retention', 'cohort', 'market', 'gtm', 'customer', 'customers', 'strategy', 'moat', 'moats', 'flywheel', 'ecosystem', 'capital', 'organization', 'product', 'growth'],
  ['build', 'building', 'create', 'creating', 'design', 'designing', 'architect', 'architecture', 'develop', 'developing', 'engine', 'system', 'systems', 'protocol', 'platform', 'initiative', 'project'],
  ['cinema', 'cinematography', 'film', 'lighting', 'light', 'chiaroscuro', 'shadow', 'color', 'colour', 'palette', 'palettes', 'visual', 'aesthetics', 'cartography', 'camera', 'lens'],
  ['graphics', 'shader', 'shaders', 'glsl', 'wgsl', 'webgl', 'webgpu', 'threejs', 'rendering', 'render', 'particle', 'particles', 'point', 'nebula', '3d', 'spatial', 'gpu'],
  ['math', 'mathematics', 'geometry', 'geometric', 'riemannian', 'manifold', 'manifolds', 'curvature', 'fisher', 'metric', 'metrics', 'statistics', 'statistical', 'probability', 'graph', 'graphs', 'spectral', 'category'],
  ['mind', 'mindfulness', 'psychology', 'philosophy', 'epistemology', 'thinking', 'thought', 'thoughts', 'cognition', 'cognitive', 'attention', 'awareness', 'meditation', 'vipassana', 'stoic', 'focus', 'silence'],
  ['distributed', 'sync', 'synchronization', 'crdt', 'offline', 'local', 'storage', 'raft', 'consensus', 'wal', 'database', 'databases', 'replication'],
  ['ai', 'intelligence', 'llm', 'quantization', 'vector', 'vectors', 'hnsw', 'search', 'indexing', 'semantic'],
  ['astro', 'astronomy', 'astrophysics', 'cosmology', 'cosmos', 'universe', 'galaxy', 'galaxies', 'star', 'stars', 'orbit', 'orbits', 'orbital', 'sky', 'milky', 'atacama'],
  ['art', 'music', 'piano', 'audio', 'ambient', 'tape', 'harmonic', 'sound', 'creative', 'creativity'],
  ['health', 'longevity', 'sleep', 'circadian', 'vo2', 'fitness', 'habits', 'life', 'routine', 'compass'],
  ['reading', 'books', 'library', 'notes', 'marginalia', 'archive', 'quotes', 'knowledge', 'pkm'],
];

const TOKEN_TO_CONCEPTS = new Map();
CONCEPT_GROUPS.forEach((group, groupIndex) => {
  for (const term of group) {
    const existing = TOKEN_TO_CONCEPTS.get(term) || [];
    existing.push(groupIndex);
    TOKEN_TO_CONCEPTS.set(term, existing);
  }
});

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemToken(token) {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

function extractTokens(text) {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map(stemToken);
}

function expandConceptIds(rawText) {
  const words = normalize(rawText).split(' ').filter(Boolean);
  const conceptSet = new Set();
  for (const w of words) {
    const stemmed = stemToken(w);
    const direct = TOKEN_TO_CONCEPTS.get(w);
    const stemMatch = TOKEN_TO_CONCEPTS.get(stemmed);
    if (direct) direct.forEach((c) => conceptSet.add(c));
    if (stemMatch) stemMatch.forEach((c) => conceptSet.add(c));
  }
  return conceptSet;
}

function getGalaxyName(galaxies, categoryId) {
  return galaxies.find((g) => g.id === categoryId)?.name ?? categoryId;
}

/**
 * Semantic search using stemmed token overlap, TF-IDF weighting,
 * concept-cluster expansion, and graph-neighbor context.
 */
export function semanticSearchNodes(query, nodes, connections, galaxies, limit = 10) {
  const qNorm = normalize(query);
  if (!qNorm) return [];

  const qTokens = extractTokens(query);
  const qConcepts = expandConceptIds(query);

  // Document frequency across nodes
  const docFreq = new Map();
  const nodeTokenSets = new Map();
  const nodeConceptSets = new Map();

  for (const node of nodes) {
    const galName = getGalaxyName(galaxies, node.category);
    const fullText = `${node.title} ${node.description} ${node.tags.join(' ')} ${galName} ${node.nodeType}`;
    const tokens = new Set(extractTokens(fullText));
    nodeTokenSets.set(node.id, tokens);
    nodeConceptSets.set(node.id, expandConceptIds(fullText));

    for (const tok of tokens) {
      docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
    }
  }

  const totalDocs = Math.max(nodes.length, 1);
  const rawScores = new Map();
  const matchReasons = new Map();

  for (const node of nodes) {
    const tokens = nodeTokenSets.get(node.id);
    const concepts = nodeConceptSets.get(node.id);
    const titleNorm = normalize(node.title);
    const galName = getGalaxyName(galaxies, node.category);
    let score = 0;
    const reasons = [];

    if (titleNorm.includes(qNorm)) {
      score += 18;
      reasons.push('Exact title phrase');
    }

    // Weighted TF-IDF token matches
    const matchedKeywords = [];
    for (const qt of qTokens) {
      if (tokens.has(qt)) {
        const idf = Math.log(1 + totalDocs / (1 + (docFreq.get(qt) || 0)));
        const inTitle = extractTokens(node.title).includes(qt);
        score += (inTitle ? 4.2 : 2.2) * idf;
        matchedKeywords.push(qt);
      }
    }
    if (matchedKeywords.length > 0) {
      reasons.push(`Keywords: ${Array.from(new Set(matchedKeywords)).slice(0, 3).join(', ')}`);
    }

    // Concept cluster semantic matches (captures differently worded domain concepts)
    let conceptHits = 0;
    const matchedDomainTerms = [];
    for (const cid of qConcepts) {
      if (concepts.has(cid)) {
        conceptHits += 1;
        const sharedSample = CONCEPT_GROUPS[cid].find((term) =>
          normalize(`${node.title} ${node.description} ${node.tags.join(' ')} ${galName}`).includes(term),
        );
        if (sharedSample) matchedDomainTerms.push(sharedSample);
      }
    }
    if (conceptHits > 0) {
      score += conceptHits * 4.8;
      reasons.push(
        matchedDomainTerms.length > 0
          ? `Semantic concepts: ${Array.from(new Set(matchedDomainTerms)).slice(0, 3).join(', ')}`
          : `Semantic domain match (${galName})`,
      );
    }

    if (score > 0) {
      score += node.importance * 0.25;
      rawScores.set(node.id, score);
      matchReasons.set(node.id, reasons);
    }
  }

  // Light 1-hop graph propagation so directly linked nodes surface as context
  const boostedScores = new Map(rawScores);
  for (const conn of connections) {
    const sScore = rawScores.get(conn.sourceId) || 0;
    const tScore = rawScores.get(conn.targetId) || 0;
    if (sScore >= 5 && tScore === 0) {
      boostedScores.set(conn.targetId, sScore * 0.36);
      const srcNode = nodes.find((n) => n.id === conn.sourceId);
      if (srcNode) {
        matchReasons.set(conn.targetId, [`Connected via ${conn.relationshipType} "${srcNode.title}"`]);
      }
    } else if (tScore >= 5 && sScore === 0) {
      boostedScores.set(conn.sourceId, tScore * 0.36);
      const dstNode = nodes.find((n) => n.id === conn.targetId);
      if (dstNode) {
        matchReasons.set(conn.sourceId, [`Connected via ${conn.relationshipType} "${dstNode.title}"`]);
      }
    }
  }

  const maxScore = Math.max(1, ...boostedScores.values());

  return nodes
    .filter((n) => (boostedScores.get(n.id) || 0) > 1.2)
    .map((n) => {
      const score = boostedScores.get(n.id) || 0;
      const relevance = Math.min(99, Math.max(18, Math.round((score / maxScore) * 98)));
      return {
        node: n,
        score,
        relevance,
        reasons: matchReasons.get(n.id) || ['Contextual match'],
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Analyzes unconnected node pairs and suggests meaningful relationships (never auto-creates).
 */
export function generateConnectionSuggestions(nodes, connections, galaxies, limit = 8) {
  const linkedPairs = new Set();
  for (const c of connections) {
    linkedPairs.add(`${c.sourceId}::${c.targetId}`);
    linkedPairs.add(`${c.targetId}::${c.sourceId}`);
  }

  const nodeFeatures = nodes.map((n) => {
    const galName = getGalaxyName(galaxies, n.category);
    const full = `${n.title} ${n.description} ${n.tags.join(' ')} ${galName}`;
    return {
      node: n,
      tokens: new Set(extractTokens(full)),
      concepts: expandConceptIds(full),
      tags: new Set(n.tags.map((t) => t.toLowerCase())),
    };
  });

  const suggestions = [];

  for (let i = 0; i < nodeFeatures.length; i++) {
    for (let j = i + 1; j < nodeFeatures.length; j++) {
      const a = nodeFeatures[i];
      const b = nodeFeatures[j];
      if (linkedPairs.has(`${a.node.id}::${b.node.id}`)) continue;

      const sharedTags = [...a.tags].filter((t) => b.tags.has(t));
      const sharedTokens = [...a.tokens].filter((t) => b.tokens.has(t));
      const sharedConcepts = [...a.concepts].filter((c) => b.concepts.has(c));

      if (sharedTags.length === 0 && sharedTokens.length < 2 && sharedConcepts.length === 0) {
        continue;
      }

      const isCrossGalaxy = a.node.category !== b.node.category;
      const score =
        sharedTags.length * 4.5 +
        sharedTokens.length * 1.8 +
        sharedConcepts.length * 2.2 +
        (isCrossGalaxy ? 1.6 : 0);

      if (score < 4.0) continue;

      // Infer direction & relationship type
      let source = a.node;
      let target = b.node;
      let relationshipType = 'Related to';

      if (a.node.nodeType === 'Project' && (b.node.nodeType === 'Knowledge' || b.node.nodeType === 'Research' || b.node.nodeType === 'Idea')) {
        source = a.node;
        target = b.node;
        relationshipType = b.node.nodeType === 'Idea' ? 'Developed from' : 'Depends on';
      } else if (b.node.nodeType === 'Project' && (a.node.nodeType === 'Knowledge' || a.node.nodeType === 'Research' || a.node.nodeType === 'Idea')) {
        source = b.node;
        target = a.node;
        relationshipType = a.node.nodeType === 'Idea' ? 'Developed from' : 'Depends on';
      } else if (a.node.nodeType === 'Research' && b.node.nodeType === 'Experience') {
        source = a.node;
        target = b.node;
        relationshipType = 'Inspired by';
      } else if (b.node.nodeType === 'Research' && a.node.nodeType === 'Experience') {
        source = b.node;
        target = a.node;
        relationshipType = 'Inspired by';
      } else if (a.node.nodeType === 'Resource' || b.node.nodeType === 'Resource') {
        source = a.node.nodeType === 'Resource' ? b.node : a.node;
        target = a.node.nodeType === 'Resource' ? a.node : b.node;
        relationshipType = 'References';
      }

      const reasonParts = [];
      if (sharedTags.length > 0) {
        reasonParts.push(`Shared tags: ${sharedTags.map((t) => `#${t}`).join(', ')}`);
      }
      if (sharedTokens.length > 0) {
        reasonParts.push(`Common concepts: ${sharedTokens.slice(0, 3).join(', ')}`);
      }
      if (isCrossGalaxy) {
        reasonParts.push(
          `Cross-galaxy bridge (${getGalaxyName(galaxies, source.category)} → ${getGalaxyName(galaxies, target.category)})`,
        );
      }

      suggestions.push({
        id: `sug-${source.id}-${target.id}`,
        sourceId: source.id,
        targetId: target.id,
        sourceTitle: source.title,
        targetTitle: target.title,
        sourceCategory: getGalaxyName(galaxies, source.category),
        targetCategory: getGalaxyName(galaxies, target.category),
        relationshipType,
        confidence: Math.min(96, Math.round(52 + score * 4.5)),
        reason: reasonParts.join(' · '),
        isCrossGalaxy,
        score,
      });
    }
  }

  return suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...rest }) => rest);
}

/**
 * Generates grounded summaries for nodes, galaxies, projects, and connected clusters.
 */
export function buildKnowledgeSummaries(nodes, connections, galaxies) {
  const connDegree = new Map();
  const adj = new Map();
  for (const n of nodes) {
    connDegree.set(n.id, 0);
    adj.set(n.id, new Set());
  }
  for (const c of connections) {
    connDegree.set(c.sourceId, (connDegree.get(c.sourceId) || 0) + 1);
    connDegree.set(c.targetId, (connDegree.get(c.targetId) || 0) + 1);
    adj.get(c.sourceId)?.add(c.targetId);
    adj.get(c.targetId)?.add(c.sourceId);
  }

  // Galaxy summaries
  const galaxySummaries = galaxies.map((g) => {
    const gNodes = nodes.filter((n) => n.category === g.id);
    const typeCounts = new Map();
    const tagCounts = new Map();
    for (const n of gNodes) {
      typeCounts.set(n.nodeType, (typeCounts.get(n.nodeType) || 0) + 1);
      for (const t of n.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
    const topTypes = [...typeCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([t, c]) => `${c} ${t}`);
    const topTags = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([t]) => `#${t}`);
    const pillars = gNodes.filter((n) => n.importance >= 4).map((n) => n.title);

    const gNodeIds = new Set(gNodes.map((n) => n.id));
    const internalLinks = connections.filter(
      (c) => gNodeIds.has(c.sourceId) && gNodeIds.has(c.targetId),
    ).length;
    const crossLinks = connections.filter(
      (c) =>
        (gNodeIds.has(c.sourceId) && !gNodeIds.has(c.targetId)) ||
        (!gNodeIds.has(c.sourceId) && gNodeIds.has(c.targetId)),
    ).length;

    return {
      galaxyId: g.id,
      name: g.name,
      designation: g.designation,
      nodeCount: gNodes.length,
      internalLinks,
      crossLinks,
      topTags,
      summary:
        gNodes.length === 0
          ? `${g.name} currently contains 0 nodes.`
          : `${g.name} holds ${gNodes.length} node(s) (${topTypes.join(', ')}), ${internalLinks} internal link(s), and ${crossLinks} cross-galaxy bridge(s). Key anchors: ${pillars.slice(0, 2).join(', ') || gNodes[0].title}.`,
      nodeIds: gNodes.map((n) => n.id),
    };
  });

  // Project summaries
  const projectSummaries = nodes
    .filter((n) => n.nodeType === 'Project')
    .map((proj) => {
      const rels = connections.filter(
        (c) => c.sourceId === proj.id || c.targetId === proj.id,
      );
      const neighborNodes = rels
        .map((c) => {
          const otherId = c.sourceId === proj.id ? c.targetId : c.sourceId;
          const other = nodes.find((n) => n.id === otherId);
          return other ? { node: other, rel: c.relationshipType } : null;
        })
        .filter(Boolean);

      return {
        nodeId: proj.id,
        title: proj.title,
        category: getGalaxyName(galaxies, proj.category),
        connectionCount: rels.length,
        connectedTitles: neighborNodes.map((x) => `${x.node.title} (${x.rel})`),
        summary: `${proj.description} Linked to ${rels.length} node(s)${neighborNodes.length > 0 ? `: ${neighborNodes.slice(0, 3).map((x) => x.node.title).join(', ')}` : ''}.`,
        connectionIds: rels.map((c) => c.id),
      };
    });

  // Connected knowledge clusters (connected components with >= 2 nodes)
  const visited = new Set();
  const clusterSummaries = [];
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    const queue = [n.id];
    const componentIds = [];
    visited.add(n.id);

    while (queue.length > 0) {
      const curr = queue.shift();
      componentIds.push(curr);
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    if (componentIds.length >= 2) {
      const compNodes = componentIds
        .map((id) => nodes.find((item) => item.id === id))
        .filter(Boolean);
      const compSet = new Set(componentIds);
      const compConnIds = connections
        .filter((c) => compSet.has(c.sourceId) && compSet.has(c.targetId))
        .map((c) => c.id);
      const involvedGalaxies = Array.from(
        new Set(compNodes.map((cn) => getGalaxyName(galaxies, cn.category))),
      );
      const hub = [...compNodes].sort(
        (a, b) => (connDegree.get(b.id) || 0) - (connDegree.get(a.id) || 0),
      )[0];

      clusterSummaries.push({
        id: `cluster-${hub.id}`,
        title: `${hub.title} Cluster`,
        size: compNodes.length,
        galaxies: involvedGalaxies,
        hubNodeId: hub.id,
        nodeIds: componentIds,
        connectionIds: compConnIds,
        summary: `Connected cluster of ${compNodes.length} nodes spanning ${involvedGalaxies.join(', ')}, anchored by "${hub.title}" (${compConnIds.length} pathways).`,
      });
    }
  }

  clusterSummaries.sort((a, b) => b.size - a.size);

  return {
    galaxySummaries,
    projectSummaries,
    clusterSummaries: clusterSummaries.slice(0, 6),
  };
}

/**
 * Identifies incomplete, isolated, or under-documented knowledge gaps.
 */
export function detectKnowledgeGaps(nodes, connections, galaxies) {
  const connCounts = new Map();
  for (const c of connections) {
    connCounts.set(c.sourceId, (connCounts.get(c.sourceId) || 0) + 1);
    connCounts.set(c.targetId, (connCounts.get(c.targetId) || 0) + 1);
  }

  const gaps = [];

  // 1. Isolated or sparse nodes
  for (const n of nodes) {
    const links = connCounts.get(n.id) || 0;
    const descLen = n.description.trim().length;
    const issues = [];
    if (links === 0) issues.push('0 neural connections');
    if (descLen < 55) issues.push('brief description');
    if (n.tags.length === 0) issues.push('no tags');
    if ((n.attachments?.length || 0) === 0 && n.nodeType === 'Research') {
      issues.push('Research node without PDF/link attachments');
    }

    if (issues.length > 0) {
      gaps.push({
        id: `gap-node-${n.id}`,
        kind: links === 0 ? 'Isolated Node' : 'Incomplete Details',
        title: n.title,
        galaxyName: getGalaxyName(galaxies, n.category),
        nodeId: n.id,
        galaxyId: n.category,
        detail: `${n.nodeType} in ${getGalaxyName(galaxies, n.category)} has ${issues.join(', ')}.`,
        suggestion:
          links === 0
            ? `Connect "${n.title}" to related concepts or add supporting research notes.`
            : `Enrich "${n.title}" with deeper notes, tags, or reference attachments.`,
        severity: links === 0 ? 3 : 2,
      });
    }
  }

  // 2. Galaxy-level type / balance gaps
  for (const g of galaxies) {
    const gNodes = nodes.filter((n) => n.category === g.id);
    if (gNodes.length < 3) {
      gaps.push({
        id: `gap-gal-sparse-${g.id}`,
        kind: 'Sparse Galaxy',
        title: `${g.name} Galaxy`,
        galaxyName: g.name,
        galaxyId: g.id,
        detail: `Contains only ${gNodes.length} node(s).`,
        suggestion: `Explore foundational ${g.name} topics and add core Knowledge or Research nodes.`,
        severity: 3,
      });
      continue;
    }

    const hasResearch = gNodes.some((n) => n.nodeType === 'Research' || n.nodeType === 'Resource');
    if (!hasResearch) {
      gaps.push({
        id: `gap-gal-res-${g.id}`,
        kind: 'Missing Evidence Layer',
        title: `${g.name} lacks Research/Resource anchors`,
        galaxyName: g.name,
        galaxyId: g.id,
        detail: `${g.name} has ${gNodes.length} nodes but no Research or Resource reference nodes.`,
        suggestion: `Add a reference paper, book, or empirical resource inside ${g.name}.`,
        severity: 1,
      });
    }
  }

  return gaps.sort((a, b) => b.severity - a.severity).slice(0, 10);
}

function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[m][n];
}

/**
 * Detects potentially duplicate nodes and suggests merging (never merges automatically).
 */
export function detectDuplicateNodes(nodes, galaxies) {
  const duplicates = [];

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];

      const normA = normalize(a.title);
      const normB = normalize(b.title);
      if (!normA || !normB) continue;

      const maxLen = Math.max(normA.length, normB.length);
      const editSim = 1 - levenshteinDistance(normA, normB) / Math.max(1, maxLen);

      const tokA = new Set(extractTokens(a.title));
      const tokB = new Set(extractTokens(b.title));
      const inter = [...tokA].filter((t) => tokB.has(t));
      const unionSize = new Set([...tokA, ...tokB]).size;
      const jaccardTitle = unionSize > 0 ? inter.length / unionSize : 0;

      const contains = normA.includes(normB) || normB.includes(normA);
      const tagOverlap = a.tags.filter((t) => b.tags.includes(t));

      const score = Math.max(
        editSim,
        jaccardTitle * 0.92 + (contains ? 0.18 : 0) + Math.min(0.15, tagOverlap.length * 0.06),
      );

      if (score >= 0.56 || (contains && Math.min(normA.length, normB.length) >= 4)) {
        const primary = a.importance >= b.importance ? a : b;
        const secondary = primary.id === a.id ? b : a;
        duplicates.push({
          id: `dup-${primary.id}-${secondary.id}`,
          primaryNode: primary,
          duplicateNode: secondary,
          primaryGalaxy: getGalaxyName(galaxies, primary.category),
          duplicateGalaxy: getGalaxyName(galaxies, secondary.category),
          similarityPct: Math.min(99, Math.round(score * 100)),
          reason:
            normA === normB
              ? 'Identical normalized titles'
              : contains
                ? 'One title is contained inside the other'
                : `High title & keyword overlap (${inter.join(', ') || 'similar phrasing'})`,
        });
      }
    }
  }

  return duplicates.sort((a, b) => b.similarityPct - a.similarityPct).slice(0, 8);
}

/**
 * Answers high-level Phase 08 AI discovery queries strictly from the database.
 */
export function runDiscoveryQuery(kind, nodes, connections, galaxies) {
  if (kind === 'cross-interests') {
    const crossEdges = [];
    const bridgeCount = new Map();
    for (const c of connections) {
      const s = nodes.find((n) => n.id === c.sourceId);
      const t = nodes.find((n) => n.id === c.targetId);
      if (!s || !t || s.category === t.category) continue;
      const pairKey = [getGalaxyName(galaxies, s.category), getGalaxyName(galaxies, t.category)]
        .sort()
        .join(' ↔ ');
      bridgeCount.set(pairKey, (bridgeCount.get(pairKey) || 0) + 1);
      crossEdges.push({ conn: c, s, t });
    }

    if (crossEdges.length === 0) {
      return {
        reply: 'No cross-galaxy connections exist yet between your domains. Try linking related nodes across galaxies.',
        referencedNodeIds: [],
        highlightConnectionIds: [],
      };
    }

    const topBridges = [...bridgeCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([pair, count]) => `• ${pair} (${count} pathway${count === 1 ? '' : 's'})`);
    const sampleLinks = crossEdges
      .slice(0, 4)
      .map(
        ({ conn, s, t }) =>
          `• ${s.title} (${getGalaxyName(galaxies, s.category)}) —[${conn.relationshipType}]→ ${t.title} (${getGalaxyName(galaxies, t.category)})`,
      );

    const refIds = Array.from(
      new Set(crossEdges.slice(0, 6).flatMap(({ s, t }) => [s.id, t.id])),
    );

    return {
      reply: `Your interests connect across ${bridgeCount.size} cross-galaxy domain pair(s):\n${topBridges.join('\n')}\n\nNotable bridges:\n${sampleLinks.join('\n')}`,
      referencedNodeIds: refIds,
      highlightConnectionIds: crossEdges.map((e) => e.conn.id),
    };
  }

  if (kind === 'shared-projects') {
    const projects = nodes.filter((n) => n.nodeType === 'Project');
    if (projects.length < 2) {
      return {
        reply: `You currently have ${projects.length} Project node(s), so cross-project idea comparisons need at least 2 projects.`,
        referencedNodeIds: projects.map((p) => p.id),
        highlightConnectionIds: [],
      };
    }

    const sharedMatches = [];
    for (let i = 0; i < projects.length; i++) {
      for (let j = i + 1; j < projects.length; j++) {
        const a = projects[i];
        const b = projects[j];
        const tokA = new Set(extractTokens(`${a.title} ${a.description} ${a.tags.join(' ')}`));
        const tokB = new Set(extractTokens(`${b.title} ${b.description} ${b.tags.join(' ')}`));
        const conA = expandConceptIds(`${a.title} ${a.description} ${a.tags.join(' ')}`);
        const conB = expandConceptIds(`${b.title} ${b.description} ${b.tags.join(' ')}`);

        const sharedToks = [...tokA].filter((t) => tokB.has(t));
        const sharedCons = [...conA].filter((c) => conB.has(c));

        // Also check shared directly connected neighbors
        const neighborsA = new Set(
          connections
            .filter((c) => c.sourceId === a.id || c.targetId === a.id)
            .map((c) => (c.sourceId === a.id ? c.targetId : c.sourceId)),
        );
        const neighborsB = new Set(
          connections
            .filter((c) => c.sourceId === b.id || c.targetId === b.id)
            .map((c) => (c.sourceId === b.id ? c.targetId : c.sourceId)),
        );
        const sharedNeighborIds = [...neighborsA].filter((id) => neighborsB.has(id));

        const score = sharedToks.length * 2 + sharedCons.length * 3 + sharedNeighborIds.length * 5;
        if (score >= 3) {
          sharedMatches.push({
            a,
            b,
            sharedToks,
            sharedNeighborIds,
            score,
          });
        }
      }
    }

    sharedMatches.sort((x, y) => y.score - x.score);
    if (sharedMatches.length === 0) {
      return {
        reply: 'Your existing projects currently explore distinct themes without strong shared keywords or connected ideas.',
        referencedNodeIds: projects.map((p) => p.id),
        highlightConnectionIds: [],
      };
    }

    const top = sharedMatches.slice(0, 4);
    const lines = top.map(({ a, b, sharedToks, sharedNeighborIds }) => {
      const reasons = [];
      if (sharedNeighborIds.length > 0) {
        const names = sharedNeighborIds
          .map((id) => nodes.find((n) => n.id === id)?.title)
          .filter(Boolean);
        reasons.push(`shared linked node(s): ${names.join(', ')}`);
      }
      if (sharedToks.length > 0) {
        reasons.push(`shared concepts: ${sharedToks.slice(0, 3).join(', ')}`);
      }
      return `• "${a.title}" (${getGalaxyName(galaxies, a.category)}) & "${b.title}" (${getGalaxyName(galaxies, b.category)}) — ${reasons.join('; ')}`;
    });

    const refIds = Array.from(new Set(top.flatMap((m) => [m.a.id, m.b.id, ...m.sharedNeighborIds])));
    const connIds = connections
      .filter((c) => refIds.includes(c.sourceId) && refIds.includes(c.targetId))
      .map((c) => c.id);

    return {
      reply: `Projects sharing similar ideas or linked foundations:\n${lines.join('\n')}`,
      referencedNodeIds: refIds,
      highlightConnectionIds: connIds,
    };
  }

  // 'forgotten' -> oldest updatedAt & sparse connections
  const connCounts = new Map();
  for (const c of connections) {
    connCounts.set(c.sourceId, (connCounts.get(c.sourceId) || 0) + 1);
    connCounts.set(c.targetId, (connCounts.get(c.targetId) || 0) + 1);
  }

  const stale = [...nodes]
    .sort((a, b) => {
      const linkDiff = (connCounts.get(a.id) || 0) - (connCounts.get(b.id) || 0);
      if (linkDiff !== 0) return linkDiff;
      return a.updatedAt.localeCompare(b.updatedAt);
    })
    .slice(0, 5);

  const lines = stale.map(
    (n) =>
      `• ${n.title} (${getGalaxyName(galaxies, n.category)} · ${n.nodeType}, updated ${n.updatedAt}, ${connCounts.get(n.id) || 0} link(s))`,
  );

  return {
    reply: `Topics you may have forgotten to revisit (oldest updates & sparsest links):\n${lines.join('\n')}`,
    referencedNodeIds: stale.map((n) => n.id),
    highlightConnectionIds: connections
      .filter((c) => stale.some((s) => s.id === c.sourceId || s.id === c.targetId))
      .map((c) => c.id),
  };
}

export function buildFullIntelligenceReport({ nodes = [], connections = [], galaxies = [] }) {
  return {
    connectionSuggestions: generateConnectionSuggestions(nodes, connections, galaxies, 8),
    summaries: buildKnowledgeSummaries(nodes, connections, galaxies),
    knowledgeGaps: detectKnowledgeGaps(nodes, connections, galaxies),
    duplicatePairs: detectDuplicateNodes(nodes, galaxies),
  };
}
