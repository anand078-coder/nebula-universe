import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type {
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  NeuralConnection,
} from '../../types/universe';
import { RELATIONSHIP_META } from '../../data/relationshipTypes';
import {
  computeGalaxyNodePositions,
  localToWorldNodePosition,
} from '../../utils/nodePositioning';

export interface HoveredConnectionCallout {
  connection: NeuralConnection;
  sourceNode: KnowledgeNode;
  targetNode: KnowledgeNode;
  worldPos: THREE.Vector3;
}

interface NeuralPathwaysLayerProps {
  galaxies: KnowledgeGalaxyDef[];
  nodes: KnowledgeNode[];
  connections: NeuralConnection[];
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  selectedNodeId: string | null;
  aiHighlightedConnectionIds: Set<string>;
  showConnections: boolean;
  motionEnabled: boolean;
  hoveredConnectionRef: React.MutableRefObject<HoveredConnectionCallout | null>;
  onSelectNode: (node: KnowledgeNode) => void;
}

interface BuiltPathway {
  connection: NeuralConnection;
  sourceNode: KnowledgeNode;
  targetNode: KnowledgeNode;
  isCrossGalaxy: boolean;
  curve: THREE.QuadraticBezierCurve3;
  points: [number, number, number][];
  midpoint: THREE.Vector3;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const PULSE_CONE_GEO = new THREE.ConeGeometry(0.13, 0.34, 10);
const PULSE_SPHERE_GEO = new THREE.SphereGeometry(0.12, 10, 10);
const PULSE_TENSION_GEO = new THREE.SphereGeometry(0.11, 10, 10);

const AnimatedPathwayItem = memo(function AnimatedPathwayItem({
  item,
  isHighlighted,
  isDimmed,
  isHovered,
  motionEnabled,
  onHoverItem,
  onClickItem,
}: {
  item: BuiltPathway;
  isHighlighted: boolean;
  isDimmed: boolean;
  isHovered: boolean;
  motionEnabled: boolean;
  onHoverItem: (item: BuiltPathway, hovered: boolean) => void;
  onClickItem: (item: BuiltPathway) => void;
}) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const pulseBRef = useRef<THREE.Mesh>(null);
  const meta = RELATIONSHIP_META[item.connection.relationshipType];

  const phaseOffset = useMemo(() => {
    let h = 0;
    for (let i = 0; i < item.connection.id.length; i++) {
      h += item.connection.id.charCodeAt(i);
    }
    return (h % 100) / 100;
  }, [item.connection.id]);

  const tmpPos = useRef(new THREE.Vector3());
  const tmpTan = useRef(new THREE.Vector3());
  const tmpQuat = useRef(new THREE.Quaternion());

  useFrame((state) => {
    const showPulse = !isDimmed && (isHighlighted || isHovered || item.isCrossGalaxy);
    if (!showPulse) {
      if (pulseRef.current) pulseRef.current.visible = false;
      if (pulseBRef.current) pulseBRef.current.visible = false;
      return;
    }

    const speed = isHighlighted || isHovered ? meta.pulseSpeed * 1.35 : meta.pulseSpeed * 0.7;
    const t = motionEnabled
      ? (state.clock.elapsedTime * speed + phaseOffset) % 1
      : 0.55;

    if (pulseRef.current) {
      pulseRef.current.visible = true;
      item.curve.getPointAt(t, tmpPos.current);
      pulseRef.current.position.copy(tmpPos.current);

      if (meta.directional) {
        item.curve.getTangentAt(t, tmpTan.current).normalize();
        tmpQuat.current.setFromUnitVectors(UP_VEC, tmpTan.current);
        pulseRef.current.quaternion.copy(tmpQuat.current);
      }
    }

    // Secondary opposing pulse for 'Contradicts' tension
    if (pulseBRef.current) {
      if (item.connection.relationshipType === 'Contradicts') {
        pulseBRef.current.visible = true;
        const tRev = motionEnabled ? 1 - t : 0.45;
        item.curve.getPointAt(tRev, tmpPos.current);
        pulseBRef.current.position.copy(tmpPos.current);
      } else {
        pulseBRef.current.visible = false;
      }
    }
  });

  const opacity = isHovered
    ? 0.96
    : isHighlighted
      ? 0.85
      : isDimmed
        ? 0.05
        : item.isCrossGalaxy
          ? 0.28
          : 0.22;

  const lineWidth = isHovered ? 2.8 : isHighlighted ? 2.15 : 1.05;
  const pulseScale = isHovered || isHighlighted ? 1.0 : 0.72;

  return (
    <group>
      <Line
        points={item.points}
        color={meta.color}
        lineWidth={lineWidth}
        dashed={meta.dashed}
        dashSize={0.55}
        gapSize={0.32}
        transparent
        opacity={opacity}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          onHoverItem(item, true);
        }}
        onPointerOut={() => onHoverItem(item, false)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onClickItem(item);
        }}
      />

      {/* Primary animated directional cone or pulse orb */}
      <mesh
        ref={pulseRef}
        scale={pulseScale}
        visible={false}
        geometry={meta.directional ? PULSE_CONE_GEO : PULSE_SPHERE_GEO}
      >
        <meshBasicMaterial
          color={isHovered || isHighlighted ? '#ffffff' : meta.color}
          transparent
          opacity={isHovered || isHighlighted ? 0.95 : 0.65}
          depthWrite={false}
        />
      </mesh>

      {/* Secondary opposing tension pulse for 'Contradicts' */}
      <mesh
        ref={pulseBRef}
        scale={pulseScale * 0.92}
        visible={false}
        geometry={PULSE_TENSION_GEO}
      >
        <meshBasicMaterial
          color={meta.color}
          transparent
          opacity={isHovered || isHighlighted ? 0.88 : 0.55}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});

export const NeuralPathwaysLayer = memo(function NeuralPathwaysLayer({
  galaxies,
  nodes,
  connections,
  activeGalaxyId,
  hoveredGalaxyId,
  selectedNodeId,
  aiHighlightedConnectionIds,
  showConnections,
  motionEnabled,
  hoveredConnectionRef,
  onSelectNode,
}: NeuralPathwaysLayerProps) {
  const [hoveredConnId, setHoveredConnId] = useState<string | null>(null);

  useEffect(() => {
    if (hoveredConnId) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [hoveredConnId]);

  useEffect(() => {
    setHoveredConnId(null);
    hoveredConnectionRef.current = null;
  }, [activeGalaxyId, hoveredConnectionRef]);

  // Compute world positions for every node across all galaxies
  const nodeWorldData = useMemo(() => {
    const map = new Map<string, { node: KnowledgeNode; worldPos: THREE.Vector3 }>();
    for (const galaxy of galaxies) {
      const galaxyNodes = nodes.filter((n) => n.category === galaxy.id);
      const placements = computeGalaxyNodePositions(galaxyNodes, galaxy);
      for (const p of placements) {
        map.set(p.node.id, {
          node: p.node,
          worldPos: localToWorldNodePosition(p.localPosition, galaxy),
        });
      }
    }
    return map;
  }, [galaxies, nodes]);

  const pathways = useMemo(() => {
    const built: BuiltPathway[] = [];
    for (const conn of connections) {
      const src = nodeWorldData.get(conn.sourceId);
      const dst = nodeWorldData.get(conn.targetId);
      if (!src || !dst) continue;

      const isCrossGalaxy = src.node.category !== dst.node.category;
      const mid = src.worldPos.clone().add(dst.worldPos).multiplyScalar(0.5);
      const dist = src.worldPos.distanceTo(dst.worldPos);
      // Graceful arc lift proportional to pathway length so lines clear galaxy cores
      mid.y += Math.min(8.5, Math.max(0.65, dist * (isCrossGalaxy ? 0.16 : 0.14)));

      const curve = new THREE.QuadraticBezierCurve3(
        src.worldPos.clone(),
        mid,
        dst.worldPos.clone(),
      );
      const segments = isCrossGalaxy ? 40 : 24;
      const points = curve.getPoints(segments).map(
        (pt) => [pt.x, pt.y, pt.z] as [number, number, number],
      );

      built.push({
        connection: conn,
        sourceNode: src.node,
        targetNode: dst.node,
        isCrossGalaxy,
        curve,
        points,
        midpoint: curve.getPointAt(0.5),
      });
    }
    return built;
  }, [connections, nodeWorldData]);

  // Filter down to relevant pathways to prevent visual clutter
  const visiblePathways = useMemo(() => {
    return pathways.filter((item) => {
      const touchesSelected =
        selectedNodeId !== null &&
        (item.connection.sourceId === selectedNodeId ||
          item.connection.targetId === selectedNodeId);
      const isAiHighlighted = aiHighlightedConnectionIds.has(item.connection.id);

      if (touchesSelected || isAiHighlighted) return true;

      if (!showConnections) return false;

      if (selectedNodeId !== null) {
        // When inspecting a node, hide unrelated universe clutter; keep only faint local links in same galaxy
        if (!activeGalaxyId) return false;
        return (
          item.sourceNode.category === activeGalaxyId &&
          item.targetNode.category === activeGalaxyId
        );
      }

      if (activeGalaxyId === null) {
        // Universe Overview: show cross-galaxy pathways only
        return item.isCrossGalaxy;
      }

      // Active galaxy interior: show pathways anchored in this galaxy
      return (
        item.sourceNode.category === activeGalaxyId ||
        item.targetNode.category === activeGalaxyId
      );
    });
  }, [pathways, selectedNodeId, aiHighlightedConnectionIds, showConnections, activeGalaxyId]);

  const handleHoverItem = useCallback(
    (item: BuiltPathway, hovering: boolean) => {
      if (hovering) {
        setHoveredConnId(item.connection.id);
        hoveredConnectionRef.current = {
          connection: item.connection,
          sourceNode: item.sourceNode,
          targetNode: item.targetNode,
          worldPos: item.midpoint.clone(),
        };
      } else {
        setHoveredConnId((prev) =>
          prev === item.connection.id ? null : prev,
        );
        if (hoveredConnectionRef.current?.connection.id === item.connection.id) {
          hoveredConnectionRef.current = null;
        }
      }
    },
    [hoveredConnectionRef],
  );

  const handleClickItem = useCallback(
    (item: BuiltPathway) => {
      if (selectedNodeId === item.sourceNode.id) {
        onSelectNode(item.targetNode);
      } else if (selectedNodeId === item.targetNode.id) {
        onSelectNode(item.sourceNode);
      } else {
        onSelectNode(item.targetNode);
      }
    },
    [selectedNodeId, onSelectNode],
  );

  return (
    <group>
      {visiblePathways.map((item) => {
        const touchesSelected =
          selectedNodeId !== null &&
          (item.connection.sourceId === selectedNodeId ||
            item.connection.targetId === selectedNodeId);
        const isAiHighlighted = aiHighlightedConnectionIds.has(item.connection.id);

        const touchesHoveredGalaxy =
          activeGalaxyId === null &&
          hoveredGalaxyId !== null &&
          (item.sourceNode.category === hoveredGalaxyId ||
            item.targetNode.category === hoveredGalaxyId);

        const isHovered = hoveredConnId === item.connection.id;
        const isHighlighted = touchesSelected || touchesHoveredGalaxy || isAiHighlighted;
        const isDimmed = selectedNodeId !== null && !touchesSelected && !isAiHighlighted;

        return (
          <AnimatedPathwayItem
            key={item.connection.id}
            item={item}
            isHighlighted={isHighlighted}
            isDimmed={isDimmed}
            isHovered={isHovered}
            motionEnabled={motionEnabled}
            onHoverItem={handleHoverItem}
            onClickItem={handleClickItem}
          />
        );
      })}
    </group>
  );
});
