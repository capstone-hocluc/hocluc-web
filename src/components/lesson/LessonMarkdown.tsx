import ReactMarkdown, { type Components } from 'react-markdown'
import { markdownMathPlugins } from '../../lib/markdown-math'
import styles from './LessonMarkdown.module.css'

const components: Components = {
  table: ({ children }) => (
    <div className={styles.tableScroll}>
      <table>{children}</table>
    </div>
  ),
}

export default function LessonMarkdown({ content }: { content: string }) {
  return (
    <div className={styles.body}>
      <ReactMarkdown {...markdownMathPlugins} components={components} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  )
}
