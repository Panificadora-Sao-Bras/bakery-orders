import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  // Em watch não limpa o dist: a API compila em paralelo e perderia os .d.ts.
  clean: !options.watch,
  sourcemap: true,
}));
