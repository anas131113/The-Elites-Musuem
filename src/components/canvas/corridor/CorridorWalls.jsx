import { GrandDeck, GalleryWall } from '../future/GrandGallery';
import { galleries, galleryAt } from '../future/materials';

// The existing doorway component owns the four-metre sawtooth cutouts.
// This shell covers only the straight wall runs between those cutouts.
export default function CorridorWalls({ zStart = 10, length = 80, doorPositions = [], zClip = Infinity }) {
    const start = Math.min(zStart,zClip);
    const end = zStart-length;
    if (start<=end) return null;
    const walls = ['left','right'].flatMap((side)=>{
        const openings = doorPositions.filter((door)=>door.side===side)
            .map((door)=>zStart+door.relativeZ)
            .sort((a,b)=>b-a);
        const spans = [];
        let cursor = start;
        for(const center of openings){
            if(center-2>=start || center+2<=end) continue;
            const openingStart = Math.min(start,center+2);
            if(cursor>openingStart) spans.push([cursor,openingStart]);
            cursor=Math.max(end,center-2);
        }
        if(cursor>end) spans.push([cursor,end]);
        return spans.map(([high,low])=>({side,high,low}));
    });
    return <group>
        <GrandDeck start={start} end={end}/>
        {walls.map(({side,high,low})=>{
            const left=side==='left';
            return <group key={side+high} position={[left?-3.5:3.5,0,(high+low)/2]} rotation={[0,left?Math.PI/2:-Math.PI/2,0]}>
                <GalleryWall width={high-low} zone={galleries.indexOf(galleryAt((high+low)/2,zStart))}/>
            </group>;
        })}
    </group>;
}
