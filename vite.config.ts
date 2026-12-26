import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function githubPagesSpaFallback(): Plugin {
  let outputDirectory = ''

  return {
    name: 'github-pages-spa-fallback',
    configResolved(config) {
      outputDirectory = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      await copyFile(resolve(outputDirectory, 'index.html'), resolve(outputDirectory, '404.html'))
    },
  }
}

export default defineConfig(({ mode }) => ({
  base: mode === 'github-pages' ? '/urbanspice.co/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === 'github-pages' ? [githubPagesSpaFallback()] : []),
  ],
}))
