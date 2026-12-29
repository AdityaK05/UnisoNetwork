import { copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultTreeAdapter as tree, parse, serialize } from 'parse5';
import sharp from 'sharp';

const output = 'dist/public';
const assets = 'client/public';
const pages = [
  {
    path: '/', file: 'index.html',
    title: 'UNiSO | Your campus network',
    description: 'Join student groups, take part in forums and explore campus events, internships and resources on UNiSO.',
  },
  {
    path: '/login', file: 'login.html',
    title: 'Log in | UNiSO',
    description: 'Log in to UNiSO to catch up with your student groups, campus discussions and events.',
  },
  {
    path: '/signup', file: 'signup.html',
    title: 'Sign up | UNiSO',
    description: 'Create a UNiSO account to join your campus network, meet other students and find opportunities.',
  },
  {
    path: '/forgot-password', file: 'forgot-password.html', noindex: true,
    title: 'Forgot password | UNiSO',
    description: 'Request an email to reset your UNiSO password.',
  },
  {
    path: '/reset-password', file: 'reset-password.html', noindex: true,
    title: 'Reset password | UNiSO',
    description: 'Choose a new password for your UNiSO account.',
  },
  {
    path: '/privacy', file: 'privacy.html',
    title: 'Privacy policy (draft) | UNiSO',
    description: 'Draft privacy notice describing what data UNiSO stores and how it is protected.',
  },
  {
    path: '/terms', file: 'terms.html',
    title: 'Terms of use (draft) | UNiSO',
    description: 'Draft terms of use for participating in student groups, forums and campus listings on UNiSO.',
  },
  {
    path: '/support', file: 'support.html',
    title: 'Support | UNiSO',
    description: 'Report a bug, share feedback or contact the UNiSO maintainers.',
  },
  {
    path: '/404.html', file: '404.html', noindex: true,
    title: 'Page not found | UNiSO',
    description: 'The page you requested could not be found on UNiSO.',
  },
  {
    path: '/private.html', file: 'private.html', noindex: true,
    title: 'Member area | UNiSO',
    description: 'Log in to access your private UNiSO pages.',
  },
];

const site = process.env.PUBLIC_SITE_URL?.trim();
const origin = site ? URL.parse(site) : null;
if (site && (!origin || !['http:', 'https:'].includes(origin.protocol) ||
    origin.username || origin.password || origin.href !== `${origin.origin}/`)) {
  throw new Error('PUBLIC_SITE_URL must be an HTTP(S) origin without credentials, path, query or fragment.');
}
if (!origin) {
  console.warn('PUBLIC_SITE_URL is unset: omitting canonical URLs, sharing URLs and images, and sitemap.xml.');
}

const template = await readFile(join(output, 'index.html'), 'utf8');
const icons = [
  { rel: 'icon', href: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
  { rel: 'icon', href: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
];
const preview = '/preview.png';
const imageAlt = 'Students with a laptop and phone surrounded by campus activity icons';

function managedTag(node) {
  if (node.tagName === 'title') return true;
  const attr = name => node.attrs?.find(item => item.name === name)?.value.toLowerCase();
  if (node.tagName === 'link') {
    return ['canonical', 'icon', 'apple-touch-icon'].includes(attr('rel'));
  }
  if (node.tagName !== 'meta') return false;
  const key = attr('property') || attr('name') || '';
  return ['description', 'robots'].includes(key) || key.startsWith('og:') || key.startsWith('twitter:');
}

function render(page) {
  const document = parse(template);
  const html = document.childNodes.find(node => node.tagName === 'html');
  const head = html.childNodes.find(node => node.tagName === 'head');
  head.childNodes.filter(managedTag).forEach(node => tree.detachNode(node));

  function append(tag, attributes, text) {
    const attrs = Object.entries(attributes).map(([name, value]) => ({ name, value }));
    const element = tree.createElement(tag, head.namespaceURI, attrs);
    if (text) tree.insertText(element, text);
    tree.appendChild(head, element);
  }
  const meta = (name, content) => append('meta', { name, content });
  const og = (property, content) => append('meta', { property: `og:${property}`, content });

  append('title', {}, page.title);
  meta('description', page.description);
  if (page.noindex) meta('robots', 'noindex, nofollow');
  og('type', 'website');
  og('site_name', 'UNiSO');
  og('title', page.title);
  og('description', page.description);
  meta('twitter:card', origin ? 'summary_large_image' : 'summary');
  meta('twitter:title', page.title);
  meta('twitter:description', page.description);
  if (origin) {
    const url = new URL(page.path, origin).href;
    const image = new URL(preview, origin).href;
    append('link', { rel: 'canonical', href: url });
    og('url', url);
    og('image', image);
    og('image:type', 'image/png');
    og('image:width', '1200');
    og('image:height', '630');
    og('image:alt', imageAlt);
    meta('twitter:image', image);
    meta('twitter:image:alt', imageAlt);
  }
  for (const icon of icons) append('link', icon);
  append('link', { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' });
  return serialize(document);
}

await sharp(join(assets, 'images/front.png')).resize(1200, 630).png().toFile(join(output, preview));
const favicon = join(assets, 'favicon.svg');
await copyFile(favicon, join(output, 'favicon.svg'));
for (const icon of icons) {
  const size = Number.parseInt(icon.sizes, 10);
  await sharp(favicon, { density: 512 }).resize(size, size).png().toFile(join(output, icon.href));
}
// Build a valid 32x32 favicon.ico (PNG-in-ICO) so browsers never hit a 404 on /favicon.ico.
const icoPng = await sharp(favicon, { density: 512 }).resize(32, 32).png().toBuffer();
const icoHeader = Buffer.alloc(22);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // type: ICO
icoHeader.writeUInt16LE(1, 4); // count: 1 image
icoHeader.writeUInt8(32, 6);   // width
icoHeader.writeUInt8(32, 7);   // height
icoHeader.writeUInt8(0, 8);    // color palette
icoHeader.writeUInt8(0, 9);    // reserved
icoHeader.writeUInt16LE(1, 10); // color planes
icoHeader.writeUInt16LE(32, 12); // bits per pixel
icoHeader.writeUInt32LE(icoPng.length, 14); // image size
icoHeader.writeUInt32LE(22, 18); // offset
await writeFile(join(output, 'favicon.ico'), Buffer.concat([icoHeader, icoPng]));
for (const page of pages) {
  await writeFile(join(output, page.file), render(page));
}

const sitemap = join(output, 'sitemap.xml');
let robots = 'User-agent: *\nAllow: /\n';
if (origin) {
  const entries = pages.filter(page => !page.noindex)
    .map(page => `  <url><loc>${new URL(page.path, origin).href}</loc></url>`);
  await writeFile(sitemap, [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n'));
  robots += `Sitemap: ${new URL('/sitemap.xml', origin).href}\n`;
} else {
  await rm(sitemap, { force: true });
}
await writeFile(join(output, 'robots.txt'), robots);