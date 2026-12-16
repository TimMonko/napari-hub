import { describe, expect, test } from "vitest";
import { readFormats, writtenFormats } from "../src/lib/formats";

describe("readFormats", () => {
  test("patterns become lower-case extensions, sorted and unique", () => {
    expect(readFormats(["*.TIF", "*.tif", "*.czi", "*.ome.zarr"])).toEqual([".czi", ".ome.zarr", ".tif"]);
  });
  test("catch-all and path patterns are left out", () => {
    expect(readFormats(["*", "*.*", "*/", "data/*.csv", "*.[ch]", "*.?"])).toEqual([]);
  });
});

describe("writtenFormats", () => {
  test("extensions gain a dot and lose case", () => {
    expect(writtenFormats(["TIF", ".png", "..zarr", " csv "])).toEqual([".csv", ".png", ".tif", ".zarr"]);
  });
  test("empty and odd entries are left out", () => {
    expect(writtenFormats(["", " ", "*", "a b"])).toEqual([]);
  });
});
