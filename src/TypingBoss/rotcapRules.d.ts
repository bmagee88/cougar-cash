import { DragonHurtTier, RotcapSummon } from './types';

export const ROTCAP_SLOTS: number;
export const ROTCAP_SPAWN_MS: number;
export const ROTCAP_CLAW_MS: number;
export const ROTCAP_CLAW_IMPACT_MS: number;
export const ROTCAP_COLLAPSE_MS: number;
export const ROTCAP_HURT: Record<DragonHurtTier,{row:number;duration:number}>;
export function grantRotcapHp(rotcaps:RotcapSummon[],blockHp:number,now:number):RotcapSummon[];
export function damageRotcap(rotcap:RotcapSummon,damage:number,hurt:NonNullable<RotcapSummon['hurt']>):{absorbed:number;rotcap:RotcapSummon};
