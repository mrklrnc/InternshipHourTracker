import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, transformWithEsbuild } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SITE_URL = 'https://internship-hour-tracker.vercel.app'

function normalizeSiteUrl(rawUrl) {
  const cleaned = (rawUrl || DEFAULT_SITE_URL).trim().replace(/\/+$/, '')
  return cleaned || DEFAULT_SITE_URL
}

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function buildVerificationTags(env) {
  const tags = []
  const googleCode = (env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()
  const bingCode = (env.VITE_BING_SITE_VERIFICATION || '').trim()

  if (googleCode) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtmlAttr(googleCode)}" />`)
  }
  if (bingCode) {
    tags.push(`<meta name="msvalidate.01" content="${escapeHtmlAttr(bingCode)}" />`)
  }
  return tags.join('\n    ')
}

async function renderLandingPageStaticHtml() {
  const landingPath = path.resolve(__dirname, 'src/LandingPage.jsx')
  const jsxSource = fs.readFileSync(landingPath, 'utf-8')
  const transformed = await transformWithEsbuild(jsxSource, landingPath, {
    loader: 'jsx',
    jsx: 'automatic',
    format: 'esm'
  })

  const tempMjsPath = path.resolve(__dirname, 'node_modules/.vite-prerender-landing.mjs')
  fs.writeFileSync(tempMjsPath, transformed.code, 'utf-8')
  try {
    const React = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const modUrl = new URL(`file:///${tempMjsPath.replace(/\\/g, '/')}?t=${Date.now()}`).href
    const { default: LandingPage } = await import(modUrl)
    return renderToStaticMarkup(React.createElement(LandingPage))
  } finally {
    fs.rmSync(tempMjsPath, { force: true })
  }
}

function seoAndPrerenderPlugin(env) {
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL)
  const vercelEnv = (env.VITE_VERCEL_ENV || process.env.VERCEL_ENV || '').trim().toLowerCase()
  const isPreviewDeployment = Boolean(vercelEnv && vercelEnv !== 'production')
  const verificationTags = buildVerificationTags(env)

  return {
    name: 'internship-seo-prerender',
    transformIndexHtml(html) {
      let updated = html.replaceAll(DEFAULT_SITE_URL, siteUrl)
      updated = updated.replace('<!-- SEARCH_VERIFICATION_TAGS -->', verificationTags)

      if (isPreviewDeployment) {
        updated = updated.replace(
          /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
          '<meta name="robots" content="noindex, nofollow" />'
        )
      }
      return updated
    },
    async closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      const indexPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexPath)) return

      // 1. Prerender the public LandingPage into dist/index.html for Google, Bing & Brave crawlers
      const rawIndexHtml = fs.readFileSync(indexPath, 'utf-8')
      const prerenderedMarkup = await renderLandingPageStaticHtml()
      const landingHtml = rawIndexHtml.replace('<!-- PRERENDER_ROOT -->', prerenderedMarkup)
      fs.writeFileSync(indexPath, landingHtml, 'utf-8')

      // 2. Generate route-specific noindex HTML entry points for /login, /register, and protected /dashboard shell
      function createNoIndexRouteHtml({ title, description, canonicalPath }) {
        return rawIndexHtml
          .replace('<!-- PRERENDER_ROOT -->', '')
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
            `<meta name="description" content="${escapeHtmlAttr(description)}" />`
          )
          .replace(
            /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
            '<meta name="robots" content="noindex, nofollow" />'
          )
          .replace(
            /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
            `<link rel="canonical" href="${escapeHtmlAttr(`${siteUrl}${canonicalPath}`)}" />`
          )
          .replace(/<script[^>]*id="structured-data-jsonld"[^>]*>[\s\S]*?<\/script>/i, '')
      }

      const loginDir = path.join(distDir, 'login')
      fs.mkdirSync(loginDir, { recursive: true })
      fs.writeFileSync(
        path.join(loginDir, 'index.html'),
        createNoIndexRouteHtml({
          title: 'Sign In | Internship Hours Tracker',
          description: 'Sign in to your Internship Hours Tracker account to access your private dashboard and attendance records.',
          canonicalPath: '/login'
        }),
        'utf-8'
      )

      const registerDir = path.join(distDir, 'register')
      fs.mkdirSync(registerDir, { recursive: true })
      fs.writeFileSync(
        path.join(registerDir, 'index.html'),
        createNoIndexRouteHtml({
          title: 'Create an Account | Internship Hours Tracker',
          description: 'Create an Internship Hours Tracker account to start recording and organizing your internship and OJT hours.',
          canonicalPath: '/register'
        }),
        'utf-8'
      )

      fs.writeFileSync(
        path.join(distDir, 'app.html'),
        createNoIndexRouteHtml({
          title: 'Dashboard | Internship Hours Tracker',
          description: 'Protected Internship Hours Tracker dashboard.',
          canonicalPath: '/dashboard'
        }),
        'utf-8'
      )

      // 3. Ensure sitemap.xml and robots.txt in dist use the configured production SITE_URL
      const todayIso = new Date().toISOString().slice(0, 10)
      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeHtmlAttr(siteUrl)}/</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`
      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8')

      const robotsTxt = isPreviewDeployment
        ? `User-agent: *\nDisallow: /\n`
        : `User-agent: *
Allow: /
Disallow: /dashboard
Disallow: /profile
Disallow: /settings
Disallow: /api/

Sitemap: ${siteUrl}/sitemap.xml
`
      fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8')
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  return {
    plugins: [react(), seoAndPrerenderPlugin(env)],
    server: {
      port: 5173
    }
  }
})
