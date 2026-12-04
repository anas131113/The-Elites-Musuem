import { Suspense, useCallback } from 'react';

import InfiniteCorridorManager from './corridor/InfiniteCorridorManager';
import EntranceDoors from './entrance/EntranceDoors';
import EmptyCorridor from './entrance/EmptyCorridor';
import RoomWarmup from './corridor/RoomWarmup';
import useInfiniteCamera from '../../hooks/useInfiniteCamera';

import { useScene } from '../../context/SceneContext';

import CyberRoom from '../../escape/CyberRoom';
import { useEscape } from '../../escape/escapeStore';
import { useDefiOverlay } from '../../lib/defiOverlay';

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
const Experience = ({ onSceneReady }) => {
    // Use SceneContext for room state
    const { hasEntered, markEntered, enterRoom, isTeleporting, isInRoom } = useScene();

    // A défi app open over the museum: the corridor ignores scroll / keys / mouse
    const defiOverlayOpen = Boolean(useDefiOverlay());

    // Camera control - both scroll and parallax only work after entering
    // Disable during teleporting to prevent scroll interference
    const { setCameraOverride } = useInfiniteCamera({
        segmentLength: 80,
        scrollSpeed: 0.025,
        parallaxIntensity: 0.4,
        smoothing: 0.06,
        scrollEnabled: hasEntered && !isTeleporting && !isInRoom && !defiOverlayOpen,
        parallaxEnabled: hasEntered && !isTeleporting && !isInRoom && !defiOverlayOpen
    });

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

    const inCyberRoom = useEscape((s) => s.inRoom);

    return (
        <>
            <RoomWarmup onWarmupComplete={onSceneReady} />

            {/* === EMPTY CORRIDOR (provides context during entrance) === */}
            {!hasEntered && (
                <EmptyCorridor />
            )}

            {/* === ENTRANCE DOORS (visible until entered) === */}
            {!hasEntered && (
                <EntranceDoors
                    position={[0, 0, ENTRANCE_DOORS_Z]}
                    onComplete={handleEntranceComplete}
                />
            )}



            {/* === INFINITE CORRIDOR (segment -1 SegmentDoors hidden during entrance) === */}
            {/* Hidden (not unmounted) while the visitor is in the Cyber room */}
            <group visible={!inCyberRoom}>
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

            {/* TeleportRoom removed: no 3D rooms anymore (map links go to the défis) */}
        </>
    );
};

export default Experience;

