import { WORLD } from '../worlds/active-data.mjs';
import { createGiftLedger } from '../engine/inventory.mjs';
export const GIFT_ITEMS = WORLD.gifts;
export const GIFT_KEY = 'tardis_gifts_v1';
export const {giftItem,safeScore,createGiftState,readGiftState,scoreOf,addAffinity,giftBonus,sendGift,receiveGift,pickReturnGift,giftContext} = createGiftLedger(GIFT_ITEMS,GIFT_KEY);
