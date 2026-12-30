-- 目標のカテゴリに「高校受験」（high_school）を許可する
-- 画面（src/constants/goalGroups.ts）では選べるのに、CHECK 制約が許可しておらず保存に失敗していた
-- 許可する値を増やすだけなので、既存のデータとフロントエンドには影響しない（デプロイとの順番は問わない）
ALTER TABLE public.profiles
  DROP CONSTRAINT profiles_goal_category_check,
  ADD CONSTRAINT profiles_goal_category_check
    CHECK (goal_category IN ('high_school', 'university', 'qualification', 'language', 'other'));

ALTER TABLE public.user_goals
  DROP CONSTRAINT user_goals_goal_category_check,
  ADD CONSTRAINT user_goals_goal_category_check
    CHECK (goal_category IN ('high_school', 'university', 'qualification', 'language', 'other'));
