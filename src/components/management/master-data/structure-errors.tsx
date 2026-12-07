import type { MdErrorCode } from '../../../services/masterDataService'
import { errorCodePresentation } from './error-code-presentation'
import { Detail, RecordTitle, Section, type Open } from './structure-parts'

/** The mistakes seen in a domain, its own before the subject-wide ones: how to spot each and how to help. */
export default function StructureErrors({ errorCodes, onOpen }: { errorCodes: MdErrorCode[]; onOpen: Open }) {
  const ordered = [...errorCodes].sort((a, b) => Number(a.allDomains) - Number(b.allDomains))
  return (
    <Section kind="errorCodes" count={ordered.length} empty="Chưa có lỗi sai.">
      {ordered.map((error) => {
        const presentation = errorCodePresentation(error)
        const tags = [presentation.category, error.allDomains ? 'Toàn môn học' : null].filter(Boolean)
        return (
          <li key={error.code} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <RecordTitle kind="errorCodes" code={error.code} name={presentation.name} onOpen={onOpen} />
              <span className="text-xs text-text-tertiary">{tags.join(' · ')}</span>
            </div>
            <div className="grid gap-x-6 md:grid-cols-2">
              <Detail label="Dấu hiệu nhận biết">{presentation.diagnostic}</Detail>
              <Detail label="Gợi ý hỗ trợ">{presentation.support}</Detail>
            </div>
          </li>
        )
      })}
    </Section>
  )
}
