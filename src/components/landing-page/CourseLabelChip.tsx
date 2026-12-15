// The administrator's course label (Thi thử, Luyện đề...) on a public course card.
export default function CourseLabelChip({ name }: { name: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded-md bg-(--blue-soft) px-2 py-0.5 text-xs font-bold text-(--blue-text)">
      {name}
    </span>
  )
}
