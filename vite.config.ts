import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { VitePWA } from 'vite-plugin-pwa'

// رقم النسخة: الموقع يقارنه بـ /version.json (يجي من النت دايمًا) — لو المتصفح شغّال على نسخة قديمة مخزّنة يحدّث نفسه
const BUILD_ID = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12) || String(Date.now())

const BOOT = `(function(){try{var d=JSON.parse(document.getElementById("fast-boot").textContent),h=(location.hash.slice(1)||"/").split("?")[0],u=!!localStorage.getItem("nursync.currentUserId"),b=d.w.length,w=d.w;for(var i=0;!u&&i<localStorage.length;i++)u=/^sb-.+-auth-token/.test(localStorage.key(i));if(u)w=w.concat(d.l,d.r[h]||[]);w.forEach(function(n,k){var e=document.createElement("link"),c=d.f[n].slice(-4)===".css";e.rel=c?"preload":"modulepreload";if(c)e.as="style";e.crossOrigin="";e.fetchPriority=k<b?"high":"low";e.href="/"+d.f[n];document.head.appendChild(e)})}catch(e){}})()`

/** فتح أسرع: ملفات التطبيق كانت تنزل وحدة ورا الثانية (main ← القاموس ← Root ← Layout ← الصفحة).
    هنا نحط بالصفحة سكربت صغير يطلبها كلها مع بعض من أول لحظة، حسب المسار ومين داخل،
    ونخلي ملف الستايل ما يوقف أول رسمة (main.tsx ينتظره قبل ما يركّب التطبيق). */
function fastBoot(): Plugin {
  return {
    name: 'wesync-fast-boot',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html
        const files: string[] = []
        const idx = (f: string) => (files.includes(f) ? files.indexOf(f) : files.push(f) - 1)
        const main = new Set<string>()
        /** الملف وكل اللي يستورده (JS وCSS)، بدون اللي ينزل أصلًا مع main */
        const collect = (match: (id: string) => boolean): number[] => {
          const seen = new Set<string>()
          const css = new Set<string>()
          const walk = (name: string) => {
            const c = bundle[name]
            if (!c || c.type !== 'chunk' || seen.has(name) || main.has(name)) return
            seen.add(name)
            c.viteMetadata?.importedCss.forEach((f) => css.add(f))
            c.imports.forEach(walk)
          }
          for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.moduleIds.some(match) && (c.facadeModuleId ? match(c.facadeModuleId) : true)) walk(c.fileName)
          return [...seen, ...css].map(idx)
        }
        for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.isEntry) [c.fileName, ...c.imports].forEach((f) => main.add(f))
        const src = (path: string) => (id: string) => id.split('?')[0].endsWith(path)
        const app = readFileSync(new URL('./src/App.tsx', import.meta.url), 'utf8')
        const pages = new Map([...app.matchAll(/const (\w+) = lazyPage\(\(\) => import\("\.(\/[^"]+)"\)\)/g)].map((m) => [m[1], m[2]]))
        const base = [...new Set([...collect(src('/src/Root.tsx')), ...collect(src('/src/i18n/research-en.json'))])]
        const layout = collect(src('/src/components/Layout.tsx')).filter((n) => !base.includes(n))
        const routes: Record<string, number[]> = {}
        for (const [, path, name] of app.matchAll(/<Route path="(\/[^":]*)" element={<(\w+) \/>}/g)) {
          const file = pages.get(name)
          if (file) routes[path] = collect(src(`/src${file}.tsx`)).filter((n) => !base.includes(n) && !layout.includes(n))
        }
        // القائمة تتغير كل بناء، فنحطها كبيانات (ما تنفّذ)، والسكربت نفسه ثابت وبصمته مسموحة في CSP
        const data = JSON.stringify({ f: files, r: routes, l: layout, w: base }).replace(/</g, '\\u003c')
        const hash = createHash('sha256').update(BOOT).digest('base64')
        if (!readFileSync(new URL('./vercel.json', import.meta.url), 'utf8').includes(`'sha256-${hash}'`)) throw new Error(`fastBoot: حطوا 'sha256-${hash}' في script-src داخل vercel.json`)
        return html
          .replace(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/, `<link rel="stylesheet" crossorigin href="$1" media="print" fetchpriority="high" data-app-css>`)
          .replace('</head>', `  <script type="application/json" id="fast-boot">${data}</script>\n    <script>${BOOT}</script>\n  </head>`)
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'artifact' ? './' : '/',
  define: { __BUILD_ID__: JSON.stringify(mode === 'artifact' ? '' : BUILD_ID) },
  // الإنتاج ما ينشر خرائط المصدر (تفضح TypeScript الأصلي).
  // فيت ٨ يضغط بـ Oxc: نشيل console.log/debug/info وdebugger، ونخلي console.error وconsole.warn.
  build: {
    sourcemap: false,
    ...(mode === 'production'
      ? {
          rolldownOptions: {
            output: {
              // حزمة docx كانت تطلع باسم dist-* العام؛ نسمّيها باسمها عشان
              // استبعادها من precache (تحت) يكون دقيقًا وما يطال غيرها.
              codeSplitting: {
                groups: [
                  { name: 'docx', test: /node_modules[\\/]docx[\\/]/ },
                  // vendor ثابت بين النشرات: كودنا يتغيّر كل نشر، وReact/Supabase
                  // لا — فصلهم يخلي المتصفح يحتفظ بهم بالكاش بدل إعادة تنزيلهم.
                  { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
                  { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/ },
                ],
              },
              minify: {
                mangle: true,
                compress: {
                  dropDebugger: true,
                  treeshake: {
                    manualPureFunctions: ['console.log', 'console.debug', 'console.info'],
                  },
                },
              },
            },
          },
        }
      : {}),
  },
  plugins: [
    react(),
    {
      name: 'wesync-version',
      apply: 'build',
      generateBundle() {
        if (mode !== 'artifact') this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) })
      },
    },
    tailwindcss(),
    ...(mode !== 'artifact' ? [fastBoot()] : []),
    ...(mode === 'artifact' ? [viteSingleFile()] : []),
    // خدمة الـ Service Worker ما تشتغل جوا إطار الـ Artifact المعزول، فتفعّل بس بالبناء العادي
    ...(mode !== 'artifact'
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            // كان سكربت بالـ head يوقف أول رسمة لين يوصل
            injectRegister: 'script-defer',
            workbox: {
              importScripts: ['push-sw.js'],
              // الصفحة نفسها من النت أول (وإذا ما فيه نت من المخزّن): أي تحديث جديد يطلع من أول ريفرش،
              // بدل ما يعلق الناس على نسخة قديمة لين تتحدث خدمة العامل
              navigateFallback: null,
              runtimeCaching: [
                {
                  urlPattern: ({ request }) => request.mode === 'navigate',
                  handler: 'NetworkFirst',
                  options: { cacheName: 'wesync-pages', networkTimeoutSeconds: 4 },
                },
                {
                  // الحزم الثقيلة عند الطلب (تصدير/اجتماع/3D): تنزّل أول مرة تُستخدم
                  // ثم تنحفظ بالجهاز — أسماؤها فيها بصمة المحتوى فـ CacheFirst آمن.
                  urlPattern: /\/assets\/(exceljs\.min|pptxgen\.es|livekit-client\.esm|VesselCanvas|pdf|docx|jszip\.min)-[^/]+\.js$/,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'wesync-heavy',
                    expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 30 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ],
              // مكتبات كبيرة ما يحتاجها إلا اللي يصدّر/يدخل اجتماع/يفتح مشهد 3D:
              // ما نخزّنها مسبقًا عند التثبيت (كانت ~2.5MB من أصل ~6.7MB precache)،
              // وتنحفظ وقت أول استخدام فعلي من runtimeCaching فوق.
              // index.html ما يتخزّن مسبقًا: لو تخزّن، الصفحة تطلع من المخزّن قبل النت (نسخة قديمة لين تتحدث الخدمة).
              // كذا كل فتح يجيب الصفحة من النت (NetworkFirst تحت)، والمخزّن بس لما ما فيه نت.
              globIgnores: [
                '**/livekit-client*.js',
                '**/exceljs.min-*.js',
                '**/pptxgen.es-*.js',
                '**/VesselCanvas-*.js',
                '**/pdf-*.js',
                '**/docx-*.js',
                '**/jszip.min-*.js',
                'index.html',
              ],
            },
            manifest: {
              name: 'Wesync — منصة إدارة أبحاث التخرج',
              short_name: 'Wesync',
              description: 'رفيقكم بمشروع التخرج — ينظّم فريقكم ومهامكم ويخلّي التنسيق أسهل من قهوة الصبح ☕',
              lang: 'ar',
              dir: 'rtl',
              start_url: '/',
              display: 'standalone',
              theme_color: '#0a0a0a',
              background_color: '#0a0a0a',
              // «ارموا لـ Wesync» من قائمة المشاركة بالجوال (واتساب، الصور، الملفات…)
              share_target: {
                action: '/share-target',
                method: 'POST',
                enctype: 'multipart/form-data',
                params: {
                  title: 'title',
                  text: 'text',
                  url: 'url',
                  files: [{ name: 'files', accept: ['image/*', 'application/pdf', '.pdf', '.docx', '.xlsx', '.csv', 'text/*'] }],
                },
              },
              icons: [
                { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
                {
                  src: '/icons/icon-maskable-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
          }),
        ]
      : []),
  ],
}))
