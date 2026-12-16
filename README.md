# PokeRun

Calculadora de dano em tempo real, rastreador de progressão (Modos Hardcore e Normal), Nuzlocke Tracker e **Web Emulator integrado (powered by mGBA, MPL-2.0) com leitura de RAM ao vivo** para **Pokémon Radical Red 4.1**.

## Estrutura do Monorepo

- `packages/shared` (`@pokerun/shared`): Schemas TypeScript compartilhados (`PokemonInstance`, `HardcoreFieldCondition`, `TrainerBattle`, `RomProfile`), parser binário CFRU (`.sav` e RAM `gPlayerParty`) e parser/serializer de Pokémon Showdown.
- `apps/web` (`@pokerun/web`): Aplicação React + TypeScript + Vite + Tailwind CSS + `@smogon/calc` (Gen 9) com:
  - Engine de dano (`damageEngine.ts`), velocidade (`speedEngine.ts`) e overrides do RR 4.1 (`rr41Overrides.ts`).
  - **Web Emulator** (`src/vendor/mgba-wasm/`): fork compilado em WebAssembly (mGBA, MPL-2.0) com `readBus8` / `readRamRange` para leitura ao vivo de `gPlayerParty` (`0x02024284`) a cada 500ms, lado a lado com a calculadora.
  - **Modos Hardcore & Normal**, **Nuzlocke Tracker**, **PC Box tática da Run**, **OBS Overlay** (`/overlay`), **Card da Run (PNG)**, **Toggle de Critical Hit**, **Edição rápida in-line** e **Matriz 6v6**.
  - **5 idiomas** (`en` padrão, `es`, `pt-BR`, `ja`, `ru`).

## Como Rodar

### 1. Instalar dependências
```bash
npm install
```

### 2. Iniciar localmente
```bash
npm run dev
```
Abra `http://localhost:5173`, clique em **Web Emulator** na barra superior e carregue sua ROM `.gba` (e opcionalmente seu `.sav`). A calculadora sincroniza sua party automaticamente direto da RAM do emulador.

### 3. Testes, Typecheck e Build
```bash
npm run test
npm run typecheck
npm run build
```

## Deploy (Cloudflare Workers / Pages)

- **Workers Static Assets (atual):**
  - **Nome do Worker:** `pokerun`
  - **Build command:** `npm run build`
  - **Deploy command:** `npx wrangler deploy`
  - **Configuração:** [`wrangler.jsonc`](./wrangler.jsonc) apontando para `./apps/web/dist` com `not_found_handling: "single-page-application"`.
- **Cloudflare Pages (alternativo):**
  - **Build command:** `npm run build`
  - **Build output directory:** `apps/web/dist`
  - **Roteamento SPA (`/overlay`):** nativo do Cloudflare Pages (sem `404.html` na raiz e sem `_redirects` catch-all).
- **Configurações compartilhadas:**
  - **Branch de produção:** `main`
  - **Versão do Node:** fixada em `22` via [`.node-version`](./.node-version)
  - **Headers COOP/COEP (`SharedArrayBuffer`):** configurados em [`apps/web/public/_headers`](./apps/web/public/_headers) e copiados automaticamente para `apps/web/dist/_headers`.
