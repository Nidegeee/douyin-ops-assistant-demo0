import { marked } from 'marked'
import DOMPurify from 'dompurify'

export function renderMarkdown(text: string): string {
  const html = marked.parse(text, { breaks: true, async: false })
  return DOMPurify.sanitize(html)
}
