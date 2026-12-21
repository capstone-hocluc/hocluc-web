import { expect, it } from 'vitest'
import { initialStages, markAllDone, replaySteps, toolLine, traceLines } from '../../src/hooks/ai-run-stages'
import { assistantError } from '../../src/components/management/ai-assistant/chat/assistant-error'
import { followUps, replyText } from '../../src/components/management/ai-assistant/chat/reply-text'
import { stageHeads, stageParts, stepHint } from '../../src/components/management/ai-assistant/chat/run-parts'

it('uses the same labels for live and saved calls and discards result echoes', () => {
  expect(toolLine({ tool: 'read_exam' }).label).toBe('Đọc đề')
  expect(toolLine({ tool: 'compose_exam' }).label).toBe('Soạn đề mới')
  expect(toolLine({ tool: 'constructor' }).label).toBe('Xử lý yêu cầu')
  expect(traceLines([
    { type: 'TOOL_CALL', toolName: 'rewrite_questions' },
    { type: 'TOOL_RESULT', text: 'id' },
    { type: 'FINAL', text: 'answer' },
  ])).toEqual(['Viết lại câu'])
  expect(traceLines(['Gọi công cụ read_exam', 'Kết quả read_exam', 'unknown_tool · 123'])).toEqual(['Đọc đề', 'Xử lý yêu cầu'])
})

it('keeps internal stage data out of progress', () => {
  expect(stepHint('Phần 1 · câu 1–3')).toBe('Phần 1 · câu 1–3')
  expect(stepHint('Đọc đề VACT_2025')).toBeUndefined()
  expect(stepHint('Đọc câu MA.Q22')).toBeUndefined()
  expect(stepHint('Đang đọc {"id":"x"}')).toBeUndefined()
  const stages = replaySteps([
    { type: 'stage', at: 1, data: { stage: 'INTERNAL', status: 'running' } },
    { type: 'tool', at: 2, data: { tool: 'unknown_tool', arguments: { query: 'MA.Q22' } } },
  ], 'compose', 3)
  expect(JSON.stringify(stageParts(stages!))).not.toMatch(/INTERNAL|unknown_tool|MA\.Q22/)
})

it('ignores diagnostics and prioritises a specific code over the HTTP status', () => {
  expect(assistantError({ message: 'OpenAI-style API HTTP 400' })).toBe(assistantError(null))
  expect(assistantError({ status: 429 })).toContain('đang bận')
  expect(assistantError({ status: 400, code: 'AI_ASSISTANT_MESSAGE_TOO_LONG' })).toContain('dài quá')
  expect(assistantError({ code: 'AI_DOCUMENT_VERSION_CONFLICT', status: 409 })).toContain('Đề đã thay đổi')
})

it('normalises formula delimiters without rewriting existing inline math', () => {
  expect(replyText('VACT_2025 MA.Q22 \\(x_1\\) $a_b$')).toBe('VACT 2025 câu 22 $x_1$ $a_b$')
  expect(replyText('\\[x^2\\]')).toBe('$$\nx^2\n$$')
  expect(replyText('$$x^2$$')).toBe('$$\nx^2\n$$')
})

it('drops blank and duplicate suggestions', () => {
  expect(followUps([' ', ' Thêm  câu?', 'thêm câu'])).toEqual([{ prompt: 'Thêm câu?', title: 'Thêm câu?' }])
})

it('shows a stage only once it has started', () => {
  const stages = initialStages('compose', false, 0)
  expect(stageHeads(stages).map((head) => head.id)).toEqual(['explore'])
  expect(stageParts(stages).filter((part) => part.type === 'reasoning')).toHaveLength(1)
})

it('a run that ends early does not show the stages it never reached', () => {
  const stages = markAllDone(initialStages('compose', false, 0), 10)
  expect(stageHeads(stages).map((head) => head.id)).toEqual(['explore'])
})
