-- WESYNC P1-A (2026-12-19): أعمدة التوثيق الكامل بمكتبة الأدلة.
-- المالك يشغّلها بنفسه في Supabase SQL Editor. قبل تشغيلها الإضافة تعمل
-- عادي (الكود يعيد المحاولة بدون هالأعمدة) بس المجلة/المجلد/العدد/الصفحات
-- ما تنحفظ، فيطلع APA/Vancouver بدونها. بعدها تنحفظ من البحث المباشر
-- والاستيراد والإدخال اليدوي وتظهر بالتصدير.
alter table public.evidence_papers add column if not exists journal text not null default '';
alter table public.evidence_papers add column if not exists volume text not null default '';
alter table public.evidence_papers add column if not exists issue text not null default '';
alter table public.evidence_papers add column if not exists pages text not null default '';
