# project-agent للصق بمحرر لوحة Supabase

محرر اللوحة يقطع اللصق عند حوالي ١٠٠ ألف حرف، فالدالة مقسومة ملفين بنفس منطق `supabase/functions/project-agent` بالضبط:
- `parts.ts`: guard + cors + memory + scholarly
- `index.ts`: نفس `supabase/functions/project-agent/index.ts`، والاستيرادات المحلية كلها من `./parts.ts`

لو تغيّر كود الدالة، يتولّد الملفان من جديد.
