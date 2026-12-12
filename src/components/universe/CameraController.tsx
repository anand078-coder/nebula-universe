import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type {
  GalaxyCategoryId,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  TelemetryState,
} from '../../types/universe';
import {
  computeGalaxyNodePositions,
  localToWorldNodePosition,
} from '../../utils/nodePositioning';

export const DEFAULT_CAMERA_POSITION = new THREE.Vector3(0, 32, 70);
export const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0, 0);

function getOverviewPosition(width: number, height: number): THREE.Vector3 {
  const aspect = width / Math.max(height, 1);
  const scale = aspect < 0.85 ? Math.min(1.88, 0.96 / aspect) : 1;
  return DEFAULT_CAMERA_POSITION.clone().multiplyScalar(scale);
}

interface CameraControllerProps {
  galaxies: KnowledgeGalaxyDef[];
  resetCounter: number;
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
  selectedNodeId: string | null;
  nodes: KnowledgeNode[];
  starCount: number;
  onTelemetryUpdate: (telemetry: TelemetryState) => void;
}

function formatRightAscension(azimuthRad: number): string {
  const normalized = ((azimuthRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const totalHours = (normalized / (Math.PI * 2)) * 24;
  const hrs = Math.floor(totalHours);
  const mins = Math.floor((totalHours - hrs) * 60);
  const secs = Math.floor(((totalHours - hrs) * 60 - mins) * 60);
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function formatDeclination(elevationRad: number): string {
  const deg = THREE.MathUtils.radToDeg(elevationRad);
  const sign = deg >= 0 ? '+' : '-';
  const absDeg = Math.abs(deg);
  const d = Math.floor(absDeg);
  const m = Math.floor((absDeg - d) * 60);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}'`;
}

function resolveSectorName(
  dist: number,
  activeGalaxyId: GalaxyCategoryId | null,
  galaxies: KnowledgeGalaxyDef[],
): string {
  if (activeGalaxyId) {
    const galaxy = galaxies.find((g) => g.id === activeGalaxyId);
    if (galaxy) return `${galaxy.designation} · ${galaxy.name.toUpperCase()}`;
  }
  if (dist < 14) return 'PRIMORDIAL ORIGIN CORE';
  if (dist < 150) return 'LOCAL SUPERCLUSTER';
  return 'DEEP EXTRAGALACTIC RIM';
}

export function CameraController({
  galaxies,
  resetCounter,
  activeGalaxyId,
  hoveredGalaxyId,
  selectedNodeId,
  nodes,
  starCount,
  onTelemetryUpdate,
}: CameraControllerProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();

  const isTransitioningRef = useRef(true);
  const desiredPosRef = useRef(getOverviewPosition(size.width, size.height));
  const desiredTargetRef = useRef(DEFAULT_CAMERA_TARGET.clone());
  const prevActiveGalaxyRef = useRef<GalaxyCategoryId | null>(null);
  const prevSelectedNodeRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  const lastTelemetryTimeRef = useRef(0);
  const frameCounterRef = useRef(0);
  const fpsAccumulatorRef = useRef(0);
  const lastFpsRef = useRef(60);
  const prevTelemetryRef = useRef<TelemetryState | null>(null);

  const tmpSpherical = useRef(new THREE.Spherical());

  // Initial cinematic fly-in on mount
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const overviewPos = getOverviewPosition(size.width, size.height);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      camera.position.copy(overviewPos);
      desiredPosRef.current.copy(overviewPos);
      desiredTargetRef.current.copy(DEFAULT_CAMERA_TARGET);
      isTransitioningRef.current = false;
    } else {
      camera.position
        .copy(overviewPos)
        .multiplyScalar(1.36)
        .add(new THREE.Vector3(-10, 12, 0));
      desiredPosRef.current.copy(overviewPos);
      desiredTargetRef.current.copy(DEFAULT_CAMERA_TARGET);
      isTransitioningRef.current = true;
    }
  }, [camera, size.width, size.height]);

  // Smooth camera reset to Universe Overview
  useEffect(() => {
    if (resetCounter === 0) return;
    desiredPosRef.current.copy(getOverviewPosition(size.width, size.height));
    desiredTargetRef.current.copy(DEFAULT_CAMERA_TARGET);
    isTransitioningRef.current = true;
  }, [resetCounter, size.width, size.height]);

  // Enter / Switch / Exit galaxy transitions
  useEffect(() => {
    const prevId = prevActiveGalaxyRef.current;
    prevActiveGalaxyRef.current = activeGalaxyId;

    if (activeGalaxyId && prevId !== activeGalaxyId && !selectedNodeId) {
      const galaxy = galaxies.find((g) => g.id === activeGalaxyId);
      if (!galaxy) return;

      const center = new THREE.Vector3(...galaxy.position);
      const radialOut = center.clone().normalize();
      if (radialOut.lengthSq() < 0.001) radialOut.set(0, 0, 1);
      const lateral = new THREE.Vector3(-radialOut.z, 0, radialOut.x).normalize();

      const aspect = size.width / Math.max(size.height, 1);
      const portraitBoost = aspect < 0.85 ? 1.32 : 1;
      const viewDist = galaxy.radius * 1.38 * portraitBoost;
      desiredTargetRef.current.copy(center);
      desiredPosRef.current
        .copy(center)
        .addScaledVector(radialOut, viewDist * 0.72)
        .addScaledVector(lateral, viewDist * 0.34)
        .add(new THREE.Vector3(0, galaxy.radius * 0.62 * portraitBoost, 0));

      isTransitioningRef.current = true;
    } else if (!activeGalaxyId && prevId !== null) {
      desiredPosRef.current.copy(getOverviewPosition(size.width, size.height));
      desiredTargetRef.current.copy(DEFAULT_CAMERA_TARGET);
      isTransitioningRef.current = true;
    }
  }, [activeGalaxyId, selectedNodeId, galaxies, size.width, size.height]);

  // Smoothly frame a selected node inside its galaxy
  useEffect(() => {
    const prevNodeId = prevSelectedNodeRef.current;
    prevSelectedNodeRef.current = selectedNodeId;
    if (!selectedNodeId || prevNodeId === selectedNodeId || !activeGalaxyId) return;

    const galaxy = galaxies.find((g) => g.id === activeGalaxyId);
    if (!galaxy) return;

    const galaxyNodes = nodes.filter((n) => n.category === galaxy.id);
    const placements = computeGalaxyNodePositions(galaxyNodes, galaxy);
    const match = placements.find((p) => p.node.id === selectedNodeId);
    if (!match) return;

    const worldNodePos = localToWorldNodePosition(match.localPosition, galaxy);
    const galaxyCenter = new THREE.Vector3(...galaxy.position);
    const outward = worldNodePos.clone().sub(galaxyCenter);
    if (outward.lengthSq() < 0.01) outward.set(0, 0.3, 1);
    outward.normalize();
    const lateral = new THREE.Vector3(-outward.z, 0.25, outward.x).normalize();

    desiredTargetRef.current.copy(worldNodePos);
    desiredPosRef.current
      .copy(worldNodePos)
      .addScaledVector(outward, 3.1)
      .addScaledVector(lateral, 2.2)
      .add(new THREE.Vector3(0, 1.35, 0));

    isTransitioningRef.current = true;
  }, [selectedNodeId, activeGalaxyId, galaxies, nodes]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const handleUserStart = () => {
      isTransitioningRef.current = false;
    };

    controls.addEventListener('start', handleUserStart);
    return () => {
      controls.removeEventListener('start', handleUserStart);
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    if (!controls) return;

    if (isTransitioningRef.current) {
      const speed = selectedNodeId ? 3.8 : activeGalaxyId ? 3.2 : 2.9;
      const factor = 1 - Math.exp(-speed * dt);
      camera.position.lerp(desiredPosRef.current, factor);
      controls.target.lerp(desiredTargetRef.current, factor);

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.07 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.05
      ) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredTargetRef.current);
        isTransitioningRef.current = false;
      }
    }

    controls.update();

    frameCounterRef.current += 1;
    fpsAccumulatorRef.current += delta;
    if (fpsAccumulatorRef.current >= 0.5) {
      lastFpsRef.current = Math.round(frameCounterRef.current / fpsAccumulatorRef.current);
      frameCounterRef.current = 0;
      fpsAccumulatorRef.current = 0;
    }

    const elapsed = state.clock.elapsedTime;
    if (elapsed - lastTelemetryTimeRef.current >= 0.2) {
      lastTelemetryTimeRef.current = elapsed;

      tmpSpherical.current.setFromVector3(camera.position);
      const distFromOrigin = tmpSpherical.current.radius;
      const distFromTarget = camera.position.distanceTo(controls.target);
      const elevationRad = Math.PI / 2 - tmpSpherical.current.phi;

      const overviewPos = getOverviewPosition(size.width, size.height);
      const isDefaultView =
        !activeGalaxyId &&
        camera.position.distanceTo(overviewPos) < 1.2 &&
        controls.target.distanceTo(DEFAULT_CAMERA_TARGET) < 0.7;

      const nextTelemetry: TelemetryState = {
        ra: formatRightAscension(tmpSpherical.current.theta),
        dec: formatDeclination(elevationRad),
        distanceKly: Number(
          ((activeGalaxyId ? distFromTarget : distFromOrigin) * 1.48).toFixed(1),
        ),
        sector: resolveSectorName(distFromOrigin, activeGalaxyId, galaxies),
        fps: lastFpsRef.current,
        starCount,
        isDefaultView,
        activeGalaxyId,
        hoveredGalaxyId,
        selectedNodeId,
      };

      const prev = prevTelemetryRef.current;
      if (
        !prev ||
        prev.ra !== nextTelemetry.ra ||
        prev.dec !== nextTelemetry.dec ||
        prev.distanceKly !== nextTelemetry.distanceKly ||
        prev.sector !== nextTelemetry.sector ||
        prev.fps !== nextTelemetry.fps ||
        prev.starCount !== nextTelemetry.starCount ||
        prev.isDefaultView !== nextTelemetry.isDefaultView ||
        prev.activeGalaxyId !== nextTelemetry.activeGalaxyId ||
        prev.hoveredGalaxyId !== nextTelemetry.hoveredGalaxyId ||
        prev.selectedNodeId !== nextTelemetry.selectedNodeId
      ) {
        prevTelemetryRef.current = nextTelemetry;
        onTelemetryUpdate(nextTelemetry);
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.048}
      rotateSpeed={0.62}
      zoomSpeed={0.88}
      panSpeed={0.65}
      minDistance={activeGalaxyId ? 1.6 : 10}
      maxDistance={activeGalaxyId ? 26 : 195}
      enablePan
    />
  );
}
