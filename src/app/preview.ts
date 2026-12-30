import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import english from '@brand/assets/og-en.png';
import spanish from '@brand/assets/og-es.png';
import { publicUrl } from '@/public-url';
import type { Language } from '@/rules/language';

const images = { en: english, es: spanish };

type Shared = { language: Language; title: string; description: string; path?: string };

/**
 * What a page says of itself, also where its link is shared. The image is the same for every page of a language and
 * is drawn beforehand, by `npm run previews` in `brand/templates/`. So a Post adds only its title, as text: whoever
 * shows a link keeps its image for long, also after the Post is deleted or hidden.
 */
export async function described({ language, title, description, path }: Shared): Promise<Metadata> {
  const t = await getTranslations({ locale: language, namespace: 'Preview' });
  const { src, width, height } = images[language];
  return {
    title,
    description,
    openGraph: {
      siteName: 'Techie',
      type: 'website',
      locale: language,
      title,
      description,
      ...(path && { url: publicUrl() + path }),
      images: { url: publicUrl() + src, width, height, type: 'image/png', alt: t('image') },
    },
    twitter: { card: 'summary_large_image' },
  };
}
