import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import tailwindcss from 'tailwindcss';
import { codexAuth } from './codex-auth.mjs';
import { publishedApi } from './published-api.mjs';
import { draftApi } from './draft-api.mjs';

const agentComponents = fileURLToPath(new URL('./src/components/ui', import.meta.url));

const codex = codexAuth();

export default defineConfig({
  server: { host: '127.0.0.1', fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/local-data/**', '**/local-data'] } },
  build: { rollupOptions: { input: fileURLToPath(new URL('./home.html', import.meta.url)) } },
  plugins: [codex, publishedApi(), draftApi({ deploy: codex.api.deploy })],
  resolve: { dedupe: ['react', 'react-dom'] },
  css: {
    postcss: {
      plugins: [tailwindcss({
        content: [agentComponents + '/{AgentChat,AIAgentActivity,AIResponse,PromptInput,ExpandableDataRow,DemoExpandableDataRow,sheet}.tsx'],
        darkMode: 'class',
        important: '.agent-ui',
        corePlugins: { preflight: false },
        theme: {
          extend: {
            colors: {
              foreground: 'rgb(var(--agent-tailwind-ink) / <alpha-value>)',
              'muted-foreground': 'rgb(var(--agent-tailwind-muted) / <alpha-value>)',
              border: 'rgb(var(--agent-tailwind-border) / <alpha-value>)',
              surface: 'rgb(var(--agent-tailwind-surface) / <alpha-value>)',
              'surface-raised': 'rgb(var(--agent-tailwind-raised) / <alpha-value>)',
            },
            fontFamily: { sans: ['var(--font-sans)'] },
          },
        },
      })],
    },
  },
});
