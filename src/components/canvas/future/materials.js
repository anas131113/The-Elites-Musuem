export const palette = {
    titanium:'#f0d9aa', silver:'#c9bfdc', navy:'#23203e', slate:'#494569',
    cyan:'#77f5d9', violet:'#b97df6', white:'#fff4dc',
};
export const signageFont = '/fonts/Orbitron-Variable.ttf';
export const galleries = [
    { label:'INVENTIONS', wall:'#333b75', inset:'#29294e', trim:'#dc765d', light:'#ffbe82', floor:'#6f5070', ceiling:'#292647' },
    { label:'EXPLORATION', wall:'#3a356b', inset:'#251e4b', trim:'#9a79df', light:'#e5b9fc', floor:'#594975', ceiling:'#2e234e' },
    { label:'VIVANT', wall:'#215957', inset:'#193a4b', trim:'#74bc9a', light:'#ffcf8d', floor:'#4b706c', ceiling:'#25394a' },
    { label:'RÉSEAUX', wall:'#60426d', inset:'#3c234c', trim:'#df88ad', light:'#ffc67b', floor:'#715169', ceiling:'#3d294a' },
];
export const doorColors = {gallery:'#ff996a', studio:'#7ce3c8', about:'#ce9cff', contact:'#f4a4d3'};
export function galleryAt(z, origin = 10) {
    const offset=((origin-z)%80+80)%80;
    return galleries[Math.min(3,Math.floor(offset/20))];
}
