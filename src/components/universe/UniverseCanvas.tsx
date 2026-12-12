import { Component, memo, type ReactNode, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
  QualityPreset,
  RelationshipType,
  TelemetryState,
  UniverseSettings,
} from '../../types/universe';
import { RELATIONSHIP_META } from '../../data/relationshipTypes';
import { SpaceBackdrop } from './SpaceBackdrop';
import { StarField } from './StarField';
import { NebulaClouds } from './NebulaClouds';
import { CENTRAL_GALAXY_COUNTS, CentralGalaxy } from './CentralGalaxy';
import { AmbientDust } from './AmbientDust';
import { KnowledgeGalaxy } from './KnowledgeGalaxy';
import type { ActiveNodeCallout } from './KnowledgeNodeMesh';
import {
  type HoveredConnectionCallout,
  NeuralPathwaysLayer,
} from './NeuralPathwaysLayer';
import { CosmicFilaments } from './CosmicFilaments';
import { CameraController, DEFAULT_CAMERA_POSITION } from './CameraController';

export interface HudProjectionRefs {
  galaxyLabels: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  hoverCard: React.MutableRefObject<HTMLDivElement | null>;
  nodeTooltip: React.MutableRefObject<HTMLDivElement | null>;
  nodeTitleEl: React.MutableRefObject<HTMLDivElement | null>;
  nodeMetaEl: React.MutableRefObject<HTMLSpanElement | null>;
  nodeDescEl: React.MutableRefObject<HTMLParagraphElement | null>;
  connectionTooltip: React.MutableRefObject<HTMLDivElement | null>;
  connectionTypeEl: React.MutableRefObject<HTMLSpanElement | null>;
  connectionRouteEl: React.MutableRefObject<HTMLDivElement | null>;
  connectionDescEl: React.MutableRefObject<HTMLParagraphElement | null>;
}

interface UniverseCanvasProps {
  settings: UniverseSettings;
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  filteredNodeIds: Set<string> | null;
  aiHighlightedNodeIds: Set<string>;
  aiHighlightedConnectionIds: Set<string>;
  resetCounter: number;
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  selectedNodeId: string | null;
  projectionRefs: HudProjectionRefs;
  onHoverGalaxy: (galaxyId: GalaxyCategoryId | null) => void;
  onEnterGalaxy: (galaxyId: GalaxyCategoryId) => void;
  onSelectNode: (node: KnowledgeNode | null) => void;
  onTelemetryUpdate: (telemetry: TelemetryState) => void;
}

const STAR_AND_DUST_COUNTS: Record<QualityPreset, number> = {
  low: 3600 + 350,
  balanced: 6800 + 700,
  high: 10500 + 1100,
};

const QUALITY_MULTIPLIER: Record<QualityPreset, number> = {
  low: 0.55,
  balanced: 1.0,
  high: 1.45,
};

function GalaxyScreenProjector({
  galaxies,
  activeGalaxyId,
  hoveredGalaxyId,
  showLabels,
  projectionRefs,
  hoveredNodeCalloutRef,
  hoveredConnectionRef,
}: {
  galaxies: KnowledgeGalaxyDef[];
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  showLabels: boolean;
  projectionRefs: HudProjectionRefs;
  hoveredNodeCalloutRef: React.MutableRefObject<ActiveNodeCallout | null>;
  hoveredConnectionRef: React.MutableRefObject<HoveredConnectionCallout | null>;
}) {
  const { camera, size } = useThree();
  const tmpVec = useRef(new THREE.Vector3());

  const galaxyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of galaxies) map[g.id] = g.name;
    return map;
  }, [galaxies]);

  useFrame(() => {
    const w = size.width;
    const h = size.height;

    for (const galaxy of galaxies) {
      const el = projectionRefs.galaxyLabels.current[galaxy.id];
      if (!el) continue;

      if (activeGalaxyId !== null || !showLabels || hoveredGalaxyId === galaxy.id) {
        el.style.opacity = '0';
        continue;
      }

      tmpVec.current.set(
        galaxy.position[0],
        galaxy.position[1] + galaxy.radius * 0.52 + 0.9,
        galaxy.position[2],
      );
      tmpVec.current.project(camera);

      if (tmpVec.current.z > 1) {
        el.style.opacity = '0';
        continue;
      }

      const rawX = (tmpVec.current.x * 0.5 + 0.5) * w;
      const rawY = (-tmpVec.current.y * 0.5 + 0.5) * h;

      if (rawX < -40 || rawX > w + 40 || rawY < -40 || rawY > h + 40) {
        el.style.opacity = '0';
        continue;
      }

      const clampedX = THREE.MathUtils.clamp(rawX, 58, w - 58);
      const clampedY = THREE.MathUtils.clamp(rawY, 68, h - 115);

      el.style.opacity = '1';
      el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    const hoverEl = projectionRefs.hoverCard.current;
    if (hoverEl) {
      if (activeGalaxyId === null && hoveredGalaxyId) {
        const hoveredGalaxy = galaxies.find((g) => g.id === hoveredGalaxyId);
        if (hoveredGalaxy) {
          tmpVec.current.set(
            hoveredGalaxy.position[0],
            hoveredGalaxy.position[1] + hoveredGalaxy.radius * 0.55 + 1.1,
            hoveredGalaxy.position[2],
          );
          tmpVec.current.project(camera);
          if (tmpVec.current.z <= 1) {
            const rawX = (tmpVec.current.x * 0.5 + 0.5) * w;
            const rawY = (-tmpVec.current.y * 0.5 + 0.5) * h;
            const cx = THREE.MathUtils.clamp(rawX, 144, Math.max(144, w - 144));
            const cy = THREE.MathUtils.clamp(rawY, 175, Math.max(175, h - 125));
            hoverEl.style.opacity = '1';
            hoverEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          } else {
            hoverEl.style.opacity = '0';
          }
        } else {
          hoverEl.style.opacity = '0';
        }
      } else {
        hoverEl.style.opacity = '0';
      }
    }

    const nodeEl = projectionRefs.nodeTooltip.current;
    if (nodeEl) {
      const hoveredCallout = hoveredNodeCalloutRef.current;
      if (activeGalaxyId !== null && hoveredCallout) {
        tmpVec.current.copy(hoveredCallout.worldPos).project(camera);
        if (tmpVec.current.z <= 1) {
          const nx = THREE.MathUtils.clamp(
            (tmpVec.current.x * 0.5 + 0.5) * w,
            135,
            Math.max(135, w - 135),
          );
          const ny = THREE.MathUtils.clamp(
            (-tmpVec.current.y * 0.5 + 0.5) * h,
            125,
            Math.max(125, h - 120),
          );
          nodeEl.style.opacity = '1';
          nodeEl.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) translate(-50%, -100%)`;

          if (projectionRefs.nodeMetaEl.current) {
            const catName =
              galaxyNameMap[hoveredCallout.node.category] ?? hoveredCallout.node.category;
            projectionRefs.nodeMetaEl.current.textContent = `${catName} · ${hoveredCallout.node.nodeType}`;
          }
          if (projectionRefs.nodeTitleEl.current) {
            projectionRefs.nodeTitleEl.current.textContent = hoveredCallout.node.title;
          }
          if (projectionRefs.nodeDescEl.current) {
            projectionRefs.nodeDescEl.current.textContent = hoveredCallout.node.description;
          }
        } else {
          nodeEl.style.opacity = '0';
        }
      } else {
        nodeEl.style.opacity = '0';
      }
    }

    const connEl = projectionRefs.connectionTooltip.current;
    if (connEl) {
      const hoveredConn = hoveredConnectionRef.current;
      if (hoveredConn && !hoveredNodeCalloutRef.current) {
        tmpVec.current.copy(hoveredConn.worldPos).project(camera);
        if (tmpVec.current.z <= 1) {
          const cx = THREE.MathUtils.clamp(
            (tmpVec.current.x * 0.5 + 0.5) * w,
            150,
            Math.max(150, w - 150),
          );
          const cy = THREE.MathUtils.clamp(
            (-tmpVec.current.y * 0.5 + 0.5) * h,
            120,
            Math.max(120, h - 120),
          );
          connEl.style.opacity = '1';
          connEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;

          const meta = RELATIONSHIP_META[hoveredConn.connection.relationshipType];
          if (projectionRefs.connectionTypeEl.current) {
            projectionRefs.connectionTypeEl.current.textContent =
              hoveredConn.connection.relationshipType;
            projectionRefs.connectionTypeEl.current.style.color = meta.color;
          }
          if (projectionRefs.connectionRouteEl.current) {
            const arrow = meta.directional ? '→' : '↔';
            projectionRefs.connectionRouteEl.current.textContent = `${hoveredConn.sourceNode.title} ${arrow} ${hoveredConn.targetNode.title}`;
          }
          if (projectionRefs.connectionDescEl.current) {
            projectionRefs.connectionDescEl.current.textContent =
              hoveredConn.connection.description ?? '';
          }
        } else {
          connEl.style.opacity = '0';
        }
      } else {
        connEl.style.opacity = '0';
      }
    }
  });

  return null;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#02040a] p-6 text-center">
          <div className="nebula-glass max-w-md rounded-2xl p-6">
            <p className="font-display text-sm tracking-[0.2em] text-slate-200 uppercase">
              WebGL Context Unavailable
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              NEBULA requires hardware-accelerated WebGL to render the 3D universe.
              Please enable WebGL in your browser settings and reload.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const QUALITY_DPR: Record<QualityPreset, [number, number]> = {
  low: [1, 1.25],
  balanced: [1, 1.5],
  high: [1, 2],
};

export const UniverseCanvas = memo(function UniverseCanvas({
  settings,
  galaxies,
  nodes,
  connections,
  filteredNodeIds,
  aiHighlightedNodeIds,
  aiHighlightedConnectionIds,
  resetCounter,
  activeGalaxyId,
  hoveredGalaxyId,
  selectedNodeId,
  projectionRefs,
  onHoverGalaxy,
  onEnterGalaxy,
  onSelectNode,
  onTelemetryUpdate,
}: UniverseCanvasProps) {
  const hoveredNodeCalloutRef = useRef<ActiveNodeCallout | null>(null);
  const hoveredConnectionRef = useRef<HoveredConnectionCallout | null>(null);

  useEffect(() => {
    hoveredNodeCalloutRef.current = null;
    hoveredConnectionRef.current = null;
  }, [activeGalaxyId]);

  const nodesByGalaxy = useMemo(() => {
    const grouped: Record<string, KnowledgeNode[]> = {};
    for (const g of galaxies) grouped[g.id] = [];
    for (const n of nodes) {
      if (!grouped[n.category]) grouped[n.category] = [];
      grouped[n.category].push(n);
    }
    return grouped;
  }, [galaxies, nodes]);

  const connectedRelationshipMap = useMemo(() => {
    const map = new Map<string, RelationshipType>();
    if (!selectedNodeId) return map;
    for (const c of connections) {
      if (c.sourceId === selectedNodeId) {
        map.set(c.targetId, c.relationshipType);
      } else if (c.targetId === selectedNodeId) {
        map.set(c.sourceId, c.relationshipType);
      }
    }
    return map;
  }, [connections, selectedNodeId]);

  const starCount = useMemo(() => {
    const galaxyParticles = galaxies.reduce(
      (sum, g) => sum + Math.round(g.baseParticleCount * QUALITY_MULTIPLIER[settings.quality]),
      0,
    );
    return (
      CENTRAL_GALAXY_COUNTS[settings.quality] +
      STAR_AND_DUST_COUNTS[settings.quality] +
      galaxyParticles
    );
  }, [galaxies, settings.quality]);

  return (
    <div
      className="relative h-full w-full bg-[#02040a]"
      role="img"
      aria-label="NEBULA interactive 3D personal knowledge universe"
    >
      <CanvasErrorBoundary>
        <Canvas
          className="block h-full w-full"
          style={{ width: '100%', height: '100%' }}
          dpr={QUALITY_DPR[settings.quality]}
          camera={{
            fov: 46,
            near: 0.1,
            far: 520,
            position: [
              DEFAULT_CAMERA_POSITION.x,
              DEFAULT_CAMERA_POSITION.y,
              DEFAULT_CAMERA_POSITION.z,
            ],
          }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onPointerMissed={() => {
            if (selectedNodeId) {
              onSelectNode(null);
            }
          }}
        >
          <color attach="background" args={['#02040a']} />
          <fogExp2 attach="fog" args={['#020510', 0.0014]} />

          <ambientLight intensity={0.26} color="#8fb4e8" />
          <directionalLight position={[28, 36, 24]} intensity={0.42} color="#cbd5f5" />

          <SpaceBackdrop />

          <StarField
            quality={settings.quality}
            motionEnabled={settings.motionEnabled}
          />

          <NebulaClouds
            intensity={settings.nebulaIntensity}
            motionEnabled={settings.motionEnabled}
          />

          <CentralGalaxy
            quality={settings.quality}
            motionEnabled={settings.motionEnabled}
            dimmed={activeGalaxyId !== null}
          />

          <CosmicFilaments
            galaxies={galaxies}
            visible={settings.showOrbits}
            activeGalaxyId={activeGalaxyId}
            hoveredGalaxyId={hoveredGalaxyId}
          />

          <NeuralPathwaysLayer
            galaxies={galaxies}
            nodes={nodes}
            connections={connections}
            activeGalaxyId={activeGalaxyId}
            hoveredGalaxyId={hoveredGalaxyId}
            selectedNodeId={selectedNodeId}
            aiHighlightedConnectionIds={aiHighlightedConnectionIds}
            showConnections={settings.showConnections}
            motionEnabled={settings.motionEnabled}
            hoveredConnectionRef={hoveredConnectionRef}
            onSelectNode={onSelectNode}
          />

          {galaxies.map((galaxy) => (
            <KnowledgeGalaxy
              key={galaxy.id}
              galaxy={galaxy}
              nodes={nodesByGalaxy[galaxy.id] ?? []}
              filteredNodeIds={filteredNodeIds}
              aiHighlightedNodeIds={aiHighlightedNodeIds}
              connectedRelationshipMap={connectedRelationshipMap}
              quality={settings.quality}
              motionEnabled={settings.motionEnabled}
              showOrbits={settings.showOrbits}
              isActive={activeGalaxyId === galaxy.id}
              isDimmed={activeGalaxyId !== null && activeGalaxyId !== galaxy.id}
              selectedNodeId={activeGalaxyId === galaxy.id ? selectedNodeId : null}
              onHoverChange={onHoverGalaxy}
              onEnterGalaxy={onEnterGalaxy}
              onSelectNode={onSelectNode}
              hoveredNodeCalloutRef={hoveredNodeCalloutRef}
            />
          ))}

          <AmbientDust
            quality={settings.quality}
            motionEnabled={settings.motionEnabled}
          />

          <CameraController
            galaxies={galaxies}
            resetCounter={resetCounter}
            activeGalaxyId={activeGalaxyId}
            hoveredGalaxyId={hoveredGalaxyId}
            selectedNodeId={selectedNodeId}
            nodes={nodes}
            starCount={starCount}
            onTelemetryUpdate={onTelemetryUpdate}
          />

          <GalaxyScreenProjector
            galaxies={galaxies}
            activeGalaxyId={activeGalaxyId}
            hoveredGalaxyId={hoveredGalaxyId}
            showLabels={settings.showLabels}
            projectionRefs={projectionRefs}
            hoveredNodeCalloutRef={hoveredNodeCalloutRef}
            hoveredConnectionRef={hoveredConnectionRef}
          />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
});
