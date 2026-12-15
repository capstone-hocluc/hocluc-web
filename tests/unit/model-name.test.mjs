import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, names
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, ws: false } })
  names = await vite.ssrLoadModule('/src/components/management/ai-settings/model-name.ts')
})
after(async () => { await vite?.close() })

test('a model listed by id only reads as a name', () => {
  assert.equal(names.readableModelName('cx/gpt-6-luna'), 'GPT 6 Luna')
  assert.equal(names.readableModelName('cx/gpt-6-luna[1m]'), 'GPT 6 Luna · 1M ngữ cảnh')
  assert.equal(names.readableModelName('anthropic/claude-opus-5-5'), 'Claude Opus 5.5')
  assert.equal(names.readableModelName('ag/gemini-3.8-flash-high'), 'Gemini 3.8 Flash High')
  assert.equal(names.readableModelName('gpt-6.2-sol'), 'GPT 6.2 Sol')
  assert.equal(names.readableModelName('oc/deepseek-v4.1-flash-free'), 'DeepSeek V4.1 Flash Free')
})
