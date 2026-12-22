-- تراجع U2 · النسخ والاسترجاع. ⚠️ يمسح سجل النسخ المحفوظة (جدول content_versions). النصوص الحالية ما تتأثر.
drop trigger if exists content_version_proposal on public.proposal_sections;
drop trigger if exists content_version_aim on public.study_aim;
drop trigger if exists content_version_gap on public.research_gap;
drop trigger if exists content_version_methodology on public.methodology;
drop function if exists public.restore_content_version(uuid, text);
drop function if exists public.capture_content_version();
drop function if exists public.content_version_is_blank(jsonb);
drop function if exists public.content_version_snapshot(text, jsonb);
drop table if exists public.content_versions;
