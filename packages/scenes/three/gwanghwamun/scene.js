import shots from './shots.mjs';
import { createLocation } from '../_kit/location.mjs';
import { buildSet } from '../_kit/set-gwanghwamun.mjs';

export function create(root, ctx) {
  return createLocation(root, ctx, shots, buildSet);
}
