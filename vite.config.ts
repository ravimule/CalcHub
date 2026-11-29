import {defineConfig} from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({base:process.env.BASE_PATH || '/CalcHub/',plugins:[react(),tailwind()],test:{include:['src/tests/**/*.test.ts']}})
