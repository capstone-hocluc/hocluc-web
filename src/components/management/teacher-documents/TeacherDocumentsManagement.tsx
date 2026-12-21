import PageHeading from '../../console/page-heading'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import TeacherDocumentStatusTab from './TeacherDocumentStatusTab'
import TeacherDocumentTypesTab from './TeacherDocumentTypesTab'

interface TeacherDocumentsManagementProps {
  title: string
  canManageTypes: boolean
}

export default function TeacherDocumentsManagement({
  title,
  canManageTypes,
}: TeacherDocumentsManagementProps) {
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title={title} />

      <ConsoleTabs defaultValue="teachers">
        <ConsoleTabsList aria-label={title}>
          <ConsoleTabsTrigger value="teachers">Giáo viên</ConsoleTabsTrigger>
          {canManageTypes && (
            <ConsoleTabsTrigger value="types">Loại giấy tờ</ConsoleTabsTrigger>
          )}
        </ConsoleTabsList>

        <ConsoleTabsContent value="teachers">
          <TeacherDocumentStatusTab />
        </ConsoleTabsContent>

        {canManageTypes && (
          <ConsoleTabsContent value="types">
            <TeacherDocumentTypesTab />
          </ConsoleTabsContent>
        )}
      </ConsoleTabs>
    </section>
  )
}
