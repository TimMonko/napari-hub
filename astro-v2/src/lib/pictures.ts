// A plugin's picture: the first image in its README that looks like a
// picture of something (scripts/pictures.mjs checks the pixels). No one picks.

const NOT_A_PICTURE = /badge|shields\.io|codecov|zenodo|logo|icon|\.svg|readthedocs\.org\/projects|api\.napari-hub|pepy\.tech|star-history|contrib\.rocks|bmc-button|colab-/i;

/** Image addresses in a README that may be pictures, in order: badges and logos left out by address. */
export function pictureCandidates(html: string): string[] {
  const found = [...html.matchAll(/<img\b[^>]*?\ssrc="(https:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
  return [...new Set(found)].filter((src) => !NOT_A_PICTURE.test(src));
}
