import { expect, test } from '@playwright/test'
import type {
  MasterDataContent,
  MdDomain,
  MdErrorCode,
  MdPattern,
} from '../../src/services/masterDataService'
import { installMasterData } from './master-data-fixture'

const domain = (code: string, nameVi: string): MdDomain => ({
  id: code,
  code,
  nameVi,
  nameEn: null,
  scope: null,
  curriculumLevel: null,
  sourceStatus: null,
  notes: null,
})
const pattern = (code: string, domainCode: string, nameVi: string): MdPattern => ({
  id: code,
  code,
  domainCode,
  nameVi,
  domainNameVi: null,
  canonicalPrompt: null,
  stimulusType: null,
  stimulusKind: null,
  responseType: null,
  primarySkillCode: null,
  difficultyBand: null,
  vactRelevance: null,
  sourceStatus: null,
  notes: null,
})
const error = (
  code: string,
  nameVi: string,
  domainCodes: string[],
  allDomains = false
): MdErrorCode => ({
  id: code,
  code,
  nameVi,
  domainCodes,
  allDomains,
  errorCategory: null,
  diagnosticRule: null,
  remediationAction: null,
  appliesToText: null,
})
const content: MasterDataContent = {
  domains: [domain('A', 'Miền A'), domain('B', 'Miền B')],
  patterns: [pattern('P-A', 'A', 'Dạng câu A'), pattern('P-B', 'B', 'Dạng câu B')],
  skills: [
    {
      id: 'S-A',
      code: 'S-A',
      nameVi: 'Kỹ năng A',
      domainCodes: ['A'],
      domainCodeText: null,
      nameEn: null,
      skillCategory: null,
      description: null,
      observableBehavior: null,
      level: null,
      prerequisiteSkillCode: null,
      vactRelevance: null,
      sourceStatus: null,
    },
  ],
  microSkills: [
    {
      id: 'M-A',
      code: 'M-A',
      skillCode: 'S-A',
      nameVi: 'Kỹ năng nhỏ A',
      defaultErrorCode: 'E-A',
      description: null,
      masteryEvidence: null,
      suggestedDrill: null,
      difficultyBand: null,
      sourceStatus: null,
    },
  ],
  mappings: [
    {
      id: 'mapping-a',
      patternCode: 'P-A',
      skillCode: 'S-A',
      microSkillCode: 'M-A',
      role: 'PRIMARY',
      weight: null,
      notes: null,
    },
  ],
  errorCodes: [
    error('E-ALL', 'Lỗi chưa phân loại', [], true),
    error('E-A', 'Lỗi trên chuỗi A', ['A']),
    error('E-B', 'Lỗi riêng B', ['B']),
    error('E-LONE', 'Đọc sai yêu cầu câu hỏi', ['A']),
  ],
}

for (const combined of [false, true]) {
  test(`the structure shows every applicable error in ${combined ? 'the parent subject' : 'a version'}`, async ({
    page,
  }) => {
    const { state } = await installMasterData(page, {
      content: { 'v-1': content },
      ...(combined
        ? {
            categories: [
              { id: 'parent', name: 'Môn tổng hợp' },
              { id: 'category-1', name: 'Môn con', parentId: 'parent' },
            ],
            activeContent: content,
          }
        : {}),
    })
    await page.goto(`/console/staff/taxonomy${combined ? '?categoryId=parent' : ''}`)
    const tree = page.getByRole('tabpanel', { name: 'Cấu trúc', exact: true })
    const a = tree
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Miền A', exact: true }) })
    const b = tree
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Miền B', exact: true }) })
    const aError = a.getByRole('button', { name: 'Lỗi trên chuỗi A', exact: true })
    const loneError = a.getByRole('button', { name: 'Đọc sai yêu cầu câu hỏi', exact: true })
    // Every domain is carried on, not only the first.
    await expect(a.getByRole('button', { name: 'Kỹ năng nhỏ A', exact: true })).toBeVisible()
    await expect(b.getByRole('button', { name: 'Dạng câu B', exact: true })).toBeVisible()
    await expect(aError).toHaveCount(1)
    await expect(aError).toBeVisible()
    await expect(loneError).toBeVisible()
    await expect(a.getByRole('button', { name: 'Lỗi chưa phân loại', exact: true })).toBeVisible()
    await expect(a.getByRole('button', { name: 'Lỗi riêng B', exact: true })).toHaveCount(0)
    await expect(b.getByRole('button', { name: 'Lỗi riêng B', exact: true })).toBeVisible()
    await expect(b.getByRole('button', { name: 'Lỗi chưa phân loại', exact: true })).toBeVisible()
    await expect(b.getByRole('button', { name: 'Lỗi trên chuỗi A', exact: true })).toHaveCount(0)
    await expect(tree.getByText(/^Lỗi sai thường gặp\s*4$/)).toBeVisible()

    // Chain, additional and collapsed errors line up under the same column head.
    const chainBox = await aError.boundingBox()
    const loneBox = await loneError.boundingBox()
    const bBox = await b.getByRole('button', { name: 'Lỗi riêng B', exact: true }).boundingBox()
    expect(Math.abs(loneBox!.x - chainBox!.x)).toBeLessThan(1)
    expect(Math.abs(bBox!.x - chainBox!.x)).toBeLessThan(1)
    expect(loneBox!.y).toBeGreaterThanOrEqual(chainBox!.y + chainBox!.height)

    // The micro-skill hangs under its skill, a little in, and the line on to its mistake leaves from it.
    const skillBox = await a.getByRole('button', { name: 'Kỹ năng A', exact: true }).boundingBox()
    const microBox = await a.getByRole('button', { name: 'Kỹ năng nhỏ A', exact: true }).boundingBox()
    expect(microBox!.y).toBeGreaterThanOrEqual(skillBox!.y + skillBox!.height)
    expect(microBox!.x).toBeGreaterThan(skillBox!.x)
    expect(
      Math.abs(chainBox!.y + chainBox!.height / 2 - (microBox!.y + microBox!.height / 2))
    ).toBeLessThan(2)
    await expect(tree.getByRole('button', { name: 'Lỗi chưa phân loại', exact: true })).toHaveCount(
      2
    )

    await loneError.click()
    const detail = page.getByRole('dialog', { name: 'Chi tiết lỗi sai thường gặp' })
    await expect(detail.getByText('E-LONE', { exact: true })).toBeVisible()
    await expect(loneError).toHaveClass(/ring-2/)
    if (combined)
      await expect(detail.getByRole('button', { name: 'Sửa', exact: true })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(detail).toBeHidden()

    await tree.getByRole('searchbox').fill('Đọc sai yêu cầu câu hỏi')
    await expect(a).toBeVisible()
    await expect(b).toHaveCount(0)
    await expect(loneError).toBeVisible()
    await expect(a.getByRole('button', { name: 'Dạng câu A', exact: true })).toBeVisible()
    await tree.getByRole('searchbox').fill('Lỗi chưa phân loại')
    await expect(a).toBeVisible()
    await expect(b).toBeVisible()
    expect(state.unmatched).toEqual([])
    expect(state.pageErrors).toEqual([])
  })
}
