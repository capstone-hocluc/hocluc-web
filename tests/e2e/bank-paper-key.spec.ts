import { expect, test, type Page } from '@playwright/test'
import { bankRoundPaper, installBankRoundFixture } from './bank-rounds-fixture'

const paper = { ...bankRoundPaper, status: 'DONE', questionCount: 102, hasExamFile: true }
const key = { name: 'dap-an.md', mimeType: 'text/markdown', buffer: Buffer.from('| 12 | B |') }

async function setup(page: Page) {
  const fixture = await installBankRoundFixture(page)
  let current = paper
  await page.route('**/api/v1/question-bank/sources', route =>
    route.fulfill({ json: { success: true, data: [current] } }),
  )
  await page.goto('/console/staff/question-bank')
  await page.getByRole('tab', { name: 'Đề đã nạp' }).click()
  return {
    ...fixture,
    finish: () => { current = { ...paper, questionCount: 120 } },
    queue: () => { current = { ...paper, status: 'PENDING', progress: 'Đang chờ...' } },
    dialog: page.getByRole('dialog', { name: /^(Nạp đáp án|Kết quả nạp đáp án|Đọc lại đề) ·/ }),
  }
}

test('uploads an official key and shows the matching results', async ({ page }, info) => {
  const { dialog, state } = await setup(page)
  await page.getByRole('button', { name: 'Thao tác khác với Đề 2021' }).click()
  await page.getByRole('menuitem', { name: 'Nạp đáp án' }).click()
  await expect(dialog.getByRole('button', { name: 'Nạp đáp án', exact: true })).toBeDisabled()
  await dialog.getByLabel('File đáp án').setInputFiles(key)
  await dialog.getByRole('button', { name: /Nguồn đáp án/ }).click()
  await page.getByRole('option', { name: 'Đáp án chính thức' }).click()
  await dialog.screenshot({ path: info.outputPath('nap-dap-an.png') })

  let showResult: () => void = () => {}
  const waitForResult = new Promise<void>(resolve => { showResult = resolve })
  await page.route('**/sources/*/answer-key', async route => {
    await waitForResult
    await route.fulfill({ json: { success: true, data: {
      matchedCount: 7, changedNumbers: [12, 18], skippedNumbers: [23], unmatchedNumbers: [103],
    } } })
  })
  const request = page.waitForRequest('**/sources/*/answer-key')
  await dialog.getByRole('button', { name: 'Nạp đáp án', exact: true }).click()
  expect((await request).postData()).toMatch(/name="answerSource"\r\n\r\nPUBLISHED_KEY\r\n/)
  await expect(dialog.locator('[aria-busy="true"]')).toBeVisible()
  showResult()
  await expect(dialog.getByRole('heading')).toContainText('Kết quả nạp đáp án')
  await expect(dialog.getByText('2 câu (12, 18)')).toBeVisible()
  await expect(dialog.getByText('1 câu (23)')).toBeVisible()
  await expect(dialog.getByText('1 câu (103)')).toBeVisible()
  await dialog.screenshot({ path: info.outputPath('ket-qua-nap-dap-an.png') })
  expect(state.pageErrors).toEqual([])
})

test('confirms a fresh read with or without a replacement key', async ({ page }, info) => {
  const fixture = await setup(page)
  const menu = page.getByRole('button', { name: 'Thao tác khác với Đề 2021' })
  const reread = page.getByRole('menuitem', { name: 'Đọc lại đề' })
  const { dialog, state } = fixture
  const submitted: string[] = []
  await page.route('**/sources/*/reread', async route => {
    submitted.push(route.request().postData() ?? '')
    fixture.queue()
    await route.fulfill({ status: 202, json: { success: true, data: { ...paper, status: 'PENDING' } } })
    fixture.finish()
  })
  await menu.click()
  await reread.click()
  await expect(dialog.getByText(/tốn token/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Xác nhận đọc lại' })).toBeEnabled()
  await dialog.getByRole('button', { name: 'Hủy' }).click()
  expect(submitted).toHaveLength(0)

  await menu.click()
  await reread.click()
  await dialog.getByLabel('File đáp án', { exact: true }).setInputFiles(key)
  await dialog.screenshot({ path: info.outputPath('doc-lai-de.png') })
  await dialog.getByRole('button', { name: 'Xác nhận đọc lại' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(/Đã xếp hàng đề Đề 2021/)).toBeVisible()
  expect(submitted[0]).toContain('filename="dap-an.md"')
  expect(submitted[0]).toMatch(/name="answerSource"\r\n\r\nREFERENCE_KEY\r\n/)

  await menu.click()
  await reread.click()
  await dialog.getByRole('button', { name: 'Xác nhận đọc lại' }).click()
  await expect(dialog).toBeHidden()
  expect(submitted).toHaveLength(2)
  expect(submitted[1]).not.toContain('answerSource')
  expect(state.pageErrors).toEqual([])
})
