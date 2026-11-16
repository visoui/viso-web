import { createContentLoader } from 'vitepress'

export interface Post {
  url: string
  title: string
  description: string
  date: string
  author: string
  tag: string
  lang: 'en' | 'zh'
}

declare const data: Post[]
export { data }

export default createContentLoader(['blog/*.md', 'zh/blog/*.md'], {
  transform(raw): Post[] {
    return raw
      .filter((p) => !/\/blog\/?$/.test(p.url))
      .map((p) => ({
        url: p.url,
        title: p.frontmatter.title ?? '',
        description: p.frontmatter.description ?? '',
        date: String(p.frontmatter.date ?? ''),
        author: p.frontmatter.author ?? 'The Viso Team',
        tag: p.frontmatter.tag ?? '',
        lang: p.url.startsWith('/zh/') ? 'zh' : 'en',
      }))
      .sort((a, b) => b.date.localeCompare(a.date))
  },
})
