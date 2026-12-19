// The README thumbnails scripts/pictures.mjs made. Without them (pixi run
// pictures hasn't run), no plugin has one.
import { href } from "./paths";

const manifests = import.meta.glob<Record<string, { width: number; height: number }>>("../generated/pictures.json", { eager: true, import: "default" });
const made = Object.values(manifests)[0] ?? {};

export function thumbnail(name: string): { src: string; width: number; height: number } | null {
  const picture = made[name];
  return picture ? { src: href(`pictures/${name}.webp`), width: picture.width, height: picture.height } : null;
}
