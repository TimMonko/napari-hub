# napari-hub prototypes

Read `README.md` first: what each folder is and how the data reaches it.

- Each prototype folder is its own pixi project. Run its tasks from inside
  it (`pixi run preview`), or with `--manifest-path <folder>/pixi.toml`.
  The top folder's `pixi.toml` only builds them all for GitHub Pages
  (`pixi run pages`); don't add a prototype's own work there.
- Add commands as pixi tasks, with a description, not as shell scripts.
  A step that needs code goes in a Python script the task runs.
- There is one `.gitignore`, at the top. Add a made file there, under the
  command that makes it; don't add a `.gitignore` to a folder.
- `astro-v2/` has its own `AGENTS.md` and `README.md`; follow them there.
