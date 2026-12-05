import { createHash } from 'node:crypto'
import { collapseReferenceWs, REFERENCE_EXCERPT_MAX } from '@seo/shared'

export function hashReferenceText(text: string): { hash: string; excerpt: string } {
  const collapsed = collapseReferenceWs(text)
  return {
    hash: createHash('sha256').update(collapsed).digest('hex'),
    excerpt: collapsed.slice(0, REFERENCE_EXCERPT_MAX),
  }
}
