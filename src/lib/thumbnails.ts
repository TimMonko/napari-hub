// The README thumbnails scripts/thumbnails.py made. Without them (pixi run
// thumbnails hasn't run), no plugin has one.
import { href } from "./paths";

const manifests = import.meta.glob<Record<string, { width: number; height: number }>>("../generated/thumbnails.json", {
  eager: true,
  import: "default",
});
const made = Object.values(manifests)[0] ?? {};

export function thumbnail(name: string): { src: string; width: number; height: number } | null {
  const entry = made[name];
  return entry ? { src: href(`thumbnails/${name}.webp`), width: entry.width, height: entry.height } : null;
}
