# mGBA WebAssembly Fork Notice (MPL-2.0)

This directory contains WebAssembly binaries compiled from a modified version of **mGBA** (originally created by Jeffrey Pfau) and its WebAssembly port (`thenick775/mgba`, `feature/wasm` branch).

## License

- **License:** Mozilla Public License Version 2.0 (`MPL-2.0`), see [`LICENSE`](./LICENSE).
- Under **Section 3.2** of the MPL-2.0, the source modifications made to the Covered Software are provided in [`MODIFIED_SOURCE.patch`](./MODIFIED_SOURCE.patch).

## Modifications Included

Only minimal read-only memory inspection bindings were added to allow live party/route synchronization from the GBA memory bus:

1. `src/platform/wasm/main.c`: Added `EMSCRIPTEN_KEEPALIVE int readBus8(uint32_t address)` calling `renderer->core->busRead8`.
2. `src/platform/wasm/pre.js`: Exposed `Module.readBus8(address)` and `Module.readRamRange(address, length)`.
3. `src/platform/wasm/mgba.d.ts`: Added TypeScript declarations for `readBus8` and `readRamRange`.
