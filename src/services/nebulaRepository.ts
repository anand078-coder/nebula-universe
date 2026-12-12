import { supabase } from '../lib/supabase';
import {
  INITIAL_KNOWLEDGE_NODES,
  INITIAL_NEURAL_CONNECTIONS,
  KNOWLEDGE_GALAXIES,
} from '../data/galaxies';
import type {
  ActivityEntry,
  AttachmentKind,
  GalaxyPalette,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  NodeAttachment,
  NodeFormValues,
  RelationshipType,
} from '../types/universe';

const STORAGE_BUCKET = 'nebula-attachments';
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

export function classifyFileAttachment(file: File): AttachmentKind {
  const mime = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();

  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif)$/.test(name)) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  return 'document';
}

export function validateAttachmentFile(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return `File "${file.name}" exceeds the 15 MB limit.`;
  }
  const allowedExt = /\.(png|jpe?g|gif|webp|svg|avif|pdf|txt|md|markdown|csv|json|doc|docx|rtf|odt|xls|xlsx|ppt|pptx)$/i;
  if (!file.type.startsWith('image/') && file.type !== 'application/pdf' && !file.type.startsWith('text/') && !allowedExt.test(file.name)) {
    return `Unsupported file format for "${file.name}". Allowed: images, PDFs, and documents.`;
  }
  return null;
}

export function validateReferenceUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Reference link must start with http:// or https://';
    }
    return null;
  } catch {
    return 'Please enter a valid URL (e.g. https://example.com).';
  }
}

interface DbGalaxyRow {
  id: string;
  slug: string;
  designation: string;
  name: string;
  description: string;
  position_x: number;
  position_y: number;
  position_z: number;
  tilt_x: number;
  tilt_y: number;
  tilt_z: number;
  radius: number;
  morphology: KnowledgeGalaxyDef['morphology'];
  core_structure: KnowledgeGalaxyDef['coreStructure'];
  base_particle_count: number;
  rotation_speed: number;
  palette: GalaxyPalette;
}

interface DbNodeRow {
  id: string;
  galaxy_id: string;
  title: string;
  description: string;
  node_type: KnowledgeNode['nodeType'];
  importance: KnowledgeNode['importance'];
  is_favorite: boolean;
  created_date: string;
  updated_date: string;
}

interface DbConnectionRow {
  id: string;
  source_node_id: string;
  target_node_id: string;
  relationship_type: RelationshipType;
  description: string | null;
}

interface DbAttachmentRow {
  id: string;
  node_id: string;
  kind: AttachmentKind;
  name: string;
  url: string;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

interface DbActivityRow {
  id: string;
  action: ActivityEntry['action'];
  label: string;
  detail: string;
  target_node_id: string | null;
  target_galaxy_id: string | null;
  created_at: string;
}

const GALAXY_COLUMNS =
  'id, slug, designation, name, description, position_x, position_y, position_z, tilt_x, tilt_y, tilt_z, radius, morphology, core_structure, base_particle_count, rotation_speed, palette';
const NODE_COLUMNS =
  'id, galaxy_id, title, description, node_type, importance, is_favorite, created_date, updated_date';
const CONNECTION_COLUMNS =
  'id, source_node_id, target_node_id, relationship_type, description';
const ATTACHMENT_COLUMNS =
  'id, node_id, kind, name, url, storage_path, mime_type, size_bytes, created_at';
const ACTIVITY_COLUMNS =
  'id, action, label, detail, target_node_id, target_galaxy_id, created_at';

function mapGalaxyRow(row: DbGalaxyRow): KnowledgeGalaxyDef {
  return {
    id: row.id,
    designation: row.designation,
    name: row.name,
    description: row.description,
    position: [row.position_x, row.position_y, row.position_z],
    tilt: [row.tilt_x, row.tilt_y, row.tilt_z],
    radius: row.radius,
    morphology: row.morphology,
    coreStructure: row.core_structure,
    baseParticleCount: row.base_particle_count,
    rotationSpeed: row.rotation_speed,
    palette: row.palette,
  };
}

async function resolveAttachmentSignedUrlsBatch(
  rows: DbAttachmentRow[],
): Promise<Map<string, string>> {
  const signedMap = new Map<string, string>();
  if (!supabase || rows.length === 0) return signedMap;

  const paths = Array.from(
    new Set(
      rows
        .map((r) => r.storage_path)
        .filter((p): p is string => Boolean(p)),
    ),
  );
  if (paths.length === 0) return signedMap;

  const { data } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(paths, 3600);

  if (data) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        signedMap.set(item.path, item.signedUrl);
      }
    }
  }
  return signedMap;
}

async function seedInitialUniverseForUser(userId: string): Promise<void> {
  const client = requireClient();

  const galaxyPayload = KNOWLEDGE_GALAXIES.map((g) => ({
    user_id: userId,
    slug: g.id,
    designation: g.designation,
    name: g.name,
    description: g.description,
    position_x: g.position[0],
    position_y: g.position[1],
    position_z: g.position[2],
    tilt_x: g.tilt[0],
    tilt_y: g.tilt[1],
    tilt_z: g.tilt[2],
    radius: g.radius,
    morphology: g.morphology,
    core_structure: g.coreStructure,
    base_particle_count: g.baseParticleCount,
    rotation_speed: g.rotationSpeed,
    palette: g.palette,
  }));

  const { data: insertedGalaxies, error: galErr } = await client
    .from('galaxies')
    .insert(galaxyPayload)
    .select('*');

  if (galErr || !insertedGalaxies) {
    throw new Error(galErr?.message || 'Failed to seed initial galaxies.');
  }

  const galaxyIdBySlug = new Map<string, string>();
  for (const row of insertedGalaxies as DbGalaxyRow[]) {
    galaxyIdBySlug.set(row.slug, row.id);
  }

  // Insert nodes one batch preserving index order for deterministic ID mapping
  const nodePayload = INITIAL_KNOWLEDGE_NODES.map((n) => ({
    user_id: userId,
    galaxy_id: galaxyIdBySlug.get(n.category)!,
    title: n.title,
    description: n.description,
    node_type: n.nodeType,
    importance: n.importance,
    is_favorite: Boolean(n.isFavorite),
    created_date: n.createdAt,
    updated_date: n.updatedAt,
  }));

  const { data: insertedNodes, error: nodeErr } = await client
    .from('nodes')
    .insert(nodePayload)
    .select('*');

  if (nodeErr || !insertedNodes) {
    throw new Error(nodeErr?.message || 'Failed to seed initial nodes.');
  }

  const nodeIdByLegacyId = new Map<string, string>();
  INITIAL_KNOWLEDGE_NODES.forEach((legacyNode, idx) => {
    const dbRow = (insertedNodes as DbNodeRow[])[idx];
    if (dbRow) {
      nodeIdByLegacyId.set(legacyNode.id, dbRow.id);
    }
  });

  // Upsert normalized tags & node_tags
  const uniqueTagNames = Array.from(
    new Set(INITIAL_KNOWLEDGE_NODES.flatMap((n) => n.tags)),
  );
  if (uniqueTagNames.length > 0) {
    const { data: tagRows, error: tagErr } = await client
      .from('tags')
      .upsert(
        uniqueTagNames.map((name) => ({ user_id: userId, name })),
        { onConflict: 'user_id,name' },
      )
      .select('id, name');

    if (tagErr) throw new Error(tagErr.message);

    const tagIdByName = new Map<string, string>();
    for (const t of (tagRows || []) as { id: string; name: string }[]) {
      tagIdByName.set(t.name, t.id);
    }

    const nodeTagRows: { node_id: string; tag_id: string; user_id: string }[] = [];
    for (const legacyNode of INITIAL_KNOWLEDGE_NODES) {
      const dbNodeId = nodeIdByLegacyId.get(legacyNode.id);
      if (!dbNodeId) continue;
      for (const tagName of legacyNode.tags) {
        const tagId = tagIdByName.get(tagName);
        if (tagId) {
          nodeTagRows.push({ node_id: dbNodeId, tag_id: tagId, user_id: userId });
        }
      }
    }
    if (nodeTagRows.length > 0) {
      await client.from('node_tags').insert(nodeTagRows);
    }
  }

  // Insert neural connections mapped to new DB UUIDs
  const connPayload = INITIAL_NEURAL_CONNECTIONS.map((c) => {
    const src = nodeIdByLegacyId.get(c.sourceId);
    const dst = nodeIdByLegacyId.get(c.targetId);
    if (!src || !dst || src === dst) return null;
    return {
      user_id: userId,
      source_node_id: src,
      target_node_id: dst,
      relationship_type: c.relationshipType,
      description: c.description || null,
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  if (connPayload.length > 0) {
    const { error: connErr } = await client.from('connections').insert(connPayload);
    if (connErr) throw new Error(connErr.message);
  }

  await client
    .from('profiles')
    .upsert({ id: userId, seeded_initial_universe: true }, { onConflict: 'id' });
}

export async function loadUserUniverse(userId: string): Promise<{
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activity: ActivityEntry[];
}> {
  const client = requireClient();

  const { data: existingGalaxies, error: checkErr } = await client
    .from('galaxies')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (checkErr) throw new Error(checkErr.message);

  if (!existingGalaxies || existingGalaxies.length === 0) {
    await seedInitialUniverseForUser(userId);
  }

  const [galRes, nodeRes, nodeTagRes, connRes, attRes, actRes] = await Promise.all([
    client.from('galaxies').select(GALAXY_COLUMNS).eq('user_id', userId).order('created_at', { ascending: true }),
    client.from('nodes').select(NODE_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }),
    client
      .from('node_tags')
      .select('node_id, tags(name)')
      .eq('user_id', userId),
    client.from('connections').select(CONNECTION_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }),
    client.from('attachments').select(ATTACHMENT_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }),
    client
      .from('activity_history')
      .select(ACTIVITY_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  if (galRes.error) throw new Error(galRes.error.message);
  if (nodeRes.error) throw new Error(nodeRes.error.message);
  if (nodeTagRes.error) throw new Error(nodeTagRes.error.message);
  if (connRes.error) throw new Error(connRes.error.message);
  if (attRes.error) throw new Error(attRes.error.message);
  if (actRes.error) throw new Error(actRes.error.message);

  const tagsByNode = new Map<string, string[]>();
  if (nodeTagRes.data) {
    for (const row of nodeTagRes.data as unknown as {
      node_id: string;
      tags: { name: string } | { name: string }[] | null;
    }[]) {
      const tagName = Array.isArray(row.tags) ? row.tags[0]?.name : row.tags?.name;
      if (!tagName) continue;
      const list = tagsByNode.get(row.node_id) ?? [];
      list.push(tagName);
      tagsByNode.set(row.node_id, list);
    }
  }

  const attachmentsByNode = new Map<string, NodeAttachment[]>();
  if (attRes.data && attRes.data.length > 0) {
    const attRows = attRes.data as DbAttachmentRow[];
    const signedUrls = await resolveAttachmentSignedUrlsBatch(attRows);
    for (const row of attRows) {
      const att: NodeAttachment = {
        id: row.id,
        nodeId: row.node_id,
        kind: row.kind,
        name: row.name,
        url: (row.storage_path && signedUrls.get(row.storage_path)) || row.url,
        storagePath: row.storage_path,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at.slice(0, 10),
      };
      const list = attachmentsByNode.get(att.nodeId) ?? [];
      list.push(att);
      attachmentsByNode.set(att.nodeId, list);
    }
  }

  const galaxies = (galRes.data as DbGalaxyRow[]).map(mapGalaxyRow);

  const nodes: KnowledgeNode[] = (nodeRes.data as DbNodeRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.galaxy_id,
    nodeType: row.node_type,
    tags: tagsByNode.get(row.id) ?? [],
    importance: row.importance,
    createdAt: row.created_date,
    updatedAt: row.updated_date,
    isFavorite: row.is_favorite,
    attachments: attachmentsByNode.get(row.id) ?? [],
  }));

  const connections: NeuralConnection[] = (connRes.data as DbConnectionRow[]).map((row) => ({
    id: row.id,
    sourceId: row.source_node_id,
    targetId: row.target_node_id,
    relationshipType: row.relationship_type,
    description: row.description ?? undefined,
  }));

  const activity: ActivityEntry[] = ((actRes.data || []) as DbActivityRow[]).map((row) => ({
    id: row.id,
    action: row.action,
    label: row.label,
    detail: row.detail,
    timestamp: row.created_at.slice(0, 16).replace('T', ' '),
    targetNodeId: row.target_node_id ?? undefined,
    targetGalaxyId: row.target_galaxy_id ?? undefined,
  }));

  return { galaxies, nodes, connections, activity };
}

async function syncNodeTags(userId: string, nodeId: string, tags: string[]): Promise<void> {
  const client = requireClient();
  const cleanTags = Array.from(
    new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean)),
  );

  await client.from('node_tags').delete().eq('node_id', nodeId).eq('user_id', userId);
  if (cleanTags.length === 0) return;

  const { data: tagRows, error: tagErr } = await client
    .from('tags')
    .upsert(
      cleanTags.map((name) => ({ user_id: userId, name })),
      { onConflict: 'user_id,name' },
    )
    .select('id');

  if (tagErr) throw new Error(tagErr.message);

  if (tagRows && tagRows.length > 0) {
    const { error: linkErr } = await client.from('node_tags').insert(
      tagRows.map((t: { id: string }) => ({
        node_id: nodeId,
        tag_id: t.id,
        user_id: userId,
      })),
    );
    if (linkErr) throw new Error(linkErr.message);
  }
}

export async function createGalaxyDb(
  userId: string,
  galaxy: Omit<KnowledgeGalaxyDef, 'id'>,
  slug: string,
): Promise<KnowledgeGalaxyDef> {
  const client = requireClient();
  const { data, error } = await client
    .from('galaxies')
    .insert({
      user_id: userId,
      slug,
      designation: galaxy.designation,
      name: galaxy.name,
      description: galaxy.description,
      position_x: galaxy.position[0],
      position_y: galaxy.position[1],
      position_z: galaxy.position[2],
      tilt_x: galaxy.tilt[0],
      tilt_y: galaxy.tilt[1],
      tilt_z: galaxy.tilt[2],
      radius: galaxy.radius,
      morphology: galaxy.morphology,
      core_structure: galaxy.coreStructure,
      base_particle_count: galaxy.baseParticleCount,
      rotation_speed: galaxy.rotationSpeed,
      palette: galaxy.palette,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to create galaxy.');
  return mapGalaxyRow(data as DbGalaxyRow);
}

export async function createNodeDb(
  userId: string,
  values: NodeFormValues,
): Promise<KnowledgeNode> {
  const client = requireClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data, error } = await client
    .from('nodes')
    .insert({
      user_id: userId,
      galaxy_id: values.category,
      title: values.title.trim(),
      description: values.description.trim(),
      node_type: values.nodeType,
      importance: values.importance,
      created_date: values.createdAt || today,
      updated_date: today,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to create node.');
  const row = data as DbNodeRow;
  await syncNodeTags(userId, row.id, values.tags);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.galaxy_id,
    nodeType: row.node_type,
    tags: values.tags,
    importance: row.importance,
    createdAt: row.created_date,
    updatedAt: row.updated_date,
    isFavorite: row.is_favorite,
    attachments: [],
  };
}

export async function updateNodeDb(
  userId: string,
  nodeId: string,
  values: Partial<NodeFormValues> & { isFavorite?: boolean },
): Promise<void> {
  const client = requireClient();
  const today = new Date().toISOString().slice(0, 10);

  const patch: Record<string, unknown> = {
    updated_date: today,
    updated_at: new Date().toISOString(),
  };
  if (values.title !== undefined) patch.title = values.title.trim();
  if (values.description !== undefined) patch.description = values.description.trim();
  if (values.category !== undefined) patch.galaxy_id = values.category;
  if (values.nodeType !== undefined) patch.node_type = values.nodeType;
  if (values.importance !== undefined) patch.importance = values.importance;
  if (values.createdAt !== undefined) patch.created_date = values.createdAt;
  if (values.isFavorite !== undefined) patch.is_favorite = values.isFavorite;

  const { error } = await client
    .from('nodes')
    .update(patch)
    .eq('id', nodeId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);

  if (values.tags) {
    await syncNodeTags(userId, nodeId, values.tags);
  }
}

export async function deleteNodeDb(userId: string, nodeId: string): Promise<void> {
  const client = requireClient();

  // Remove any stored attachment objects first so Storage stays clean
  const { data: attRows } = await client
    .from('attachments')
    .select('storage_path')
    .eq('node_id', nodeId)
    .eq('user_id', userId);

  const paths = (attRows || [])
    .map((r: { storage_path: string | null }) => r.storage_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await client.storage.from(STORAGE_BUCKET).remove(paths);
  }

  const { error } = await client
    .from('nodes')
    .delete()
    .eq('id', nodeId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

export async function createConnectionDb(
  userId: string,
  sourceId: string,
  targetId: string,
  relationshipType: RelationshipType,
  description?: string,
): Promise<NeuralConnection> {
  if (sourceId === targetId) {
    throw new Error('Cannot connect a node to itself.');
  }
  const client = requireClient();
  const { data, error } = await client
    .from('connections')
    .insert({
      user_id: userId,
      source_node_id: sourceId,
      target_node_id: targetId,
      relationship_type: relationshipType,
      description: description || null,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to create connection.');
  const row = data as DbConnectionRow;
  return {
    id: row.id,
    sourceId: row.source_node_id,
    targetId: row.target_node_id,
    relationshipType: row.relationship_type,
    description: row.description ?? undefined,
  };
}

export async function updateConnectionDb(
  userId: string,
  connectionId: string,
  relationshipType: RelationshipType,
  description?: string,
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('connections')
    .update({
      relationship_type: relationshipType,
      description: description || null,
    })
    .eq('id', connectionId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

export async function deleteConnectionDb(
  userId: string,
  connectionId: string,
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('connections')
    .delete()
    .eq('id', connectionId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

export async function uploadFileAttachmentDb(
  userId: string,
  nodeId: string,
  file: File,
): Promise<NodeAttachment> {
  const validationError = validateAttachmentFile(file);
  if (validationError) throw new Error(validationError);

  const client = requireClient();
  const kind = classifyFileAttachment(file);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${nodeId}/${Date.now()}-${safeName}`;

  const { error: uploadErr } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(`Upload failed: ${uploadErr.message}`);
  }

  const { data: signedData } = await client.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 3600);

  const url = signedData?.signedUrl || storagePath;

  const { data, error: dbErr } = await client
    .from('attachments')
    .insert({
      user_id: userId,
      node_id: nodeId,
      kind,
      name: file.name,
      url,
      storage_path: storagePath,
      mime_type: file.type || null,
      size_bytes: file.size,
    })
    .select('*')
    .single();

  if (dbErr || !data) {
    await client.storage.from(STORAGE_BUCKET).remove([storagePath]);
    throw new Error(dbErr?.message || 'Failed to save attachment metadata.');
  }

  const row = data as DbAttachmentRow;
  return {
    id: row.id,
    nodeId: row.node_id,
    kind: row.kind,
    name: row.name,
    url: signedData?.signedUrl || row.url,
    storagePath: row.storage_path,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at.slice(0, 10),
  };
}

export async function addLinkAttachmentDb(
  userId: string,
  nodeId: string,
  name: string,
  rawUrl: string,
): Promise<NodeAttachment> {
  const urlErr = validateReferenceUrl(rawUrl);
  if (urlErr) throw new Error(urlErr);

  const client = requireClient();
  const cleanUrl = rawUrl.trim();
  const cleanName = name.trim() || new URL(cleanUrl).hostname;

  const { data, error } = await client
    .from('attachments')
    .insert({
      user_id: userId,
      node_id: nodeId,
      kind: 'link',
      name: cleanName,
      url: cleanUrl,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to attach reference link.');
  const row = data as DbAttachmentRow;
  return {
    id: row.id,
    nodeId: row.node_id,
    kind: row.kind,
    name: row.name,
    url: row.url,
    createdAt: row.created_at.slice(0, 10),
  };
}

export async function deleteAttachmentDb(
  userId: string,
  attachment: NodeAttachment,
): Promise<void> {
  const client = requireClient();
  if (attachment.storagePath) {
    await client.storage.from(STORAGE_BUCKET).remove([attachment.storagePath]);
  }
  const { error } = await client
    .from('attachments')
    .delete()
    .eq('id', attachment.id)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

export async function recordActivityDb(
  userId: string,
  entry: Omit<ActivityEntry, 'id' | 'timestamp'>,
): Promise<void> {
  const client = requireClient();
  await client.from('activity_history').insert({
    user_id: userId,
    action: entry.action,
    label: entry.label,
    detail: entry.detail,
    target_node_id: entry.targetNodeId ?? null,
    target_galaxy_id: entry.targetGalaxyId ?? null,
  });
}

export async function resetUserUniverseDb(userId: string): Promise<{
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activity: ActivityEntry[];
}> {
  const client = requireClient();

  // Remove user's storage objects first
  const { data: attRows } = await client
    .from('attachments')
    .select('storage_path')
    .eq('user_id', userId);

  const paths = (attRows || [])
    .map((r: { storage_path: string | null }) => r.storage_path)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await client.storage.from(STORAGE_BUCKET).remove(paths);
  }

  const [actDel, connDel, tagDel] = await Promise.all([
    client.from('activity_history').delete().eq('user_id', userId),
    client.from('connections').delete().eq('user_id', userId),
    client.from('tags').delete().eq('user_id', userId),
  ]);
  if (actDel.error) throw new Error(actDel.error.message);
  if (connDel.error) throw new Error(connDel.error.message);
  if (tagDel.error) throw new Error(tagDel.error.message);

  const nodeDel = await client.from('nodes').delete().eq('user_id', userId);
  if (nodeDel.error) throw new Error(nodeDel.error.message);

  const galDel = await client.from('galaxies').delete().eq('user_id', userId);
  if (galDel.error) throw new Error(galDel.error.message);

  const profUpd = await client
    .from('profiles')
    .update({ seeded_initial_universe: false })
    .eq('id', userId);
  if (profUpd.error) throw new Error(profUpd.error.message);

  return loadUserUniverse(userId);
}
