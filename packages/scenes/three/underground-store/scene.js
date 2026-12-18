import shots from './shots.mjs';
import { createLocation } from '../_kit/location.mjs';
import { buildSet } from '../_kit/set-underground-store.mjs';

export function create(root, ctx) {
  return createLocation(root, ctx, shots, buildSet);
}
