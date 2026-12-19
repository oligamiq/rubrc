import { join, resolve } from "node:path";
import { Buffer } from "node:buffer";
import { open, readFile } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import importMetaUrlPlugin from "@codingame/esbuild-import-meta-url-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";
import solidPlugin from "vite-plugin-solid";
import { handleLocalCratesProxyRequest } from "../scripts/local_crates_proxy.mjs";
import { digest, publishCores } from "../scripts/finalize_vfs_asset.mjs";

const crossOriginIsolationHeaders = {
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Opener-Policy": "same-origin",
};

const developmentRustSrcDirectory = fileURLToPath(
  new URL("../.rubrc-cache/dev/", import.meta.url),
);
const developmentRustSrcSidecarPath =
  `${developmentRustSrcDirectory}/rust-src.sha256`;

type DevelopmentRustSrcAsset = {
  path: string;
  sha256: string;
};

async function readDevelopmentRustSrcAsset(): Promise<DevelopmentRustSrcAsset> {
  const sha256 = (await readFile(developmentRustSrcSidecarPath, "utf8")).trim();
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error(
      `invalid development rust-src SHA-256 in ${developmentRustSrcSidecarPath}`,
    );
  }
  return {
    path: `${developmentRustSrcDirectory}/rust-src-${sha256}.sqfs`,
    sha256,
  };
}

function developmentRustSrcPlugin(asset: DevelopmentRustSrcAsset): Plugin {
  return {
    name: "rubrc-development-rust-src",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        void serveDevelopmentRustSrcAsset(request, response, next, asset).catch(
          (error) => {
            if (!response.destroyed) next(error);
          },
        );
      });
    },
  };
}

function localCratesProxyPlugin(): Plugin {
  return {
    name: "rubrc-local-crates-proxy",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        void handleLocalCratesProxyRequest(request, response).then(
          (handled) => {
            if (!handled) next();
          },
          next,
        );
      });
    },
  };
}

function wasiThreadShimCacheGuardPlugin(): Plugin {
  return {
    name: "rubrc-wasi-thread-shim-cache-guard",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const rawUrl = request.url;
        if (
          rawUrl?.includes("/@fs/") &&
          rawUrl.includes(
            "/node_modules/@oligami/browser_wasi_shim-threads/",
          )
        ) {
          const setHeader = response.setHeader;
          response.setHeader = function (name, value) {
            return setHeader.call(
              this,
              name,
              name.toLowerCase() === "cache-control" ? "no-store" : value,
            );
          };
          response.setHeader("Cache-Control", "no-store");
        }
        next();
      });
    },
  };
}

async function serveDevelopmentRustSrcAsset(
  request: import("node:http").IncomingMessage,
  response: import("node:http").ServerResponse,
  next: (error?: unknown) => void,
  asset: DevelopmentRustSrcAsset,
): Promise<void> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    next();
    return;
  }
  const rawUrl = request.url;
  if (!rawUrl?.startsWith("/") || rawUrl.startsWith("//")) {
    next();
    return;
  }
  const requestUrl = new URL(rawUrl, "http://localhost");
  if (requestUrl.pathname !== "/rust-src.sqfs") {
    next();
    return;
  }
  if (requestUrl.searchParams.get("v") !== asset.sha256) {
    response.statusCode = 409;
    response.setHeader("Content-Type", "text/plain; charset=utf-8");
    const message =
      `rust-src development asset revision mismatch; expected ${asset.sha256}\n`;
    response.setHeader("Content-Length", String(Buffer.byteLength(message)));
    response.end(request.method === "HEAD" ? undefined : message);
    return;
  }

  const file = await open(asset.path, "r");
  try {
    const stat = await file.stat();
    if (!stat.isFile()) {
      throw new Error(
        `development rust-src asset is not a regular file: ${asset.path}`,
      );
    }
    if (response.destroyed) {
      await file.close();
      return;
    }
    response.statusCode = 200;
    response.setHeader("Content-Type", "application/octet-stream");
    response.setHeader("Content-Length", String(stat.size));
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (request.method === "HEAD") {
      await file.close();
      if (!response.destroyed) response.end();
      return;
    }
  } catch (error) {
    await file.close();
    throw error;
  }
  let stream: ReturnType<typeof file.createReadStream>;
  try {
    stream = file.createReadStream();
  } catch (error) {
    await file.close();
    throw error;
  }
  try {
    await pipeline(stream, response);
  } catch (error) {
    if (
      response.destroyed ||
      (error instanceof Error &&
        "code" in error &&
        (error.code === "ECONNRESET" ||
          error.code === "ERR_STREAM_PREMATURE_CLOSE"))
    ) {
      return;
    }
    if (response.headersSent) {
      response.destroy(error instanceof Error ? error : undefined);
      return;
    }
    throw error;
  }
}

export default defineConfig(async ({ command, isPreview }) => {
  const isDevelopmentServer = command === "serve" && isPreview !== true;
  const developmentRustSrcAsset = isDevelopmentServer
    ? await readDevelopmentRustSrcAsset()
    : undefined;
  const productionSourceRevision = process.env.SOURCE_SHA ?? "development";
  const sourceRevision = developmentRustSrcAsset?.sha256 ??
    productionSourceRevision;
  const pair = process.env.RUBRC_VFS_PAIR === "1" && command === "build";
  const stage = pair ? (await readFile(fileURLToPath(
    new URL("../target/vfs-pair/current", import.meta.url),
  ), "utf8")).trim() : undefined;
  const legacySource = fileURLToPath(new URL(
    "./src/worker_process/vfs_bindings/vfs.core.wasm", import.meta.url,
  ));
  const modes = stage ? ["single", "multi"] : ["single"];
  const cores = await Promise.all(modes.map(async mode => {
    const source = stage ? join(stage, mode, "vfs.core.wasm") : legacySource;
    const hash = command === "build" ? await digest(source) : "development";
    const file = `vfs.core-${stage ? `${mode}-` : ""}${hash}.wasm`;
    const memories = stage ? JSON.parse(await readFile(join(stage, mode, "memories.json"), "utf8")) : undefined;
    return {mode, source, file, memories};
  }));
  const assetFileNames = (asset: { names: readonly string[] }) =>
    asset.names.includes("vfs.core.wasm")
      ? `assets/${cores[0].file}`
      : "assets/[name]-[hash].[ext]";
  const bindingsPlugin: Plugin = {
    name: "rubrc-paired-bindings",
    enforce: "pre",
    transform(code, id) {
      if (stage && id.endsWith("/worker_process/util_cmd.ts")) {
        return code.replace('new URL("./vfs_bindings/vfs.core.wasm", import.meta.url).href', '""');
      }
      // WVL's unused default loader contains a dynamic URL. Without this hint
      // Vite globs the whole output directory, including a second raw 400MB core.
      if (stage && id === join(stage, "single/vfs.js")) {
        return code.replace('new URL(`./${name}`, import.meta.url)',
          'new URL(/* @vite-ignore */ `./${name}`, import.meta.url)');
      }
    },
    resolveId(id, importer) {
      if (stage && id === "./vfs.js" && importer?.endsWith("/vfs_bindings/inst.ts")) {
        return join(stage, "single/vfs.js");
      }
    },
  };
  const publishPlugin: Plugin = {
    name: "rubrc-paired-cores",
    async writeBundle(output) {
      if (stage) await publishCores(cores, resolve(output.dir!));
    },
  };

  return {
    define: {
      __RUBRC_VFS_CORES__: JSON.stringify(stage ? Object.fromEntries(
        cores.map(({mode, file, memories}) => [mode, {file, memories}]),
      ) : null),
      __RUBRC_GUEST_ALARM__: Boolean(stage && (await readFile(join(stage, "single/vfs.js"), "utf8"))
        .includes("[static]child-process.guest-drain")),
      __RUBRC_SOURCE_REVISION__: JSON.stringify(sourceRevision),
      __RUBRC_BUILD_EPOCH__: JSON.stringify(process.env.BUILD_EPOCH ?? "0"),
    },
    resolve: {
      alias: {
        "monaco-editor": "@codingame/monaco-vscode-editor-api",
      },
      dedupe: [
        "vscode",
        "@codingame/monaco-vscode-api",
        "@codingame/monaco-vscode-extension-api",
        "@codingame/monaco-vscode-extensions-service-override",
      ],
    },
    plugins: [
      ...(developmentRustSrcAsset
        ? [developmentRustSrcPlugin(developmentRustSrcAsset)]
        : []),
      ...(isDevelopmentServer
        ? [localCratesProxyPlugin(), wasiThreadShimCacheGuardPlugin()]
        : []),
      bindingsPlugin, publishPlugin,
      solidPlugin(),
      tailwindcss(),
    ],
    optimizeDeps: {
      include: [
        "@codingame/monaco-vscode-editor-api/esm/vs/editor/editor.worker.js",
      ],
      exclude: [
        "brotli-dec-wasm",
        "@oligami/browser_wasi_shim-threads",
        "@oligami/browser_wasi_shim-threads/worker_background_worker",
      ],
      esbuildOptions: {
        plugins: [importMetaUrlPlugin],
      },
    },
    server: {
      port: 3000,
      headers: crossOriginIsolationHeaders,
      allowedHosts: true,
    },
    preview: { headers: crossOriginIsolationHeaders },
    build: {
      target: "esnext",
      rolldownOptions: { output: { assetFileNames } },
      minify: process.env.NODE_ENV === "production" ? true : false,
    },
    worker: {
      plugins: () => [bindingsPlugin],
      format: "es",
      rolldownOptions: { output: { assetFileNames } },
    },
    base: "./",
  };
});
