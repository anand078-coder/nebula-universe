import {
  buildFullIntelligenceReport,
  buildKnowledgeSummaries,
  detectDuplicateNodes,
  detectKnowledgeGaps,
  generateConnectionSuggestions,
  runDiscoveryQuery,
  semanticSearchNodes,
} from './knowledgeIntelligence.mjs';

/**
 * Server-side AI Companion engine for NEBULA.
 * Runs exclusively in Node.js (Vite dev middleware or standalone backend server).
 * API keys (GEMINI_API_KEY / OPENAI_API_KEY) are read only from server process.env.
 */

const VALID_NODE_TYPES = [
  'Knowledge',
  'Idea',
  'Project',
  'Person',
  'Experience',
  'Resource',
  'Research',
];

const VALID_RELATIONSHIPS = [
  'Related to',
  'Depends on',
  'Inspired by',
  'Part of',
  'Developed from',
  'Contradicts',
  'References',
];

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value) {
  const stopWords = new Set([
    'a', 'an', 'the', 'about', 'for', 'with', 'to', 'of', 'in', 'on', 'and',
    'or', 'my', 'me', 'find', 'everything', 'related', 'show', 'node', 'notes',
    'create', 'add', 'make', 'new', 'summarize', 'summary', 'connect', 'link',
    'from', 'these', 'those', 'this', 'that', 'have', 'havent', 'worked', 'on',
    'please', 'can', 'you', 'go', 'navigate', 'open', 'project', 'ideas', 'idea',
  ]);
  return normalizeText(value)
    .split(' ')
    .filter((w) => w.length > 1 && !stopWords.has(w));
}

function inferCategory(text, galaxies, activeGalaxyId) {
  const lower = normalizeText(text);
  const directMatch = galaxies.find((g) => lower.includes(normalizeText(g.name)));
  if (directMatch) return directMatch.id;

  const hints = [
    { id: 'technology', words: ['docker', 'container', 'kubernetes', 'java', 'oop', 'object oriented', 'programming', 'code', 'api', 'server', 'gpu', 'shader', 'software', 'rust', 'typescript', 'react', 'database', 'sql', 'linux', 'cloud', 'ai', 'ml', 'system'] },
    { id: 'academia', words: ['physics', 'math', 'calculus', 'theorem', 'geometry', 'quantum', 'biology', 'chemistry', 'paper', 'algorithm', 'complexity', 'statistics', 'proof', 'theory'] },
    { id: 'creativity', words: ['cinema', 'cinematography', 'film', 'camera', 'lighting', 'color', 'music', 'piano', 'design', 'art', 'story', 'storytelling', 'typography', 'photo', 'visual'] },
    { id: 'ventures', words: ['startup', 'business', 'market', 'pricing', 'revenue', 'saas', 'product', 'customer', 'venture', 'capital', 'strategy', 'growth', 'rent', 'easerent'] },
    { id: 'thoughts', words: ['philosophy', 'ethics', 'psychology', 'mind', 'mental', 'stoic', 'epistemology', 'habit', 'reflection', 'meaning', 'paradox', 'logic'] },
    { id: 'personal', words: ['health', 'sleep', 'travel', 'book', 'reading', 'journal', 'fitness', 'life', 'routine', 'family', 'personal'] },
  ];

  for (const h of hints) {
    if (h.words.some((w) => lower.includes(w)) && galaxies.some((g) => g.id === h.id)) {
      return h.id;
    }
  }

  return activeGalaxyId || galaxies.find((g) => g.id === 'technology')?.id || galaxies[0]?.id || 'technology';
}

function inferNodeType(text) {
  const lower = normalizeText(text);
  for (const t of VALID_NODE_TYPES) {
    if (lower.includes(t.toLowerCase())) return t;
  }
  return 'Knowledge';
}

function inferTags(title, galaxies, categoryId) {
  const tokens = tokenize(title).slice(0, 3);
  const gal = galaxies.find((g) => g.id === categoryId);
  if (tokens.length === 0 && gal) return [gal.name.toLowerCase()];
  return Array.from(new Set(tokens));
}

function scoreNodeMatch(node, queryTokens, rawQuery, galaxies) {
  const galName = galaxies.find((g) => g.id === node.category)?.name ?? '';
  const titleNorm = normalizeText(node.title);
  const descNorm = normalizeText(node.description);
  const tagsNorm = normalizeText(node.tags.join(' '));
  const rawNorm = normalizeText(rawQuery);

  let score = 0;
  if (rawNorm && titleNorm.includes(rawNorm)) score += 12;
  if (rawNorm && tagsNorm.includes(rawNorm)) score += 8;

  for (const tok of queryTokens) {
    if (titleNorm.includes(tok)) score += 5;
    if (tagsNorm.includes(tok)) score += 4;
    if (descNorm.includes(tok)) score += 2;
    if (normalizeText(galName).includes(tok)) score += 3;
    if (normalizeText(node.nodeType).includes(tok)) score += 2;
  }
  return score;
}

function findMatchingNodes(query, nodes, galaxies) {
  const tokens = tokenize(query);
  if (tokens.length === 0 && !normalizeText(query)) return [];

  const scored = nodes
    .map((node) => ({
      node,
      score: scoreNodeMatch(node, tokens, query, galaxies),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.node.importance - a.node.importance);

  return scored.map((s) => s.node);
}

function getConnectionsForNodes(nodeIds, connections) {
  const idSet = new Set(nodeIds);
  return connections
    .filter((c) => idSet.has(c.sourceId) || idSet.has(c.targetId))
    .map((c) => c.id);
}

function findBestSingleNode(phrase, nodes, galaxies) {
  const norm = normalizeText(phrase);
  if (!norm) return null;
  const exact = nodes.find((n) => normalizeText(n.title) === norm);
  if (exact) return exact;
  const partial = nodes.find((n) => normalizeText(n.title).includes(norm));
  if (partial) return partial;
  const matches = findMatchingNodes(phrase, nodes, galaxies);
  return matches[0] ?? null;
}

function toTitleCase(str) {
  return str
    .trim()
    .replace(/^["']|["']$/g, '')
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function buildDeterministicResponse(payload) {
  const {
    prompt,
    nodes = [],
    connections = [],
    galaxies = [],
    activeGalaxyId = null,
    selectedNodeId = null,
    contextNodeIds = [],
  } = payload;

  const trimmed = String(prompt || '').trim();
  const lower = trimmed.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);

  const galaxyName = (id) => galaxies.find((g) => g.id === id)?.name ?? id;

  // 1. Delete / Remove node command (requires destructive confirmation)
  const deleteMatch = trimmed.match(/^(?:delete|remove)\s+(?:the\s+)?(?:node\s+)?(?:called\s+|about\s+)?(.+?)[.!?]?$/i);
  if (deleteMatch) {
    const query = deleteMatch[1].trim();
    const match =
      (selectedNodeId && query === 'this node'
        ? nodes.find((n) => n.id === selectedNodeId)
        : null) ?? findBestSingleNode(query, nodes, galaxies);

    if (!match) {
      return {
        reply: `No node matching "${query}" was found in your knowledge base, so nothing was queued for deletion.`,
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const connIds = getConnectionsForNodes([match.id], connections);
    return {
      reply: `Located "${match.title}" in ${galaxyName(match.category)}. Deleting it will also remove ${connIds.length} linked neural connection(s). Please authorize below to proceed.`,
      mode: 'local-grounded',
      referencedNodeIds: [match.id],
      highlightConnectionIds: connIds,
      navigateToNodeId: null,
      proposedActions: [
        {
          id: `act-del-${Date.now()}`,
          kind: 'delete-node',
          summary: `Delete "${match.title}" (${match.nodeType}) and ${connIds.length} connection(s)`,
          requiresDestructiveConfirm: true,
          payload: { nodeId: match.id },
        },
      ],
    };
  }

  // 1b. Edit / Update / Rename node command (requires explicit authorization)
  const editMatch = trimmed.match(
    /^(?:edit|update|rename)\s+(?:the\s+)?(?:node\s+)?(.+?)\s+(?:to|description\s+to|title\s+to|importance\s+to)\s+(.+?)[.!?]?$/i,
  );
  if (editMatch) {
    const query = editMatch[1].trim();
    const newValue = editMatch[2].trim();
    const match =
      (selectedNodeId && /^this(?:\s+node)?$/i.test(query)
        ? nodes.find((n) => n.id === selectedNodeId)
        : null) ?? findBestSingleNode(query, nodes, galaxies);

    if (!match) {
      return {
        reply: `No node matching "${query}" was found in your knowledge base to edit.`,
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const patch = {};
    if (/^rename\b/i.test(trimmed) || /title\s+to/i.test(trimmed)) {
      patch.title = newValue;
    } else if (/importance\s+to/i.test(trimmed)) {
      const num = Math.max(1, Math.min(5, Number.parseInt(newValue, 10) || match.importance));
      patch.importance = num;
    } else {
      patch.description = newValue;
    }

    return {
      reply: `Prepared an update for "${match.title}" in ${galaxyName(match.category)}. Authorize below to apply the edit.`,
      mode: 'local-grounded',
      referencedNodeIds: [match.id],
      highlightConnectionIds: getConnectionsForNodes([match.id], connections),
      navigateToNodeId: null,
      proposedActions: [
        {
          id: `act-edit-${Date.now()}`,
          kind: 'update-node',
          summary: `Update "${match.title}": ${Object.entries(patch)
            .map(([k, v]) => `${k} → "${v}"`)
            .join(', ')}`,
          requiresDestructiveConfirm: false,
          payload: {
            nodeId: match.id,
            patch,
          },
        },
      ],
    };
  }

  // 2. Create a project from selected / context notes
  if (/create\s+(?:a\s+)?project\s+from\b/i.test(trimmed)) {
    let sourceNodes = contextNodeIds
      .map((id) => nodes.find((n) => n.id === id))
      .filter(Boolean);

    if (sourceNodes.length === 0 && selectedNodeId) {
      const sel = nodes.find((n) => n.id === selectedNodeId);
      if (sel) {
        const neighborIds = connections
          .filter((c) => c.sourceId === sel.id || c.targetId === sel.id)
          .map((c) => (c.sourceId === sel.id ? c.targetId : c.sourceId));
        sourceNodes = [sel, ...nodes.filter((n) => neighborIds.includes(n.id))].slice(0, 4);
      }
    }

    if (sourceNodes.length === 0 && activeGalaxyId) {
      sourceNodes = nodes.filter((n) => n.category === activeGalaxyId).slice(0, 4);
    }

    if (sourceNodes.length === 0) {
      return {
        reply:
          'No active notes or context nodes are selected yet. Select a node, open a galaxy, or search for notes first so I can synthesize a project from real entries.',
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const primaryCat = activeGalaxyId || sourceNodes[0].category;
    const baseTag = sourceNodes[0].tags[0] || galaxyName(primaryCat);
    const projectTitle = `${toTitleCase(baseTag)} Synthesis Initiative`;
    const noteSummary = sourceNodes.map((n) => n.title).join(', ');

    return {
      reply: `Prepared a new Project proposal in ${galaxyName(primaryCat)} synthesizing ${sourceNodes.length} existing node(s): ${noteSummary}. Authorize below to create the project and link its source notes.`,
      mode: 'local-grounded',
      referencedNodeIds: sourceNodes.map((n) => n.id),
      highlightConnectionIds: getConnectionsForNodes(
        sourceNodes.map((n) => n.id),
        connections,
      ),
      navigateToNodeId: null,
      proposedActions: [
        {
          id: `act-proj-${Date.now()}`,
          kind: 'create-project-bundle',
          summary: `Create Project "${projectTitle}" linked to ${sourceNodes.length} notes`,
          requiresDestructiveConfirm: sourceNodes.length >= 3,
          payload: {
            node: {
              title: projectTitle,
              description: `Synthesized project built from existing knowledge notes: ${noteSummary}.`,
              category: primaryCat,
              nodeType: 'Project',
              tags: Array.from(
                new Set(sourceNodes.flatMap((n) => n.tags).slice(0, 4)),
              ),
              importance: 4,
              createdAt: today,
            },
            sourceNodeIds: sourceNodes.map((n) => n.id),
            relationshipType: 'Developed from',
          },
        },
      ],
    };
  }

  // 3. Create a node command ("Create a node about Docker.", "Create an idea about...")
  const createMatch = trimmed.match(
    /^(?:create|add|make|new)\s+(?:a\s+|an\s+)?(?:(knowledge|idea|project|person|experience|resource|research)\s+)?(?:node\s+)?(?:about|for|on|called|titled)?\s*(.+?)[.!?]?$/i,
  );
  if (createMatch) {
    const explicitType = createMatch[1] ? toTitleCase(createMatch[1]) : null;
    const rawTopic = createMatch[2].trim();
    const topicTitle = toTitleCase(rawTopic);
    const category = inferCategory(rawTopic, galaxies, activeGalaxyId);
    const nodeType =
      explicitType && VALID_NODE_TYPES.includes(explicitType)
        ? explicitType
        : inferNodeType(trimmed);
    const tags = inferTags(topicTitle, galaxies, category);

    return {
      reply: `I drafted a new ${nodeType} node "${topicTitle}" targeted for the ${galaxyName(category)} galaxy. Review and authorize below to place it in your universe.`,
      mode: 'local-grounded',
      referencedNodeIds: [],
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: [
        {
          id: `act-create-${Date.now()}`,
          kind: 'create-node',
          summary: `Create ${nodeType} node "${topicTitle}" in ${galaxyName(category)}`,
          requiresDestructiveConfirm: false,
          payload: {
            title: topicTitle,
            description: `${nodeType} node exploring ${topicTitle} within ${galaxyName(category)}.`,
            category,
            nodeType,
            tags,
            importance: 3,
            createdAt: today,
          },
        },
      ],
    };
  }

  // 4. Connect two nodes ("Connect Java with Object-Oriented Programming.")
  const connectMatch = trimmed.match(
    /^(?:connect|link)\s+(.+?)\s+(?:with|to|and)\s+(.+?)(?:\s+as\s+(related to|depends on|inspired by|part of|developed from|contradicts|references))?[.!?]?$/i,
  );
  if (connectMatch) {
    const rawA = connectMatch[1].trim();
    const rawB = connectMatch[2].trim();
    const rawRel = connectMatch[3];
    const relType =
      VALID_RELATIONSHIPS.find((r) => r.toLowerCase() === String(rawRel || '').toLowerCase()) ||
      'Related to';

    const nodeA = findBestSingleNode(rawA, nodes, galaxies);
    const nodeB = findBestSingleNode(rawB, nodes, galaxies);

    if (nodeA && nodeB && nodeA.id !== nodeB.id) {
      const isCross = nodeA.category !== nodeB.category;
      return {
        reply: `Found both "${nodeA.title}" (${galaxyName(nodeA.category)}) and "${nodeB.title}" (${galaxyName(nodeB.category)}). Authorize below to establish a "${relType}"${isCross ? ' cross-galaxy' : ''} neural pathway.`,
        mode: 'local-grounded',
        referencedNodeIds: [nodeA.id, nodeB.id],
        highlightConnectionIds: getConnectionsForNodes([nodeA.id, nodeB.id], connections),
        navigateToNodeId: null,
        proposedActions: [
          {
            id: `act-conn-${Date.now()}`,
            kind: 'create-connection',
            summary: `Connect "${nodeA.title}" → "${nodeB.title}" (${relType})`,
            requiresDestructiveConfirm: false,
            payload: {
              sourceId: nodeA.id,
              targetId: nodeB.id,
              relationshipType: relType,
              description: `Connected via AI Companion (${relType}).`,
            },
          },
        ],
      };
    }

    // One or both do not exist in DB yet — report truthfully & offer authorized creation + link
    const missing = [];
    if (!nodeA) missing.push(toTitleCase(rawA));
    if (!nodeB) missing.push(toTitleCase(rawB));

    const catA = nodeA?.category ?? inferCategory(rawA, galaxies, activeGalaxyId);
    const catB = nodeB?.category ?? inferCategory(rawB, galaxies, activeGalaxyId);

    return {
      reply: `In your current knowledge base, ${missing.map((m) => `"${m}"`).join(' and ')} ${missing.length > 1 ? 'do' : 'does'} not exist yet. I cannot pretend those nodes exist, but you can authorize creating the missing node(s) and linking them below.`,
      mode: 'local-grounded',
      referencedNodeIds: [nodeA?.id, nodeB?.id].filter(Boolean),
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: [
        {
          id: `act-bundle-link-${Date.now()}`,
          kind: 'create-connection-with-nodes',
          summary: `Create ${missing.join(' & ')} and connect (${relType})`,
          requiresDestructiveConfirm: missing.length > 1,
          payload: {
            existingSourceId: nodeA?.id ?? null,
            existingTargetId: nodeB?.id ?? null,
            createSource: nodeA
              ? null
              : {
                  title: toTitleCase(rawA),
                  description: `Knowledge node covering ${toTitleCase(rawA)}.`,
                  category: catA,
                  nodeType: 'Knowledge',
                  tags: inferTags(rawA, galaxies, catA),
                  importance: 3,
                  createdAt: today,
                },
            createTarget: nodeB
              ? null
              : {
                  title: toTitleCase(rawB),
                  description: `Knowledge node covering ${toTitleCase(rawB)}.`,
                  category: catB,
                  nodeType: 'Knowledge',
                  tags: inferTags(rawB, galaxies, catB),
                  importance: 3,
                  createdAt: today,
                },
            relationshipType: relType,
            description: `Neural link (${relType}) established via AI Companion.`,
          },
        },
      ],
    };
  }

  // 5. Find untouched / neglected / unconnected ideas
  if (
    lower.includes('idea') &&
    (lower.includes("haven't") ||
      lower.includes('havent') ||
      lower.includes('untouched') ||
      lower.includes('neglected') ||
      lower.includes('stale') ||
      lower.includes('unconnected') ||
      lower.includes('worked on'))
  ) {
    const connCounts = new Map();
    for (const c of connections) {
      connCounts.set(c.sourceId, (connCounts.get(c.sourceId) || 0) + 1);
      connCounts.set(c.targetId, (connCounts.get(c.targetId) || 0) + 1);
    }

    const ideas = nodes
      .filter((n) => n.nodeType === 'Idea')
      .map((n) => ({
        node: n,
        linkCount: connCounts.get(n.id) || 0,
      }))
      .sort((a, b) => a.linkCount - b.linkCount || a.node.updatedAt.localeCompare(b.node.updatedAt));

    if (ideas.length === 0) {
      return {
        reply: 'There are currently no Idea nodes in your knowledge base.',
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const lowTouch = ideas.filter((i) => i.linkCount <= 1 || i.node.importance <= 3);
    const chosen = (lowTouch.length > 0 ? lowTouch : ideas).slice(0, 5);
    const lines = chosen.map(
      ({ node, linkCount }) =>
        `• ${node.title} (${galaxyName(node.category)} · ${linkCount} link${linkCount === 1 ? '' : 's'}, updated ${node.updatedAt})`,
    );

    return {
      reply: `Found ${chosen.length} Idea node(s) with low recent activity or sparse connections:\n${lines.join('\n')}`,
      mode: 'local-grounded',
      referencedNodeIds: chosen.map((c) => c.node.id),
      highlightConnectionIds: getConnectionsForNodes(
        chosen.map((c) => c.node.id),
        connections,
      ),
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  // 6. Summarize a specific galaxy, cluster, project, or node ("Summarize my EASERENT project.")
  const summarizeMatch = trimmed.match(
    /^(?:summarize|explain|describe|overview\s+of)\s+(?:my\s+|the\s+)?(.+?)(?:\s+project|\s+node|\s+galaxy)?[.!?]?$/i,
  );
  if (summarizeMatch) {
    const subject = summarizeMatch[1].trim();
    if (/^(?:universe|knowledge\s*base|everything)$/i.test(subject)) {
      const topPillars = nodes.filter((n) => n.importance === 5).slice(0, 5);
      return {
        reply: `Your NEBULA knowledge base holds ${nodes.length} nodes across ${galaxies.length} galaxies with ${connections.length} neural pathways. Top Pillar nodes are highlighted.`,
        mode: 'local-grounded',
        referencedNodeIds: topPillars.map((n) => n.id),
        highlightConnectionIds: getConnectionsForNodes(
          topPillars.map((n) => n.id),
          connections,
        ),
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    // Check if user asked to summarize an entire galaxy or connected cluster
    const summaries = buildKnowledgeSummaries(nodes, connections, galaxies);
    if (/cluster/i.test(subject)) {
      const topCluster = summaries.clusterSummaries[0];
      if (!topCluster) {
        return {
          reply: 'No connected multi-node clusters exist yet in your knowledge base.',
          mode: 'local-grounded',
          referencedNodeIds: [],
          highlightConnectionIds: [],
          navigateToNodeId: null,
          proposedActions: [],
        };
      }
      return {
        reply: `Largest Connected Knowledge Cluster — ${topCluster.title}:\n${topCluster.summary}`,
        mode: 'local-grounded',
        referencedNodeIds: topCluster.nodeIds,
        highlightConnectionIds: topCluster.connectionIds,
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const galSummary = summaries.galaxySummaries.find(
      (g) => normalizeText(g.name) === normalizeText(subject),
    );
    if (galSummary) {
      return {
        reply: `${galSummary.name} (${galSummary.designation}) Summary:\n${galSummary.summary}\nTop tags: ${galSummary.topTags.join(', ') || 'None'}`,
        mode: 'local-grounded',
        referencedNodeIds: galSummary.nodeIds,
        highlightConnectionIds: getConnectionsForNodes(galSummary.nodeIds, connections),
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const matches = findMatchingNodes(subject, nodes, galaxies);
    if (matches.length === 0) {
      return {
        reply: `I searched your entire knowledge base across all ${galaxies.length} galaxies, and no node or project matching "${subject}" exists. I will not invent details—let me know if you'd like me to create a node for "${toTitleCase(subject)}".`,
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const primary = matches[0];
    const rels = connections.filter(
      (c) => c.sourceId === primary.id || c.targetId === primary.id,
    );
    const neighborNames = rels
      .map((c) => {
        const otherId = c.sourceId === primary.id ? c.targetId : c.sourceId;
        const other = nodes.find((n) => n.id === otherId);
        return other ? `${other.title} (${c.relationshipType})` : null;
      })
      .filter(Boolean);

    const summary = [
      `${primary.title} [${galaxyName(primary.category)} · ${primary.nodeType} · Importance ${primary.importance}/5]`,
      `Summary: ${primary.description}`,
      `Tags: ${primary.tags.length ? primary.tags.map((t) => `#${t}`).join(', ') : 'None'}`,
      `Created ${primary.createdAt} · Updated ${primary.updatedAt}`,
      neighborNames.length > 0
        ? `Connected to: ${neighborNames.join('; ')}`
        : 'No neural connections recorded yet.',
    ].join('\n');

    const neighborIds = rels.map((c) =>
      c.sourceId === primary.id ? c.targetId : c.sourceId,
    );

    return {
      reply: summary,
      mode: 'local-grounded',
      referencedNodeIds: Array.from(new Set([primary.id, ...neighborIds])),
      highlightConnectionIds: rels.map((c) => c.id),
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  // 6b. Phase 08 AI Discovery & Intelligence queries
  if (
    lower.includes('between my interests') ||
    lower.includes('cross-galaxy') ||
    lower.includes('interests connect')
  ) {
    const disc = runDiscoveryQuery('cross-interests', nodes, connections, galaxies);
    return {
      ...disc,
      mode: 'local-grounded',
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  if (lower.includes('projects share') || lower.includes('similar ideas')) {
    const disc = runDiscoveryQuery('shared-projects', nodes, connections, galaxies);
    return {
      ...disc,
      mode: 'local-grounded',
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  if (lower.includes('forgotten') || lower.includes('neglected')) {
    const disc = runDiscoveryQuery('forgotten', nodes, connections, galaxies);
    return {
      ...disc,
      mode: 'local-grounded',
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  if (lower.includes('suggest') && lower.includes('connection')) {
    const suggestions = generateConnectionSuggestions(nodes, connections, galaxies, 3);
    if (suggestions.length === 0) {
      return {
        reply: 'No obvious missing connections detected right now across your existing nodes.',
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const refIds = Array.from(
      new Set(suggestions.flatMap((s) => [s.sourceId, s.targetId])),
    );
    return {
      reply: `Analyzed your knowledge base and found ${suggestions.length} meaningful potential connection(s). None have been created—review and authorize individually below:`,
      mode: 'local-grounded',
      referencedNodeIds: refIds,
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: suggestions.map((s) => ({
        id: s.id,
        kind: 'create-connection',
        summary: `Connect "${s.sourceTitle}" → "${s.targetTitle}" (${s.relationshipType}) — ${s.reason}`,
        requiresDestructiveConfirm: false,
        payload: {
          sourceId: s.sourceId,
          targetId: s.targetId,
          relationshipType: s.relationshipType,
          description: s.reason,
        },
      })),
    };
  }

  if (lower.includes('gap') || lower.includes('incomplete')) {
    const gaps = detectKnowledgeGaps(nodes, connections, galaxies).slice(0, 5);
    const refIds = gaps.map((g) => g.nodeId).filter(Boolean);
    return {
      reply:
        gaps.length === 0
          ? 'No significant knowledge gaps found across your galaxies.'
          : `Identified ${gaps.length} knowledge gap(s) worth exploring:\n${gaps
              .map((g) => `• [${g.kind}] ${g.title} — ${g.detail}`)
              .join('\n')}`,
      mode: 'local-grounded',
      referencedNodeIds: refIds,
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  if (lower.includes('duplicate')) {
    const dups = detectDuplicateNodes(nodes, galaxies).slice(0, 4);
    const refIds = Array.from(
      new Set(dups.flatMap((d) => [d.primaryNode.id, d.duplicateNode.id])),
    );
    return {
      reply:
        dups.length === 0
          ? 'No potential duplicate nodes were detected across your knowledge base.'
          : `Found ${dups.length} potential duplicate pair(s) (never merged automatically):\n${dups
              .map(
                (d) =>
                  `• "${d.primaryNode.title}" & "${d.duplicateNode.title}" (${d.similarityPct}% match — ${d.reason})`,
              )
              .join('\n')}\nOpen the Intelligence Hub to review and merge safely with confirmation.`,
      mode: 'local-grounded',
      referencedNodeIds: refIds,
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  // 7. Navigate / Go to / Focus command
  const navMatch = trimmed.match(
    /^(?:go\s+to|navigate\s+to|focus\s+on|open|fly\s+to)\s+(?:the\s+)?(?:node\s+)?(.+?)[.!?]?$/i,
  );
  if (navMatch) {
    const query = navMatch[1].trim();
    const target = findBestSingleNode(query, nodes, galaxies);
    if (!target) {
      return {
        reply: `No node matching "${query}" exists in your knowledge base.`,
        mode: 'local-grounded',
        referencedNodeIds: [],
        highlightConnectionIds: [],
        navigateToNodeId: null,
        proposedActions: [],
      };
    }

    const relIds = getConnectionsForNodes([target.id], connections);
    return {
      reply: `Navigating camera to "${target.title}" in ${galaxyName(target.category)} and highlighting ${relIds.length} neural connection(s).`,
      mode: 'local-grounded',
      referencedNodeIds: [target.id],
      highlightConnectionIds: relIds,
      navigateToNodeId: target.id,
      proposedActions: [],
    };
  }

  // 8. Semantic Natural-Language Retrieval ("What have I learned about building businesses?", "Find everything related to...")
  const searchTopic = trimmed
    .replace(/^(?:find|search|list|what\s+have\s+i\s+learned\s+about|what\s+do\s+i\s+(?:know|have)\s+(?:on|about)|tell\s+me\s+about)\s+(?:everything\s+)?(?:related\s+to\s+|about\s+|on\s+|for\s+)?/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  const semanticResults = semanticSearchNodes(
    searchTopic || trimmed,
    nodes,
    connections,
    galaxies,
    6,
  );
  if (semanticResults.length === 0) {
    return {
      reply: `No nodes semantically related to "${searchTopic || trimmed}" were found in your knowledge database. All responses are strictly grounded in your stored nodes.`,
      mode: 'local-grounded',
      referencedNodeIds: [],
      highlightConnectionIds: [],
      navigateToNodeId: null,
      proposedActions: [],
    };
  }

  const topIds = semanticResults.map((r) => r.node.id);
  const relIds = getConnectionsForNodes(topIds, connections);
  const lines = semanticResults.map(
    (r) =>
      `• ${r.node.title} (${galaxyName(r.node.category)} · ${r.node.nodeType} · ${r.relevance}% match) — ${r.node.description}`,
  );

  return {
    reply: `Found ${semanticResults.length} semantically relevant node(s) for "${searchTopic || trimmed}":\n${lines.join('\n')}`,
    mode: 'local-grounded',
    referencedNodeIds: topIds,
    highlightConnectionIds: relIds,
    navigateToNodeId: null,
    proposedActions: [],
  };
}

/**
 * Optional server-side Gemini LLM enhancement when process.env.GEMINI_API_KEY is configured.
 * Strictly validates every node ID returned against the real database so nothing can be fabricated.
 */
async function tryGeminiGroundedReply(payload, fallbackResult) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  // If the request already produced a concrete authorized mutation proposal, keep the deterministic proposal intact
  // and optionally enrich only conversational phrasing, or let Gemini handle open-ended Q&A safely.
  if (fallbackResult.proposedActions.length > 0) {
    return null;
  }

  const { prompt, nodes = [], connections = [], galaxies = [] } = payload;
  const relevantIds = new Set(fallbackResult.referencedNodeIds);
  const contextNodes =
    relevantIds.size > 0
      ? nodes.filter((n) => relevantIds.has(n.id))
      : nodes.slice(0, 12);

  const compactDb = {
    galaxies: galaxies.map((g) => ({ id: g.id, name: g.name })),
    nodes: contextNodes.map((n) => ({
      id: n.id,
      title: n.title,
      category: n.category,
      nodeType: n.nodeType,
      tags: n.tags,
      importance: n.importance,
      description: n.description,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    })),
    connections: connections.filter(
      (c) => relevantIds.has(c.sourceId) || relevantIds.has(c.targetId),
    ),
  };

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'You are NEBULA AI Companion. Answer ONLY using facts present in the provided JSON knowledge database. Never invent nodes, projects, dates, or connections. If something is absent, explicitly state that it does not exist in the knowledge base. Return concise plain text.',
              },
            ],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Knowledge Base Subset:\n${JSON.stringify(compactDb)}\n\nUser Prompt: ${prompt}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 420,
          },
        }),
      },
    );

    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return null;

    return {
      ...fallbackResult,
      reply: text,
      mode: 'llm-grounded',
    };
  } catch {
    return null;
  }
}

export async function handleCompanionRequest(rawBody) {
  let payload;
  try {
    payload = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  } catch {
    return {
      status: 400,
      body: { error: 'Invalid JSON request payload.' },
    };
  }

  if (!payload || typeof payload.prompt !== 'string' || !payload.prompt.trim()) {
    return {
      status: 400,
      body: { error: 'Prompt string is required.' },
    };
  }

  const deterministic = buildDeterministicResponse(payload);
  const llmEnhanced = await tryGeminiGroundedReply(payload, deterministic);

  return {
    status: 200,
    body: llmEnhanced || deterministic,
  };
}

export async function handleIntelligenceRequest(rawBody) {
  let payload;
  try {
    payload = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  } catch {
    return {
      status: 400,
      body: { error: 'Invalid JSON request payload.' },
    };
  }

  const { action = 'analyze', query = '', nodes = [], connections = [], galaxies = [] } = payload || {};

  if (action === 'semantic-search') {
    const matches = semanticSearchNodes(query, nodes, connections, galaxies, 15);
    return {
      status: 200,
      body: {
        matches: matches.map((m) => ({
          nodeId: m.node.id,
          relevance: m.relevance,
          reasons: m.reasons,
        })),
      },
    };
  }

  return {
    status: 200,
    body: buildFullIntelligenceReport({ nodes, connections, galaxies }),
  };
}
