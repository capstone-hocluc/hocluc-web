import { toolLabel } from '../../../../hooks/ai-run-stages'

// Preserve code examples and existing math when adapting older replies.
const tokens = /https?:\/\/[^\s)]+|```[\s\S]*?```|`[^`\n]*`|\$\$([\s\S]+?)\$\$|\$[^\n$]+\$|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]|\bVACT_(\d{4})\b|\b[A-Z]{2,}\.Q(\d+)\b|\b[a-z]+(?:_[a-z]+)+\b/g

export function replyText(text: string) {
  return text.replace(tokens, (token, display, inline, block, year, question) => {
    if (display || block) return '\n\n$$\n' + (display ?? block).trim() + '\n$$\n\n'
    if (inline) return '$' + inline.trim() + '$'
    if (year) return 'VACT ' + year
    if (question) return 'câu ' + question
    if (/^[a-z]+_/.test(token)) return toolLabel(token).toLocaleLowerCase('vi')
    return token
  }).trim()
}

export function followUps(prompts: readonly string[]) {
  const seen = new Set<string>()
  return prompts.flatMap((value) => {
    const prompt = value.normalize().trim().replace(/\s+/g, ' ')
    const title = replyText(prompt)
    const key = title.toLocaleLowerCase('vi').replace(/[.?!]+$/, '')
    if (!key || seen.has(key)) return []
    seen.add(key)
    return [{ prompt, title }]
  })
}
