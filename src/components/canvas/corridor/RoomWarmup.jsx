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

        // A driver callback can throw outside the compileAsync promise and leave
        // it pending. Finish loading if compilation stops making progress.
        deadline.current = setTimeout(() => {
            report(undefined, 'ShaderWarmupTimeout');
            finish();
        }, 3500);
        try {
            if (gl.compileAsync) {
                gl.compileAsync(scene, camera, scene).then(finish, (error) => {
                    report(error, 'ShaderWarmupError');
                    finish();
                });
            } else {
                gl.compile(scene, camera);
                finish();
            }
        } catch (error) {
            report(error, 'ShaderWarmupError');
            finish();
        }
    });

    return null;
};

export default RoomWarmup;
