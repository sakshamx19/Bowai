// Larger text for reading in sunlight or with weak eyes. Every size in the app is in rem,
// so scaling the root font size scales text, buttons and spacing together.
import { load, save } from './storage';

export type TextSize = 'normal' | 'large';
export const TEXT_SIZES: TextSize[] = ['normal', 'large'];
const ROOT_SIZE: Record<TextSize, string> = { normal: '', large: '118.75%' };

export const loadTextSize = (): TextSize => (load<TextSize>('textSize') === 'large' ? 'large' : 'normal');

export function applyTextSize(size: TextSize): void {
  document.documentElement.style.fontSize = ROOT_SIZE[size];
}

export function saveTextSize(size: TextSize): void {
  save('textSize', size);
  applyTextSize(size);
}
