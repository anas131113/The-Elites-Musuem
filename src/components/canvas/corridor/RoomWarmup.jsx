import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Wait until the shared scene has rendered a frame before revealing the entrance.
export default function RoomWarmup({ onWarmupComplete }) {
    const frames = useRef(0);
    useFrame(() => {
        if (frames.current >= 2) return;
        frames.current += 1;
        if (frames.current === 2) onWarmupComplete?.();
    });
    return null;
}
