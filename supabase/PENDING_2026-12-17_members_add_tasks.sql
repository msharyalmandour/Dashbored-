-- أي عضو بالفريق يضيف مهمة، مو القائد بس.
-- الحذف والتعديل على مهام الغير يبقى للقائد (السياسات الحالية ما تتغير).
-- المالك يشغّله. ما يحذف بيانات.

drop policy if exists "only the leader can create tasks" on public.tasks;
drop policy if exists "team members can create tasks" on public.tasks;

create policy "team members can create tasks"
  on public.tasks for insert
  to authenticated
  with check (
    public.team_can_write(public.my_team_id())
    and team_id = public.my_team_id()
  );
