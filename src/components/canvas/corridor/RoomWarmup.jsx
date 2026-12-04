import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { isSanityDataLoaded } from '../../../data/museumData';
import { watch } from '../../../museumWatch/monitor';

// The entrance and corridor can render even when shader precompilation fails.
const RoomWarmup = ({ onWarmupComplete, isLowTier }) => {
    const frameCount = useRef(0);
    const started = useRef(false);
    const deadline = useRef();
    const frame = useRef();
    const { gl, scene, camera } = useThree();

    useEffect(() => () => {
        clearTimeout(deadline.current);
        cancelAnimationFrame(frame.current);
    }, []);

    useFrame(() => {
        if (started.current || !isSanityDataLoaded()) return;
        frameCount.current++;
        if (frameCount.current < (isLowTier ? 1 : 3)) return;
        started.current = true;

        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            clearTimeout(deadline.current);
            frame.current = requestAnimationFrame(() => onWarmupComplete?.());
        };
        const report = (error, type) => watch.capture(error, {
            source: 'webgl', component: 'shader-warmup', type, severity: 'warning',
        });

        if (isLowTier) {
            finish();
            return;
        }

        // Finish loading anyway if compilation stops making progress.
        deadline.current = setTimeout(() => {
            report(undefined, 'ShaderWarmupTimeout');
            finish();
        }, 3500);
        try {
            // Same as three's compileAsync, but its ready-check (a timer that calls
            // material.currentProgram.isReady()) throws uncaught when a material is
            // replaced in between (e.g. troika text). Here such materials are skipped.
            const pending = gl.compile(scene, camera, scene);
            const check = () => {
                if (finished) return;
                try {
                    for (const m of pending) {
                        const program = gl.properties.get(m).currentProgram;
                        if (!program || program.isReady()) pending.delete(m);
                    }
                } catch (error) {
                    report(error, 'ShaderWarmupError');
                    finish();
                    return;
                }
                if (pending.size) setTimeout(check, 10);
                else finish();
            };
            check();
        } catch (error) {
            report(error, 'ShaderWarmupError');
            finish();
        }
    });

    return null;
};

export default RoomWarmup;
