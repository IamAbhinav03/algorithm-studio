import { defineConfig, searchForWorkspaceRoot } from 'vite'

export default defineConfig({
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../api/app/lesson_learning.json'] },
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
