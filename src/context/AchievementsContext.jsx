import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAudio } from './AudioManager';
import posthog from 'posthog-js';

const AchievementsContext = createContext();

export const ACHIEVEMENTS = {
    corridor_enter: { id: 'corridor_enter', label: 'Cliquez sur une porte pour entrer', title: 'Visiteur' },
    corridor_explore: { id: 'corridor_explore', label: 'Faites défiler pour parcourir le grand hall', title: 'Flâneur' },
    about_fly: { id: 'about_fly', label: 'Faites défiler pour voler à travers le temps', title: 'Explorateur du temps' },
    studio_interact: { id: 'studio_interact', label: 'Faites glisser pour parcourir les archives', title: 'Archiviste' },
    gallery_inspect: { id: 'gallery_inspect', label: 'Cliquez sur une invention pour l\'examiner', title: "Critique d'art" },
    contact_choose: { id: 'contact_choose', label: 'Explorez la Salle Cyber', title: 'Curieux' },
    // Empty slot: unlocked by the Cyber Escape défi (src/features/escape) once INV-2039 is restored.
    gardien_memoire: { id: 'gardien_memoire', label: 'Restaurez l\'invention effacée des archives', title: 'Gardien de la Mémoire' }
};

export const AchievementsProvider = ({ children }) => {
    const { playSound } = useAudio();

    // Synchronous ref to prevent double-firing on rapid events (like wheel scroll)
    const completedRef = useRef([]);

    // Load completed achievements from local storage
    const [completed, setCompleted] = useState(() => {
        try {
            const saved = localStorage.getItem('elites_achievements');
            if (saved) {
                const parsed = JSON.parse(saved);
                // Wrzucamy do pule, ale ignorujemy 'corridor_enter' żeby tooltip wejściowy zawsze się pojawiał
                const filtered = parsed.filter(id => id !== 'corridor_enter');
                completedRef.current = [...filtered];
                return filtered;
            }
            return [];
        } catch (e) {
            return [];
        }
    });

    // Lazy global AudioContext to avoid creating it on every unlock
    const audioCtxRef = useRef(null);

    // Simple WebAudio chime for achievement unlock
    const playUnlockChime = useCallback(() => {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            // Initialize once and reuse
            if (!audioCtxRef.current) {
                audioCtxRef.current = new AudioCtx();
            }

            const ctx = audioCtxRef.current;

            // Resume context if suspended (browser auto-play policy)
            // Note: This might still fail if not called directly from a click event,
            // but we wrap it in a try/catch and silent fail for Awwwards.
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {
                    // Silently fail if still blocked by policy
                });
            }

            if (ctx.state !== 'running') return;

            const gain = ctx.createGain();
            const osc = ctx.createOscillator();

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.type = 'sine';

            // Nice "ding-ding" interval (A4 -> E5)
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15);

            // Envelope for volume
            gain.gain.setValueAtTime(0, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
            gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

            // Audio is muted by start/stop being commented out, but we still ensure context logic is clean
            // osc.start(ctx.currentTime);
            // osc.stop(ctx.currentTime + 0.5);
        } catch (err) {
            // console.warn('Failed to play unlock chime', err);
        }
    }, []);

    // Currently displayed popup
    // Structure: { id: 'corridor_enter', status: 'pending' | 'completed' | 'hiding' }
    const [activePopup, setActivePopup] = useState(null);

    // Save to localStorage when completed changes
    useEffect(() => {
        const toSave = completed.filter(id => id !== 'corridor_enter');
        localStorage.setItem('elites_achievements', JSON.stringify(toSave));
    }, [completed]);

    const showTutorial = useCallback((id) => {
        // Only show if it's a valid achievement, not already completed, and no popup currently active
        // Also ensure we're not currently hiding another popup
        if (ACHIEVEMENTS[id] && !completed.includes(id) && (!activePopup || activePopup.status === 'hiding')) {
            // Slight delay to ensure previous hiding finished
            setTimeout(() => {
                setActivePopup({ id, status: 'pending' });
            }, 50);
        }
    }, [completed, activePopup]);

    const unlockAchievement = useCallback((id) => {
        // Use synchronous ref check to avoid 100x fires during continuous scroll events
        if (!completedRef.current.includes(id)) {
            completedRef.current.push(id);

            setCompleted(prev => {
                const updated = [...prev, id];
                // Save locally excluding corridor_enter
                const toSave = updated.filter(item => item !== 'corridor_enter');
                localStorage.setItem('elites_achievements', JSON.stringify(toSave));
                return updated;
            });

            // Send event to PostHog (only if analytics were initialized, see App.jsx)
            const achievementData = ACHIEVEMENTS[id];
            if (achievementData && posthog.__loaded) {
                posthog.capture('achievement_unlocked', {
                    achievement_id: id,
                    achievement_title: achievementData.title,
                });
            }

            // Trigger sound effect
            playUnlockChime();

            setActivePopup(prev => {
                // If this is the current active popup, transition it to 'completed' then hide
                if (prev && prev.id === id) {
                    // Start timeouts for the hiding animations
                    setTimeout(() => {
                        setActivePopup(p => p && p.id === id ? { ...p, status: 'hiding' } : p);
                        setTimeout(() => {
                            setActivePopup(p => p && p.id === id ? null : p);
                        }, 500);
                    }, 2000);
                    return { ...prev, status: 'completed' };
                } else {
                    // Set as completed immediately to show unexpected unlock
                    setTimeout(() => {
                        setActivePopup(p => p && p.id === id ? { ...p, status: 'hiding' } : p);
                        setTimeout(() => {
                            setActivePopup(p => p && p.id === id ? null : p);
                        }, 500);
                    }, 3000);
                    return { id, status: 'completed' };
                }
            });
        }
    }, [playUnlockChime]);

    // Cyber Escape handoff: the escape app sets localStorage "elites_escape_solved"
    // to "true" when the mission is solved. Only works if it runs on THIS domain
    // (localStorage is per origin); see docs/TEAM.md.
    useEffect(() => {
        try {
            if (localStorage.getItem('elites_escape_solved') === 'true') unlockAchievement('gardien_memoire');
        } catch {
            // storage blocked (private mode, iframe…): ignore
        }
    }, [unlockAchievement]);

    const hidePopup = useCallback(() => {
        if (activePopup && activePopup.status !== 'hiding') {
            setActivePopup(prev => prev ? { ...prev, status: 'hiding' } : null);
            setTimeout(() => {
                setActivePopup(null);
            }, 500);
        }
    }, [activePopup]);

    return (
        <AchievementsContext.Provider value={{
            completed,
            activePopup,
            showTutorial,
            unlockAchievement,
            hidePopup
        }}>
            {children}
        </AchievementsContext.Provider>
    );
};

export const useAchievements = () => useContext(AchievementsContext);
