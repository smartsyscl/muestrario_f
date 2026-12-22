export default function BlogArt({ tone = 'Taller' }: { tone?: string }) {
  return <div className="blog-art" data-tone={tone} aria-hidden="true">
    <svg viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
      <circle cx="295" cy="45" r="105" fill="currentColor" opacity=".1" />
      <path d="M0 185H360" stroke="currentColor" opacity=".25" />
      <g transform="translate(100 12)">
        <path d="M70 103v67 M42 173h56" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        <path d="M27 30Q70 21 113 30L128 104Q70 115 12 104Z" fill="#d591a7" />
        <path d="M27 30L40 28 29 106 12 104Z M56 26L70 26 70 110 51 109Z M84 27L98 28 109 107 90 109Z M109 29L113 30 128 104 119 106Z" fill="currentColor" opacity=".84" />
        <path d="M27 30Q70 21 113 30M12 104Q70 115 128 104" fill="none" stroke="currentColor" strokeWidth="2" opacity=".6" />
      </g>
    </svg>
  </div>;
}

export function BlogCover({ id, revision, hasCover, category }: {
  id: string; revision: number; hasCover: boolean; category: string;
}) {
  return hasCover
    ? <img className="blog-cover-image" src={`/api/blog/cover/${id}?v=${revision}`} alt="" width="1280" height="800" loading="lazy" />
    : <BlogArt tone={category} />;
}
