import { defineConfig } from 'tsup'

// Docker image builds set DOCKER_BUILD=1 to skip heavy DTS (533KB+) / sourcemaps.
const docker = process.env.DOCKER_BUILD === '1'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: docker ? false : { resolve: true },
  clean: true,
  sourcemap: !docker,
  tsconfig: './tsconfig.json',
})
