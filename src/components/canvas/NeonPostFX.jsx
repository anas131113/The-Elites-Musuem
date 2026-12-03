import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { THEME_2046 } from '../../config/theme2046';
import { NIGHT_ENABLED } from './nightMode';

/**
 * Bloom so the neon lines / strips / text glow. HIGH performance tier only
 * (App.jsx): off on MEDIUM / LOW devices and after a PerformanceMonitor downgrade.
 * Knobs: THEME_2046.bloom (src/config/theme2046.js).
 *
 * Night mode renders with no tone mapping (Canvas `flat`), so no ToneMapping
 * pass is needed. In day mode, ACES keeps the original colours.
 */
const B = THEME_2046.bloom;

const NeonPostFX = () => {
    const bloom = (
        <Bloom
            mipmapBlur
            luminanceThreshold={NIGHT_ENABLED ? B.threshold : 1}
            luminanceSmoothing={B.smoothing}
            intensity={B.intensity}
            radius={B.radius}
        />
    );
    if (NIGHT_ENABLED) return <EffectComposer multisampling={4}>{bloom}</EffectComposer>;
    return (
        <EffectComposer multisampling={4}>
            {bloom}
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
    );
};

export default NeonPostFX;
