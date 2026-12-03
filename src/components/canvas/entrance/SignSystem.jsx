import { useRef, useMemo } from 'react';
import { Text, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SIGN_TEXT } from '../neon';

const SignSystem = (props) => {
    const groupRef = useRef();
    // Blank sign (made by scripts/clean_textures.mjs); the original sign.webp had "PORTFOLIO" painted in
    const signTexture = useTexture('/textures/entrance/sign_blank.webp');
    const mountTexture = useTexture('/textures/entrance/belka.webp');

    // Physics parameters
    const timeOffset = useMemo(() => Math.random() * 100, []);

    useFrame((state) => {
        if (groupRef.current) {
            // Simple wind sway (idle animation only)
            const time = state.clock.elapsedTime + timeOffset;
            const windSway = Math.sin(time * 2) * 0.05; // Gentle constant sway

            groupRef.current.rotation.x = windSway;
            groupRef.current.rotation.y = 0;
        }
    });

    return (
        <group {...props}>
            {/* 1. THE MOUNT (Visual Anchor) */}
            {/* Texture is horizontal, so we use Width=3.5, Height=0.4 (approx aspect ratio) */}
            {/* No rotation needed as the texture is already horizontal */}
            <mesh position={[-0.05, 2.05, 0.65]}>
                <planeGeometry args={[2.7, 0.4]} />
                <meshBasicMaterial color="#e0e0e0" map={mountTexture} transparent={true} side={THREE.DoubleSide} />
            </mesh>

            {/* 2. THE SIGN (SignGroup) */}
            {/* Positioned exactly at the center of the mounting bar */}
            <group
                ref={groupRef}
                position={[0, 1.9, 0.60]}
            >
                {/* 3. THE PIVOT FIX */}
                {/* Translate geometry DOWN so the top edge (where chains are) is at (0,0,0) of the group */}
                <mesh
                    position={[0, -0.5, 0]} // Moving down by half height (assuming height ~1)
                >
                    {/* Width 2.6 (Narrower), Height 1 */}
                    <planeGeometry args={[2, 1]} />
                    <meshBasicMaterial color="#e0e0e0"
                        map={signTexture}
                        transparent={true}
                        side={THREE.DoubleSide}
                        depthWrite={false} // Fix for seeing objects behind transparent parts
                    />
                </mesh>

                {/* Sign text. Board centre in sign_blank.webp: y = -0.155 inside the plane (+ -0.5 offset) */}
                <group position={[0, -0.655, 0.01]}>
                    <Text
                        font="/fonts/CabinSketch-Bold.ttf"
                        fontSize={0.15}
                        {...SIGN_TEXT}
                        anchorX="center"
                        anchorY="bottom"
                        position={[0, 0.01, 0]}
                        letterSpacing={0.04}
                    >
                        THE ELITES
                    </Text>
                    <Text
                        font="/fonts/CabinSketch-Bold.ttf"
                        fontSize={0.17}
                        {...SIGN_TEXT}
                        anchorX="center"
                        anchorY="top"
                        position={[0, -0.01, 0]}
                        letterSpacing={0.08}
                    >
                        MUSEUM
                    </Text>
                </group>
            </group>
        </group>
    );
};

export default SignSystem;
