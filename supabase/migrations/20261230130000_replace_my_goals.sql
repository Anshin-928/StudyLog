-- 自分の目標（user_goals）を、渡した一覧で置き換える
-- 画面から「全削除」と「追加」を別々に送っていたため、追加だけが失敗すると登録済みの目標がすべて消えていた。
-- 関数の中は1つのトランザクションなので、追加に失敗すれば削除も取り消される
--
-- 本番への適用順: フロントエンドのデプロイより「先」に適用する（新しいフロントエンドがこの関数を呼ぶため）。
-- 関数を足すだけなので、旧フロントエンドのままでも動作する
--
-- goals: [{"goal_group": "...", "goal_category": "..."}, ...]（空の配列なら全削除）
-- SECURITY INVOKER（既定）なので、呼び出したユーザーの権限で動き、user_goals の RLS がそのまま効く
CREATE FUNCTION public.replace_my_goals(goals jsonb)
  RETURNS void
  LANGUAGE sql
  SET search_path = ''
  AS $function$
  DELETE FROM public.user_goals WHERE user_id = auth.uid();
  INSERT INTO public.user_goals (user_id, goal_group, goal_category)
  SELECT auth.uid(), g.value ->> 'goal_group', g.value ->> 'goal_category'
  FROM jsonb_array_elements(goals) WITH ORDINALITY AS g(value, position)
  ORDER BY g.position;
$function$;

REVOKE EXECUTE ON FUNCTION public.replace_my_goals(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_my_goals(jsonb) TO authenticated;
