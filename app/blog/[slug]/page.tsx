import { notFound } from 'next/navigation';
import StoreNav from '../../store-nav';
import { blogDate, publishedPost } from '../../blog-data';
import { BlogCover } from '../blog-art';
import BlogLink from '../blog-link';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const post = await publishedPost((await params).slug);
  return post ? { title: post.title + ' · F de Francisca', description: post.excerpt } : {};
}
export default async function Article({ params }: Props) {
  const post = await publishedPost((await params).slug);
  if (!post) notFound();
  return <>
    <StoreNav active="blog" />
    <main className="container blog-page">
      <article className="blog-article">
        <BlogLink className="blog-read" href="/blog">← Historias del taller</BlogLink>
        <p className="blog-date">{blogDate(post.published_at)}</p>
        <h1>{post.title}</h1>
        {post.excerpt && <p className="blog-intro">{post.excerpt}</p>}
        {post.has_cover && <div className="blog-article-cover"><BlogCover id={post.id} revision={post.revision} hasCover={post.has_cover} category={post.category} /></div>}
        <div className="blog-body">{post.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
      </article>
    </main>
  </>;
}
