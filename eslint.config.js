import tseslint from 'typescript-eslint'
export default tseslint.config({ignores:['node_modules/**','dist/**','.ssr/**','assets/**','sw.js','test-results/**','playwright-report/**']}, ...tseslint.configs.recommended)
