import { useState, useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

import InfiniteCorridorManager from './corridor/InfiniteCorridorManager';
import EntranceDoors from './entrance/EntranceDoors';
import EmptyCorridor from './entrance/EmptyCorridor';
import RoomWarmup from './corridor/RoomWarmup';
import useInfiniteCamera from '../../hooks/useInfiniteCamera';
import SignSystem from './entrance/SignSystem';
import { useScene } from '../../context/SceneContext';
import { Suspense } from 'react';
import CyberRoom from '../../escape/CyberRoom';
import AtelierRoom from '../../atelier/AtelierRoom';
import { useAtelier, getAtelier } from '../../atelier/atelierStore';
import { enterAtelier } from '../../atelier/atelierFlow';
import { DEFI_OPEN_ROOM_EVENT } from '../../lib/defiNavigation';
import { getEscape } from '../../escape/escapeStore';
import { useEscape } from '../../escape/escapeStore';

// Positioning:
// - Segment -1's SegmentDoors are at Z=15
// - Entrance doors at Z=22 (in front of segment doors)
// - Hero title at Z≈5.5
// - Camera starts at Z=28, ends at Z=8 (in front of avatar)
const ENTRANCE_DOORS_Z = 22;

/**
 * Experience Component
 * 
 * Flow:
 * 1. Preloader fades out -> user sees 3D entrance doors
 * 2. Click doors -> they open + camera flies through
 * 3. Behind doors: infinite corridor with the hero title
 */
const Experience = ({ isLoaded, onSceneReady, performanceTier }) => {
    // Use SceneContext for room state
    const { hasEntered, markEntered, enterRoom, isTeleporting, isInRoom, pendingDoorClick } = useScene();

    const { camera } = useThree();

    // Camera control - both scroll and parallax only work after entering
    // Disable during teleporting to prevent scroll interference
    const { setCameraOverride } = useInfiniteCamera({
        segmentLength: 80,
        scrollSpeed: 0.025,
        parallaxIntensity: 0.4,
        smoothing: 0.06,
        scrollEnabled: hasEntered && !isTeleporting && !isInRoom,
        parallaxEnabled: hasEntered && !isTeleporting && !isInRoom
    });

    // Map / ★ menu → a défi built into the museum (today: the DocAgent Atelier).
    // The doors do this themselves (DoorSection); here we take the camera,
    // enter the room, and give the corridor view back on exit.
    useEffect(() => {
        const onOpen = (e) => {
            if (e.detail?.id !== 'docagent' || !hasEntered) return;
            if (getAtelier().inRoom || getEscape().inRoom || getEscape().keypadOpen) return;
            const saved = { p: camera.position.clone(), r: camera.rotation.clone() };
            setCameraOverride(true);
            enterAtelier({
                anchorZ: camera.position.z,
                onExit: () => {
                    camera.position.copy(saved.p);
                    camera.rotation.copy(saved.r);
                    setCameraOverride(false);
                },
            });
        };
        window.addEventListener(DEFI_OPEN_ROOM_EVENT, onOpen);
        return () => window.removeEventListener(DEFI_OPEN_ROOM_EVENT, onOpen);
    }, [camera, hasEntered, setCameraOverride]);

    // NOTE: Camera override is now managed directly by DoorSection.jsx
    // We removed the useEffect that was calling setCameraOverride here because
    // it conflicted with DoorSection's direct control and caused camera jumps.
    // The scrollEnabled/parallaxEnabled props already handle disabling scroll when in room.


    // Handle entrance complete
    const handleEntranceComplete = useCallback(() => {
        markEntered();
    }, [markEntered]);

    // Handle door enter from inside corridor
    const handleDoorEnter = useCallback((doorId) => {
        enterRoom(doorId);
        // console.log('Entering:', doorId);
    }, [enterRoom]);

    // Optimization: Low tier has simpler lighting
    const isLowTier = performanceTier === 'LOW';
    const inCyberRoom = useEscape((s) => s.inRoom);
    const inAtelier = useAtelier((s) => s.inRoom);

    return (
        <>
            {/* === ROOM WARM-UP (pre-renders all rooms off-screen during preloader) === */}
            {/* RoomWarmup mounts all 4 rooms 500 units below, compiles shaders via gl.compile(), 
                then self-destructs and signals onSceneReady. This ensures both corridor segments
                AND room shaders are pre-compiled before the user starts interacting. */}
            <RoomWarmup onWarmupComplete={onSceneReady} isLowTier={isLowTier} />

            {/* === GLOBAL LIGHTING === */}
            {/* <ambientLight intensity={isLowTier ? 2.5 : 2.2} /> */}
            {/* <directionalLight
                position={[5, 10, 5]}
                intensity={0.8}
                color="#acacac"
                castShadow={!isLowTier}
                shadow-mapSize={[1024, 1024]}
            /> */}
            {/* <directionalLight position={[-5, 8, -10]} intensity={0.4} color="#ffffff" /> */}

            {/* === EMPTY CORRIDOR (provides context during entrance) === */}
            {!hasEntered && (
                <EmptyCorridor camera={camera} />
            )}

            {/* === ENTRANCE DOORS (visible until entered) === */}
            {!hasEntered && (
                <EntranceDoors
                    position={[0, 0, ENTRANCE_DOORS_Z]}
                    onComplete={handleEntranceComplete}
                />
            )}

            {/* Separate SignSystem to avoid fragment nesting issues if any */}
            {!hasEntered && (
                <SignSystem position={[0, 0, ENTRANCE_DOORS_Z]} />
            )}

            {/* === INFINITE CORRIDOR (segment -1 SegmentDoors hidden during entrance) === */}
            {/* Hidden (not unmounted) while the visitor is in the Cyber room or the Atelier */}
            <group visible={!inCyberRoom && !inAtelier}>
                <InfiniteCorridorManager
                    onDoorEnter={handleDoorEnter}
                    hideDoorsForSegments={hasEntered ? [] : [-1]} // Hide segment -1's doors until entered
                    clipSegmentNeg1={!hasEntered} // Clip segment -1 visualization until entered
                    setCameraOverride={setCameraOverride}
                />
            </group>

            {/* === CYBER ESCAPE ROOM (behind the SALLE CYBER door) === */}
            {inCyberRoom && (
                <Suspense fallback={null}>
                    <CyberRoom />
                </Suspense>
            )}

            {/* === ATELIER DU CONSERVATEUR (DocAgent, behind the studio door) === */}
            {inAtelier && (
                <Suspense fallback={null}>
                    <AtelierRoom />
                </Suspense>
            )}

            {/* TeleportRoom removed: no 3D rooms anymore (map links go to the défis) */}
        </>
    );
};

export default Experience;

