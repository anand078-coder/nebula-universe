import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { KnowledgeNode, NodeType, RelationshipType } from '../../types/universe';
import { getNodeVisualRadius, NODE_TYPE_META } from '../../data/nodeTypes';
import { RELATIONSHIP_META } from '../../data/relationshipTypes';
import { createRadialGlowTexture } from '../../utils/textures';

export interface ActiveNodeCallout {
  node: KnowledgeNode;
  worldPos: THREE.Vector3;
}

const GLOW_TEXTURE_CACHE = new Map<NodeType, THREE.CanvasTexture>();

// Shared unit-scale WebGL geometries reused across all knowledge nodes
const UNIT_SPHERE_20 = new THREE.SphereGeometry(1, 20, 20);
const UNIT_SPHERE_14 = new THREE.SphereGeometry(1, 14, 14);
const UNIT_OCTAHEDRON = new THREE.OctahedronGeometry(1.15, 0);
const UNIT_DODECAHEDRON = new THREE.DodecahedronGeometry(1.05, 0);
const UNIT_RING_IDEA = new THREE.RingGeometry(1.5, 1.68, 28);
const UNIT_RING_PROJECT = new THREE.RingGeometry(1.45, 2.1, 36);
const UNIT_RING_RETICLE = new THREE.RingGeometry(1.0, 1.13, 40);
const UNIT_TORUS_RESOURCE = new THREE.TorusGeometry(1.38, 0.14, 10, 32);
const UNIT_TORUS_RESEARCH = new THREE.TorusGeometry(1.55, 0.06, 8, 32);
const UNIT_HITBOX_SPHERE = new THREE.SphereGeometry(1, 10, 10);

function getNodeGlowTexture(nodeType: NodeType): THREE.CanvasTexture {
  const existing = GLOW_TEXTURE_CACHE.get(nodeType);
  if (existing) return existing;
  const meta = NODE_TYPE_META[nodeType];
  const tex = createRadialGlowTexture('#ffffff', meta.color, meta.glowColor);
  GLOW_TEXTURE_CACHE.set(nodeType, tex);
  return tex;
}

interface KnowledgeNodeMeshProps {
  node: KnowledgeNode;
  localPosition: THREE.Vector3;
  isActiveGalaxy: boolean;
  hasSelectedNode: boolean;
  isSelected: boolean;
  isAiHighlighted: boolean;
  connectedRelationship: RelationshipType | null;
  isFilterMatch: boolean;
  motionEnabled: boolean;
  onSelectNode: (node: KnowledgeNode) => void;
  onHoverNode: (callout: ActiveNodeCallout | null) => void;
}

function TypeSpecificGeometry({
  nodeType,
  radius,
  color,
  glowColor,
  emissiveIntensity,
  opacity,
  motionEnabled,
  detailed,
}: {
  nodeType: NodeType;
  radius: number;
  color: string;
  glowColor: string;
  emissiveIntensity: number;
  opacity: number;
  motionEnabled: boolean;
  detailed: boolean;
}) {
  const spinRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const transparent = opacity < 0.99;

  useFrame((state, delta) => {
    if (!motionEnabled || !detailed) return;
    const dt = Math.min(delta, 0.05);
    if (spinRef.current) {
      spinRef.current.rotation.y += dt * (nodeType === 'Person' ? 0.95 : 0.42);
      if (nodeType === 'Idea' || nodeType === 'Experience') {
        spinRef.current.rotation.x += dt * 0.24;
      }
    }
    if (pulseRef.current && nodeType === 'Idea') {
      const s = 1 + Math.sin(state.clock.elapsedTime * 3.1) * 0.08;
      pulseRef.current.scale.setScalar(s);
    }
  });

  if (nodeType === 'Idea') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh ref={pulseRef} geometry={UNIT_OCTAHEDRON}>
          <meshStandardMaterial
            color={color}
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity * 1.25}
            roughness={0.2}
            metalness={0.45}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
        {detailed && (
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={UNIT_RING_IDEA}>
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.42 * opacity}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (nodeType === 'Project') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh geometry={detailed ? UNIT_SPHERE_20 : UNIT_SPHERE_14}>
          <meshStandardMaterial
            color={color}
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity}
            roughness={0.3}
            metalness={0.3}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
        {detailed && (
          <mesh rotation={[Math.PI / 2.6, 0.28, 0]} geometry={UNIT_RING_PROJECT}>
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.55 * opacity}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (nodeType === 'Person') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh position={[0.62, 0, 0]} scale={0.64} geometry={UNIT_SPHERE_14}>
          <meshStandardMaterial
            color={color}
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity * 1.1}
            roughness={0.28}
            metalness={0.2}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
        <mesh position={[-0.62, 0, 0]} scale={0.48} geometry={UNIT_SPHERE_14}>
          <meshStandardMaterial
            color="#f8fafc"
            emissive={color}
            emissiveIntensity={emissiveIntensity * 0.9}
            roughness={0.3}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      </group>
    );
  }

  if (nodeType === 'Experience') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh geometry={UNIT_DODECAHEDRON}>
          <meshStandardMaterial
            color={color}
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity}
            roughness={0.22}
            metalness={0.55}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      </group>
    );
  }

  if (nodeType === 'Resource') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh scale={0.72} geometry={UNIT_SPHERE_14}>
          <meshStandardMaterial
            color={color}
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.4}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
        {detailed && (
          <mesh rotation={[Math.PI / 3, 0.3, 0]} geometry={UNIT_TORUS_RESOURCE}>
            <meshStandardMaterial
              color={color}
              emissive={glowColor}
              emissiveIntensity={emissiveIntensity * 0.85}
              roughness={0.25}
              metalness={0.6}
              transparent={transparent}
              opacity={opacity}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (nodeType === 'Research') {
    return (
      <group ref={spinRef} scale={radius}>
        <mesh scale={0.78} geometry={detailed ? UNIT_SPHERE_20 : UNIT_SPHERE_14}>
          <meshStandardMaterial
            color="#ffffff"
            emissive={glowColor}
            emissiveIntensity={emissiveIntensity * 1.3}
            roughness={0.2}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
        {detailed && (
          <>
            <mesh scale={1.18} geometry={UNIT_SPHERE_14}>
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.24 * opacity}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
            <mesh rotation={[0.45, 0, 0.25]} geometry={UNIT_TORUS_RESEARCH}>
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.5 * opacity}
                depthWrite={false}
              />
            </mesh>
          </>
        )}
      </group>
    );
  }

  return (
    <group ref={spinRef} scale={radius}>
      <mesh geometry={detailed ? UNIT_SPHERE_20 : UNIT_SPHERE_14}>
        <meshStandardMaterial
          color={color}
          emissive={glowColor}
          emissiveIntensity={emissiveIntensity}
          roughness={0.32}
          metalness={0.18}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
      {detailed && (
        <mesh scale={1.22} geometry={UNIT_SPHERE_14}>
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.18 * opacity}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
    </group>
  );
}

export const KnowledgeNodeMesh = memo(function KnowledgeNodeMesh({
  node,
  localPosition,
  isActiveGalaxy,
  hasSelectedNode,
  isSelected,
  isAiHighlighted,
  connectedRelationship,
  isFilterMatch,
  motionEnabled,
  onSelectNode,
  onHoverNode,
}: KnowledgeNodeMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const selRingRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const isConnectedToSelected = connectedRelationship !== null;
  const meta = NODE_TYPE_META[node.nodeType];
  const baseRadius = useMemo(() => getNodeVisualRadius(node.importance), [node.importance]);
  const glowTex = useMemo(() => getNodeGlowTexture(node.nodeType), [node.nodeType]);

  const worldPosVec = useRef(new THREE.Vector3());
  const phaseSeed = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < node.id.length; i++) sum += node.id.charCodeAt(i);
    return (sum % 100) * 0.0628;
  }, [node.id]);

  useEffect(() => {
    if (!isActiveGalaxy) {
      setHovered(false);
    }
  }, [isActiveGalaxy]);

  useEffect(() => {
    if (isActiveGalaxy && hovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [isActiveGalaxy, hovered]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const showFullDetail = isActiveGalaxy || isSelected || isAiHighlighted;
    if (!showFullDetail && !motionEnabled && !hovered && group.scale.x === 1) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    const bob =
      motionEnabled && showFullDetail
        ? Math.sin(state.clock.elapsedTime * 0.9 + phaseSeed) * 0.055
        : 0;
    group.position.set(localPosition.x, localPosition.y + bob, localPosition.z);

    const targetScale = hovered
      ? 1.32
      : isSelected
        ? 1.26
        : isAiHighlighted
          ? 1.24
          : isConnectedToSelected
            ? 1.15
            : 1.0;
    if (Math.abs(group.scale.x - targetScale) > 0.002) {
      const nextScale = THREE.MathUtils.lerp(group.scale.x, targetScale, 1 - Math.exp(-12 * dt));
      group.scale.setScalar(nextScale);
    } else if (group.scale.x !== targetScale) {
      group.scale.setScalar(targetScale);
    }

    if (selRingRef.current && motionEnabled && showFullDetail) {
      selRingRef.current.rotation.z += dt * 0.55;
    }

    if (isActiveGalaxy && hovered) {
      group.getWorldPosition(worldPosVec.current);
      worldPosVec.current.y += baseRadius * 1.45 + 0.25;
      onHoverNode({
        node,
        worldPos: worldPosVec.current.clone(),
      });
    }
  });

  // Dim unrelated nodes when a node is selected OR when a search/filter excludes this node
  const dimmedBySelection =
    hasSelectedNode && !isSelected && !isConnectedToSelected && !isAiHighlighted && !hovered;
  const dimmedByFilter = isActiveGalaxy && !isFilterMatch;
  const opacity = dimmedBySelection || dimmedByFilter ? 0.2 : 1.0;

  const emissiveIntensity = isSelected
    ? 1.5
    : hovered
      ? 1.32
      : isAiHighlighted
        ? 1.35
        : isConnectedToSelected
          ? 1.1
          : isActiveGalaxy
            ? 0.62
            : 0.45;

  const glowScale =
    baseRadius *
    (isSelected
      ? 7.6
      : hovered
        ? 6.6
        : isAiHighlighted
          ? 7.4
          : isConnectedToSelected
            ? 5.8
            : isActiveGalaxy
              ? 4.8
              : 3.4);
  const glowOpacity =
    (isSelected
      ? 0.85
      : hovered
        ? 0.74
        : isAiHighlighted
          ? 0.82
          : isConnectedToSelected
            ? 0.68
            : isActiveGalaxy
              ? 0.48
              : 0.34) * opacity;

  const ringColor = isSelected
    ? '#f8fafc'
    : isAiHighlighted
      ? '#fbbf24'
      : connectedRelationship
        ? RELATIONSHIP_META[connectedRelationship].color
        : meta.color;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isActiveGalaxy) return;
    e.stopPropagation();
    onSelectNode(node);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!isActiveGalaxy) return;
    e.stopPropagation();
    setHovered(true);
    if (groupRef.current) {
      groupRef.current.getWorldPosition(worldPosVec.current);
      worldPosVec.current.y += baseRadius * 1.45 + 0.25;
      onHoverNode({
        node,
        worldPos: worldPosVec.current.clone(),
      });
    }
  };

  const handlePointerOut = () => {
    if (hovered) {
      setHovered(false);
      onHoverNode(null);
    }
  };

  const hitboxScale = Math.max(0.32, baseRadius * 2.15);
  const reticleScale = baseRadius * (isSelected || isAiHighlighted ? 2.15 : 1.85);
  const detailed = isActiveGalaxy || isSelected || isAiHighlighted || isConnectedToSelected;

  return (
    <group
      ref={groupRef}
      position={[localPosition.x, localPosition.y, localPosition.z]}
    >
      {isActiveGalaxy && (
        <mesh
          scale={hitboxScale}
          geometry={UNIT_HITBOX_SPHERE}
          onClick={handleClick}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        >
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      <TypeSpecificGeometry
        nodeType={node.nodeType}
        radius={isActiveGalaxy ? baseRadius * 1.12 : baseRadius * 0.92}
        color={isSelected || hovered ? '#ffffff' : meta.color}
        glowColor={meta.glowColor}
        emissiveIntensity={emissiveIntensity}
        opacity={opacity}
        motionEnabled={motionEnabled}
        detailed={detailed}
      />

      <sprite scale={[glowScale, glowScale, 1]}>
        <spriteMaterial
          map={glowTex}
          transparent
          opacity={glowOpacity}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      {/* Selection, AI-Reference & Connected-Node Orbital Reticle */}
      {(isSelected || isConnectedToSelected || isAiHighlighted) && (
        <mesh
          ref={selRingRef}
          rotation={[Math.PI / 2, 0, 0]}
          scale={reticleScale}
          geometry={UNIT_RING_RETICLE}
        >
          <meshBasicMaterial
            color={ringColor}
            transparent
            opacity={isSelected || isAiHighlighted ? 0.92 : 0.72}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
});
