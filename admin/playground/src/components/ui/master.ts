import type { CropPosition } from './PhotoCrop';
import type masters from '../../../../../website/src/data/masters.json';
export type Master = (typeof masters)[number] & {
  originalSource?: string;
  originalHash?: string;
  originalType?: string;
  crop?: CropPosition;
};
