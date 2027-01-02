import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Reveal } from '../components/Motion';
import { SafeImage } from '../components/SafeImage';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import type { BlogPostItem } from '../types';
import { useSeoMeta } from '../utils/seo';

export function BlogPage() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [activePost, setActivePost] = useState<BlogPostItem | null>(null);
  const [loading, setLoading] = useState(true);

  useSeoMeta({
    title: slug && activePost ? activePost.title : 'Market Guides & Insights',
    description:
      slug && activePost
        ? activePost.excerpt || activePost.title
        : 'Read property buying guides, leasing checklists, and real estate insights from CHAUDHARY AZHAR UNIPESSOAL LDA.',
    image: slug && activePost ? activePost.coverImageUrl || null : null,
    type: slug && activePost ? 'article' : 'website',
  });

  useEffect(() => {
    setLoading(true);
    if (slug) {
      fetch(`/api/blog/${slug}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => setActivePost(d.post))
        .catch(() => setActivePost(null))
        .finally(() => setLoading(false));
    } else {
      fetch('/api/blog')
        .then((r) => r.json())
        .then((d) => setPosts(d.posts || []))
        .finally(() => setLoading(false));
    }
  }, [slug]);

  if (slug) {
    if (loading) {
      return <div className="mx-auto max-w-3xl px-4 py-16"><div className="h-80 rounded-lg skeleton-shimmer border border-[#EAEAEA]" /></div>;
    }
    if (!activePost) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-[#111111]">{t('Article not found')}</h1>
          <Link to="/blog" className="mt-4 inline-block text-sm font-semibold text-[#C9A227]">{t('Back to Guides')}</Link>
        </div>
      );
    }
    return (
      <LocalizedContent>
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm text-[#777777] hover:text-[#111111]">
          <ArrowLeft className="h-4 w-4" /> {t('All Articles')}
        </Link>
        <p className="mt-6 text-xs font-medium text-[#777777]">
          {activePost.category} · {t('By')} {activePost.authorName}
          {activePost.publishedAt ? ` · ${new Date(activePost.publishedAt).toLocaleDateString()}` : ''}
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111111]">
          {activePost.title}
        </h1>
        {activePost.coverImageUrl && (
          <div className="mt-6 aspect-[16/9] overflow-hidden rounded-lg border border-[#EAEAEA]">
            <SafeImage src={activePost.coverImageUrl} alt={activePost.title} className="h-full w-full object-cover" />
          </div>
        )}
        <div className="mt-8 space-y-4 text-base leading-relaxed text-[#111111]">
          {activePost.content.split('\n\n').map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
      </article>
      </LocalizedContent>
    );
  }

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#EAEAEA] pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111111]">{t('Market Guides & Articles')}</h1>
        <p className="mt-2 text-sm text-[#777777]">
          {t('Practical research on buying, leasing, financing, and preparing residential or commercial real estate.')}
        </p>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-72 rounded-lg skeleton-shimmer border border-[#EAEAEA]" />)}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {posts.map((post, idx) => (
            <Reveal key={post.id} delayMs={Math.min(idx, 5) * 65}>
              <Link
                to={`/blog/${post.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C9A227]/45 hover:shadow-md"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F8F8F6]">
                  <SafeImage src={post.coverImageUrl} alt={post.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-[#777777]">{post.category} · {post.authorName}</p>
                  <h2 className="mt-1.5 text-lg font-bold text-[#111111] transition-colors group-hover:text-[#8C6D11]">{post.title}</h2>
                  <p className="mt-2 text-sm text-[#777777] line-clamp-3">{post.excerpt}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      )}
    </div>
    </LocalizedContent>
  );
}
