# RR 4.1 Hardcore Live Calc

Calculadora de dano em tempo real, rastreador de progressão e **emulador mGBA Web integrado com leitura de RAM ao vivo** para **Pokémon Radical Red 4.1 (Modo Hardcore)**.

## Estrutura do Monorepo

- `packages/shared` (`@rr41/shared`): Schemas TypeScript compartilhados (`PokemonInstance`, `HardcoreFieldCondition`, `TrainerBattle`), parser binário CFRU (`.sav` e RAM `gPlayerParty`) e parser/serializer de Pokémon Showdown.
- `apps/web` (`@rr41/web`): Aplicação React + TypeScript + Vite + Tailwind CSS + `@smogon/calc` (Gen 9) com:
  - Engine de dano (`damageEngine.ts`), velocidade (`speedEngine.ts`) e overrides do RR 4.1 (`rr41Overrides.ts`).
  - **mGBA Web** (`src/vendor/mgba-wasm/`): fork compilado em WebAssembly com `readBus8` / `readRamRange` para leitura ao vivo de `gPlayerParty` (`0x02024284`) a cada 500ms, lado a lado com a calculadora.
  - **PC Box da Run**, **Toggle de Critical Hit**, **Edição rápida in-line** (Item/Nature/Ability) e **Matriz 6v6**.

## Como Rodar

### 1. Instalar dependências
```bash
npm install
```

### 2. Iniciar localmente
```bash
npm run dev
```
Abra `http://localhost:5173`, clique em **mGBA Web** na barra superior e carregue sua ROM `.gba` (e opcionalmente seu `.sav`). A calculadora sincroniza sua party automaticamente direto da RAM do emulador.

### 3. Testes, Typecheck e Build
```bash
npm run test
npm run typecheck
npm run build
```
