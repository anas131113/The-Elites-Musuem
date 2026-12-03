import { createContext, useCallback, useContext, useMemo, useState } from 'react';

/**
 * DefiContext — opens a défi panel by id from anywhere in the app.
 *
 *   const { openDefi, closeDefi, activeDefi, defiProps } = useDefi();
 *   openDefi('escape');                       // open the Cyber Escape panel
 *   openDefi('chameleon', { inventionId });   // optional props for the panel
 *
 * Ids are the ones declared in src/features/registry.js.
 * SHARED FILE: tell the team before changing this API.
 */
const DefiContext = createContext(null);

export const DefiProvider = ({ children }) => {
    const [activeDefi, setActiveDefi] = useState(null);
    const [defiProps, setDefiProps] = useState({});

    const openDefi = useCallback((id, props = {}) => {
        setDefiProps(props);
        setActiveDefi(id);
    }, []);

    const closeDefi = useCallback(() => {
        setActiveDefi(null);
        setDefiProps({});
    }, []);

    const value = useMemo(
        () => ({ activeDefi, defiProps, openDefi, closeDefi }),
        [activeDefi, defiProps, openDefi, closeDefi]
    );

    return <DefiContext.Provider value={value}>{children}</DefiContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useDefi = () => {
    const ctx = useContext(DefiContext);
    if (!ctx) throw new Error('useDefi must be used inside <DefiProvider>');
    return ctx;
};
