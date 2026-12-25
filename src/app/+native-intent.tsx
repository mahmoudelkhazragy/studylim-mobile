/**
 * Opens studylim.com links inside the app: programs, universities, scholarships, articles and tracking
 * go to their native screens; any other page of the site opens in the in-app page view.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    // Files or text shared from another app (WhatsApp, gallery, Files) arrive as studylim://dataUrl=studylimShareKey
    if (path.includes('dataUrl=')) return '/share-target';
    const url = path.startsWith('http') ? new URL(path) : null;
    if (url && !/(^|\.)studylim\.com$/.test(url.hostname)) return path;
    const pathname = url ? url.pathname : path.replace(/^studylim:\/\//, '/').split('?')[0];
    const query = url ? url.searchParams : new URLSearchParams(path.split('?')[1] || '');
    const seg = pathname.split('/').filter(Boolean);
    if (/^(ar|en|tr|ru|fa|tk|uz)$/.test(seg[0] || '')) seg.shift();
    const [a, b, c] = seg;
    if (!url) return path; // studylim:// links are app routes already
    if (a === 'track') { const code = b || query.get('code') || query.get('token'); return code ? `/track?code=${encodeURIComponent(code)}` : '/track'; }
    if (a === 'programs' && c) return `/program/${encodeURIComponent(c)}`;
    if (a === 'universities' && b === 'detail' && c) return `/university/${encodeURIComponent(c)}`;
    if (a === 'universities' && c) return `/university/${encodeURIComponent(c)}`;
    if (a === 'scholarships' && c) return `/scholarship/${encodeURIComponent(c)}`;
    if (a === 'scholarships' && b) return `/scholarship/${encodeURIComponent(b)}`;
    if (a === 'blog' && b && !['category', 'tag', 'author'].includes(b)) return `/article/${encodeURIComponent(b)}`;
    if (a === 'apply') return `/apply${query.get('program') ? `?program=${query.get('program')}` : ''}`;
    if (a === 'contact') return '/contact';
    if (a === 'about') return '/about';
    if (!a) return '/';
    if (a === 'programs') return '/catalog';
    if (a === 'universities') return '/catalog?seg=universities';
    if (a === 'scholarships') return '/catalog?seg=scholarships';
    if (a === 'blog') return '/articles';
    return `/webview?url=${encodeURIComponent(url.toString())}`;
  } catch {
    return '/';
  }
}
