import { CorridorDeck, Solid } from '../future/Architecture';
import { palette } from '../future/materials';

export default function EmptyCorridor() {
    return <group>
        <CorridorDeck start={48} end={22} width={10.8}/>
        {[-1,1].map((side)=><group key={side}>
            <Solid at={[side*5.44,0,35]} size={[.15,3.5,26]} />
            <Solid at={[side*5.35,-1.26,35]} size={[.20,.62,26]} color={palette.slate}/>
            <Solid at={[side*5.30,1.21,35]} size={[.12,.035,26]} color={palette.cyan}/>
        </group>)}
    </group>;
}
