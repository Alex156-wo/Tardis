// Change only this import and export to activate your own world.
import { doctorWho } from './doctor-who/data.mjs';
// import { templateWorld } from './template/data.mjs';
import { validateWorld, worldStorageKey } from '../engine/world.mjs';
export const WORLD = validateWorld(doctorWho);
// For the original sample: export const WORLD = validateWorld(templateWorld);
export const storageKey = key => worldStorageKey(WORLD.id,key);
export const worldStorage = {
  getItem:key=>localStorage.getItem(storageKey(key)),
  setItem:(key,value)=>localStorage.setItem(storageKey(key),value),
  removeItem:key=>localStorage.removeItem(storageKey(key))
};
