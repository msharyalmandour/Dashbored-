-- تراجع «الروبريك والنتيجة»: يحذف جدولي التصحيح بس (ما يلمس المتطلبات ولا نص الفريق)
begin;
drop table if exists public.rubric_grades;
drop table if exists public.rubric_grade_runs;
commit;
