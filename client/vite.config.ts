import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

/** Copies root data_no.json into dist/ on production build without modifying the source file. */
function copyDataJson(): Plugin {
  let outDir = 'dist'
  return {
    name: 'copy-data-json',
    configResolved(config) {
      outDir = config.build.outDir
    },
    writeBundle() {
      const src = path.join(rootDir, 'data_no.json')
      const dest = path.resolve(rootDir, outDir, 'data_no.json')
      if (fs.existsSync(src)) {
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.copyFileSync(src, dest)
      }
    },
  }
}

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
  plugins: [tailwindcss(), react(), copyDataJson()],
})
