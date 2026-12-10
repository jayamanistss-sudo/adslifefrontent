import { useEffect } from 'react';

interface SeoMetaOptions {
  title: string;
  description: string;
  canonical?: string;
  image?: string;
  keywords?: string;
}

function setMeta(selector: string, attr: 'content', value: string) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

// Dynamic pages (offer/vendor detail) render one static <title>/<meta> pair
// from index.html for every URL otherwise — search engines see thousands of
// pages with an identical title and description, which reads as duplicate
// content. This hook overwrites the tags for the page's lifetime and puts
// index.html's originals back on unmount so route changes never leak stale
// per-page SEO onto the next screen.
export function useSeoMeta({ title, description, canonical, image, keywords }: SeoMetaOptions) {
  useEffect(() => {
    const prevTitle = document.title;
    const prevCanonical = document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
    const prevDescription = document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? null;
    const prevKeywords = document.head.querySelector('meta[name="keywords"]')?.getAttribute('content') ?? null;
    const prevOgTitle = document.head.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? null;
    const prevOgDescription = document.head.querySelector('meta[property="og:description"]')?.getAttribute('content') ?? null;
    const prevOgUrl = document.head.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? null;
    const prevOgImage = document.head.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? null;
    const prevTwitterTitle = document.head.querySelector('meta[name="twitter:title"]')?.getAttribute('content') ?? null;
    const prevTwitterDescription = document.head.querySelector('meta[name="twitter:description"]')?.getAttribute('content') ?? null;

    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
    if (keywords) setMeta('meta[name="keywords"]', 'content', keywords);
    if (image) {
      setMeta('meta[property="og:image"]', 'content', image);
      setMeta('meta[name="twitter:image"]', 'content', image);
    }
    if (canonical) {
      setMeta('meta[property="og:url"]', 'content', canonical);
      let link = document.head.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonical);
    }

    return () => {
      document.title = prevTitle;
      if (prevDescription != null) setMeta('meta[name="description"]', 'content', prevDescription);
      if (prevKeywords != null) setMeta('meta[name="keywords"]', 'content', prevKeywords);
      if (prevOgTitle != null) setMeta('meta[property="og:title"]', 'content', prevOgTitle);
      if (prevOgDescription != null) setMeta('meta[property="og:description"]', 'content', prevOgDescription);
      if (prevOgUrl != null) setMeta('meta[property="og:url"]', 'content', prevOgUrl);
      if (prevOgImage != null) setMeta('meta[property="og:image"]', 'content', prevOgImage);
      if (prevTwitterTitle != null) setMeta('meta[name="twitter:title"]', 'content', prevTwitterTitle);
      if (prevTwitterDescription != null) setMeta('meta[name="twitter:description"]', 'content', prevTwitterDescription);
      if (prevCanonical != null) {
        const link = document.head.querySelector('link[rel="canonical"]');
        if (link) link.setAttribute('href', prevCanonical);
      }
    };
  }, [title, description, canonical, image, keywords]);
}
