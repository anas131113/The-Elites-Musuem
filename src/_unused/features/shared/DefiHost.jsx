import { useDefi } from '../../context/DefiContext';
import { getDefi } from '../registry';

/** Renders the currently open défi panel (if any). Mounted once in App.jsx. */
const DefiHost = () => {
    const { activeDefi, defiProps, closeDefi } = useDefi();
    const defi = getDefi(activeDefi);
    if (!defi) return null;
    const Panel = defi.component;
    return <Panel {...defiProps} onClose={closeDefi} />;
};

export default DefiHost;
