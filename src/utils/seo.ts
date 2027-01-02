import { useEffect } from 'react';

const SITE_NAME = 'CHAUDHARY AZHAR UNIPESSOAL LDA';
const DEFAULT_DESCRIPTION =
  'Residential and commercial real estate sales, rentals, and property management by CHAUDHARY AZHAR UNIPESSOAL LDA in Lisboa, Portugal.';
const JSON_LD_SCRIPT_ID = 'ca-jsonld';

export interface SeoMetaOptions {
  title: string;
  description?: string;
  image?: string | null;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | null;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(url: string): void {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

function setJsonLd(payload: Record<string, unknown> | null | undefined): void {
  const existing = document.getElementById(JSON_LD_SCRIPT_ID);
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  const script = existing instanceof HTMLScriptElement ? existing : document.createElement('script');
  script.id = JSON_LD_SCRIPT_ID;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(payload);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function useSeoMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  image,
  type = 'website',
  jsonLd,
}: SeoMetaOptions): void {
  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} — ${SITE_NAME}`;
    const canonicalUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const resolvedImage =
      image && typeof window !== 'undefined'
        ? image.startsWith('http')
          ? image
          : `${window.location.origin}${image.startsWith('/') ? '' : '/'}${image}`
        : null;

    document.title = fullTitle;
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);

    if (canonicalUrl) {
      setCanonicalLink(canonicalUrl);
      setMetaTag('property', 'og:url', canonicalUrl);
    }
    if (resolvedImage) {
      setMetaTag('property', 'og:image', resolvedImage);
      setMetaTag('name', 'twitter:image', resolvedImage);
    }

    if (jsonLdSerialized) {
      try {
        setJsonLd(JSON.parse(jsonLdSerialized) as Record<string, unknown>);
      } catch {
        setJsonLd(null);
      }
    } else {
      setJsonLd(null);
    }

    return () => {
      const existing = document.getElementById(JSON_LD_SCRIPT_ID);
      if (existing) existing.remove();
    };
  }, [title, description, image, type, jsonLdSerialized]);
}
