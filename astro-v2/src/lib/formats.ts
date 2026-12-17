// File formats from a plugin's reader patterns and writer extensions.

/** Reader filename patterns as extensions: "*.TIF" -> ".tif"; "*", "*.*" and the like are left out. */
export function readFormats(patterns: readonly string[]): string[] {
  const formats = new Set<string>();
  for (const pattern of patterns) {
    const ext = pattern.trim().toLowerCase().replace(/^\*+|\*+$/g, "");
    if (ext.startsWith(".") && ext.length > 1 && !/[*/:?[\]]/.test(ext)) formats.add(ext);
  }
  return [...formats].sort();
}

/** Writer extensions, lower case, with their dot: "TIF" -> ".tif". */
export function writtenFormats(extensions: readonly string[]): string[] {
  const formats = new Set<string>();
  for (const extension of extensions) {
    const ext = extension.trim().toLowerCase().replace(/^\.+/, "");
    if (ext && !/[*/:?[\] ]/.test(ext)) formats.add(`.${ext}`);
  }
  return [...formats].sort();
}

// Formats that come in several spellings, as one filter value each. A
// format not listed here is its own value (".czi").
const FAMILIES: Record<string, string> = {
  ".tif": "TIFF", ".tiff": "TIFF", ".ome.tif": "TIFF", ".ome.tiff": "TIFF", ".btf": "TIFF", ".tf8": "TIFF",
  ".zarr": "Zarr", ".ome.zarr": "Zarr", ".zip": "Zip",
  ".jpg": "JPEG", ".jpeg": "JPEG",
  ".h5": "HDF5", ".hdf5": "HDF5", ".hdf": "HDF5", ".he5": "HDF5",
  ".nii": "NIfTI", ".nii.gz": "NIfTI",
  ".mrc": "MRC", ".mrcs": "MRC", ".map": "MRC", ".rec": "MRC", ".st": "MRC",
  ".csv": "CSV", ".tsv": "CSV", ".txt": "Text",
  ".npy": "NumPy", ".npz": "NumPy",
  ".mp4": "Video", ".avi": "Video", ".mov": "Video", ".mkv": "Video", ".webm": "Video",
  ".png": "PNG", ".gif": "GIF", ".bmp": "BMP",
  ".nd2": "ND2", ".czi": "CZI", ".lif": "LIF", ".lsm": "LSM", ".ims": "Imaris",
  ".geojson": "GeoJSON", ".json": "JSON", ".ply": "PLY", ".obj": "OBJ", ".stl": "STL", ".vtk": "VTK", ".vtp": "VTK",
};

/** Filter values for a list of extensions: families where known, else the extension. */
export function formatFilters(extensions: readonly string[]): string[] {
  return [...new Set(extensions.map((ext) => FAMILIES[ext] ?? ext))].sort();
}
