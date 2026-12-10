import type { CallerIdentity } from '../types';
import * as Doctor from './doctor-who/story';
import { WORLD } from './active-data.mjs';
export const IS_DOCTOR_WORLD = WORLD.id === 'doctor-who';
const generic = (WORLD.characters || []) as (CallerIdentity & {persona?:string})[];
export const POTENTIAL_CALLERS: CallerIdentity[] = IS_DOCTOR_WORLD ? Doctor.POTENTIAL_CALLERS : generic;
export const VIP_CALLERS = IS_DOCTOR_WORLD ? Doctor.VIP_CALLERS : [];
export const DOCTOR_ADVENTURES = IS_DOCTOR_WORLD ? Doctor.DOCTOR_ADVENTURES : [];
export const EARTH_WEIRD_EVENTS = IS_DOCTOR_WORLD ? Doctor.EARTH_WEIRD_EVENTS : [];
export const VIP_SCENARIOS = IS_DOCTOR_WORLD ? Doctor.VIP_SCENARIOS : {};
export function getSystemInstruction(caller:CallerIdentity, previousContext:string, relationshipScore:number, userName='Traveler', isGameCommentary=false):string {
  if(IS_DOCTOR_WORLD)return Doctor.getSystemInstruction(caller,previousContext,relationshipScore,userName,isGameCommentary);
  const profile=generic.find(c=>c.id===caller.id);
  return [
    'You are participating in a fictional voice call, not a real call.',
    'World: '+WORLD.worldPremise,
    'Identity: '+caller.name+'. Persona: '+(caller.customPersona||profile?.persona||'An ordinary acquaintance of the user.'),
    'User: '+userName+'. Relationship level: '+relationshipScore+'/10.',
    'Situation: '+(caller.currentScenario||caller.adventure||profile?.scenarios?.[0]||'A friendly check-in.'),
    'Previous conversation memory: '+previousContext,
    'Speak first, in character. Keep responses natural and concise (one to three sentences). Do not claim to be a real person.',
    'Speak '+(WORLD.language||'English')+'. Do not invent game-state changes.',
    isGameCommentary?'React naturally to fishing-game events without changing inventory.':'',
    caller.initialImage?'The user sent an image; react to its visible contents.':''
  ].filter(Boolean).join('\n');
}
