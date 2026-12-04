import { GalleryWall, GrandDeck } from '../future/GrandGallery';

export default function EmptyCorridor() {
    return <group>
        <GrandDeck start={48} end={22} width={10.8}/>
        {[-1,1].map(side=><group key={side} position={[side*5.42,0,35]} rotation={[0,-side*Math.PI/2,0]}>
            <GalleryWall width={26} zone={0}/>
        </group>)}
    </group>;
}
