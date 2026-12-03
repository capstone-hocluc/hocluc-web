/** Words of model ids that are written their own way. */
const WORDS: Record<string, string> = {
  gpt: 'GPT',
  claude: 'Claude',
  gemini: 'Gemini',
  gemma: 'Gemma',
  llama: 'Llama',
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
  kimi: 'Kimi',
  glm: 'GLM',
  grok: 'Grok',
  mistral: 'Mistral',
  oss: 'OSS',
  vl: 'VL',
}

/** "1m" → "1M ngữ cảnh": the context-size marker some routers add to a model id ("gpt-6-luna[1m]"). */
function contextNote(marker: string) {
  return `${marker.toUpperCase()} ngữ cảnh`
}

/**
 * A readable name for a model the provider lists by id only: "cx/gpt-6-luna[1m]" reads "GPT 6 Luna · 1M ngữ cảnh",
 * "anthropic/claude-opus-5-5" reads "Claude Opus 5.5". The router prefix is left out; the id itself stays next to the
 * name wherever it is shown, so nothing is lost.
 */
export function readableModelName(id: string): string {
  let base = id.slice(id.lastIndexOf('/') + 1).trim()
  let note: string | null = null
  const marker = base.match(/\[(\d+[km])\]$/i)
  if (marker) {
    note = contextNote(marker[1])
    base = base.slice(0, marker.index).trim()
  }
  const words: string[] = []
  for (const token of base.split(/[-_\s]+/).filter(Boolean)) {
    const previous = words[words.length - 1]
    // "5-5" in an id is the version 5.5: a lone number after a number joins it.
    if (/^\d+$/.test(token) && previous !== undefined && /^\d+(\.\d+)*$/.test(previous)) {
      words[words.length - 1] = `${previous}.${token}`
      continue
    }
    const lower = token.toLowerCase()
    words.push(WORDS[lower] ?? (/^\d/.test(token) ? token : token.charAt(0).toUpperCase() + token.slice(1)))
  }
  const name = words.join(' ') || id
  return note ? `${name} · ${note}` : name
}
