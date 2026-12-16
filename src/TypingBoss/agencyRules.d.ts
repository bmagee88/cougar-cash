import { AgencyAim, AgencyDirection, AgencyMove, AgencyPoint } from './types';

export const AGENCY_MOVES: Record<AgencyMove, {label:string;release:string;words:number;scale:number;rx:number;ry:number}>;
export const AGENCY_CHARGE: Readonly<{power:number;special:number}>;
export function validAgencyCharge(value:unknown):boolean;
export const AGENCY_STEPS: number;
export const AGENCY_POSITION_SCALE: number;
export const AGENCY_STEP_MS: number;
export const AGENCY_HERO_STEP: AgencyPoint;
export const AGENCY_DIRECTIONS: Record<AgencyDirection, [number, number]>;
export const AGENCY_BOUNDS: {left:number;right:number;top:number;bottom:number};
export function agencySpawn(index:number): AgencyPoint;
export function moveAgencyPoint(point:AgencyPoint,direction:AgencyDirection,speed?:number,step?:AgencyPoint): AgencyPoint;
export function insideAgencyAim(point:AgencyPoint|undefined,aim:AgencyAim|undefined|null): boolean;
export function agencySupportKind(ability?:string,teamMode?:boolean): 'heal'|'buff'|'resurrect'|null;
