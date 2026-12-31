// The records loader (src/loaders/plugin-api.ts) against a fake API: what it
// retries, what fails the build, and that a failed load leaves the store as
// it was.
import { afterEach, describe, expect, test, vi } from "vitest";
import { pluginApiLoader } from "../src/loaders/plugin-api";

const URL = "https://api.test/api";
const records: Record<string, unknown> = {
  "plugins.json": [{ name: "a" }, { name: "b" }],
  "plugins/a.json": { name: "a" },
  "plugins/b.json": { name: "b" },
};

/** A fetch that answers from `records`, after `fail(file, attempt)` has its say. */
function fakeFetch(fail: (file: string, attempt: number) => Response | "hang" | Error | undefined = () => undefined) {
  const attempts = new Map<string, number>();
  return vi.fn(async (address: string, init?: RequestInit) => {
    const file = address.slice(`${URL}/v1/`.length);
    const attempt = (attempts.get(file) ?? 0) + 1;
    attempts.set(file, attempt);
    const failure = fail(file, attempt);
    if (failure === "hang") {
      return new Promise<Response>((_, reject) =>
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
      );
    }
    if (failure instanceof Error) throw failure;
    return failure ?? Response.json(records[file]);
  });
}

/** Run the loader with a store; resolves to the store's entries. */
async function load(store = new Map<string, unknown>()) {
  const loader = pluginApiLoader({ url: URL, timeout: 50, retryDelay: 1 });
  const context = {
    store: {
      clear: () => store.clear(),
      set: ({ id, data }: { id: string; data: unknown }) => store.set(id, data),
    },
    logger: { info: () => {} },
    parseData: async ({ data }: { data: unknown }) => data,
    generateDigest: () => "digest",
  };
  await loader.load(context as never);
  return store;
}

afterEach(() => vi.unstubAllGlobals());

describe("pluginApiLoader", () => {
  test("loads every record", async () => {
    vi.stubGlobal("fetch", fakeFetch());
    expect([...(await load()).keys()].sort()).toEqual(["a", "b"]);
  });

  test("retries a 5xx, a network error and a request that hangs", async () => {
    const fetch = fakeFetch((file, attempt) => {
      if (attempt > 1) return undefined;
      if (file === "plugins.json") return new Response("", { status: 503 });
      return file === "plugins/a.json" ? new Error("connection reset") : "hang";
    });
    vi.stubGlobal("fetch", fetch);
    expect((await load()).size).toBe(2);
    expect(fetch).toHaveBeenCalledTimes(6);
  });

  test("fails at once on a 404, and after three tries on a 5xx", async () => {
    const missing = fakeFetch((file) => (file === "plugins/b.json" ? new Response("", { status: 404 }) : undefined));
    vi.stubGlobal("fetch", missing);
    await expect(load()).rejects.toThrow("404");
    expect(missing.mock.calls.filter(([address]) => address.endsWith("b.json"))).toHaveLength(1);

    const down = fakeFetch(() => new Response("", { status: 502 }));
    vi.stubGlobal("fetch", down);
    await expect(load()).rejects.toThrow("502");
    expect(down).toHaveBeenCalledTimes(3);
  });

  test.each([[[]], [{ error: "x" }]])("fails on a list without plugins: %j", async (list) => {
    vi.stubGlobal(
      "fetch",
      fakeFetch(() => Response.json(list)),
    );
    await expect(load()).rejects.toThrow("lists no plugins");
  });

  test("a failed load leaves the store as it was", async () => {
    vi.stubGlobal(
      "fetch",
      fakeFetch((file) => (file === "plugins/b.json" ? new Response("", { status: 404 }) : undefined)),
    );
    const store = new Map<string, unknown>([["old", {}]]);
    await expect(load(store)).rejects.toThrow();
    expect([...store.keys()]).toEqual(["old"]);
  });
});
