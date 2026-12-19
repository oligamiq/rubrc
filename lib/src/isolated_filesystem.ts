import {
  Directory,
  File,
  type Inode,
  PreopenDirectory,
} from "@bjorn3/browser_wasi_shim";

// No inode references or shared memory cross the Worker boundary. Parents
// precede children. null means deletion; an empty object denotes a directory.
export type ImageEntry = { data?: Uint8Array; readonly?: boolean };
export type Image = Map<string, ImageEntry>;
export type Delta = Map<string, ImageEntry | null>;

function parent(root: Directory, path: string): [Directory, string] {
  const parts = path.split("/");
  if (
    parts[0] === "sysroot" ||
    parts.some((p) => !p || p === "." || p === ".." || p.includes("\0"))
  ) {
    throw Error("invalid child filesystem path");
  }
  const name = parts.pop()!;
  for (const part of parts) {
    const next = root.contents.get(part);
    if (!(next instanceof Directory)) throw Error("missing child directory");
    root = next;
  }
  return [root, name];
}

function create(entry: ImageEntry) {
  return entry.data === undefined
    ? new Directory(new Map())
    : new File(entry.data.slice(), { readonly: entry.readonly });
}

export function materialize(image: Image) {
  const root = new PreopenDirectory("/", new Map());
  for (const [path, entry] of image) {
    const [dir, name] = parent(root.dir, path);
    dir.contents.set(name, create(entry));
  }
  return root;
}

function same(file: File, entry: ImageEntry) {
  const data = entry.data;
  return data !== undefined && file.readonly === entry.readonly &&
    file.data.length === data.length &&
    file.data.every((b, i) => b === data[i]);
}

export function changes(root: Directory, before: Image): Delta {
  const delta: Delta = new Map();
  const seen = new Set<string>();
  const dirs: [Directory, string][] = [[root, ""]];
  let size = 0;
  for (const [dir, prefix] of dirs) {
    for (const [name, inode] of dir.contents) {
      const path = prefix + name;
      if (
        path === "sysroot" || name.includes("/") || !name || name === "." ||
        name === ".." || name.includes("\0")
      ) throw Error("invalid child path");
      seen.add(path);
      if (seen.size > 10_000) throw Error("child filesystem entry limit");
      const old = before.get(path);
      if (inode instanceof Directory) {
        dirs.push([inode, path + "/"]);
        if (!old || old.data !== undefined) delta.set(path, {});
      } else if (inode instanceof File) {
        if ((size += inode.data.length) > 64 * 1024 * 1024) {
          throw Error("child filesystem byte limit");
        }
        if (!old || !same(inode, old)) {
          delta.set(path, { data: inode.data, readonly: inode.readonly });
        }
      } else throw Error("unsupported child inode");
    }
  }
  for (const path of [...before.keys()].reverse()) {
    if (!seen.has(path)) delta.set(path, null);
  }
  return delta;
}

/** Validate all changed paths before publishing any mutation. Only a changed
 * subtree being replaced or deleted must still match in its entirety. */
export function applyChanges(
  root: Directory,
  before: Image,
  versions: Map<string, Inode>,
  delta: Delta,
) {
  if (!(delta instanceof Map) || delta.size > 20_000) {
    throw Error("invalid filesystem delta");
  }
  const staged = new Map<string, Inode | null>();
  const writes: Array<() => void> = [];
  let bytes = 0;
  for (const [path, entry] of delta) {
    const parts = path.split("/");
    const name = parts.pop()!;
    if (
      path.split("/")[0] === "sysroot" ||
      [...parts, name].some((p) =>
        !p || p === "." || p === ".." || p.includes("\0")
      )
    ) throw Error("invalid delta path");
    let dir = root;
    let prefix = "";
    for (const part of parts) {
      prefix += (prefix ? "/" : "") + part;
      const node = entry && staged.has(prefix)
        ? staged.get(prefix)
        : dir.contents.get(part);
      if (
        !(node instanceof Directory) ||
        (node !== versions.get(prefix) && !staged.has(prefix))
      ) throw Error("child directory conflict");
      dir = node;
    }
    const old = before.get(path);
    const inode = dir.contents.get(name);
    if (
      inode !== versions.get(path) ||
      (inode instanceof File && (!old || !same(inode, old) || inode.readonly))
    ) throw Error(`child file conflict: ${path}`);
    if (inode instanceof Directory) {
      for (const child of inode.contents.keys()) {
        if (delta.get(`${path}/${child}`) !== null) {
          throw Error(`child directory conflict: ${path}`);
        }
      }
    }
    if (
      entry !== null &&
      (typeof entry !== "object" || (entry.data !== undefined &&
        (!(entry.data instanceof Uint8Array) ||
          typeof entry.readonly !== "boolean" ||
          (bytes += entry.data.length) > 64 * 1024 * 1024)))
    ) throw Error("invalid child file");
    const next = entry === null ? null : create(entry);
    staged.set(path, next);
    writes.push(() => {
      if (next === null) dir.contents.delete(name);
      else if (inode instanceof File && next instanceof File) {
        inode.data = next.data;
      } else dir.contents.set(name, next);
    });
  }
  for (const write of writes) write();
}
