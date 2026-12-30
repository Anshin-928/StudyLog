// src/features/streak/fetchStudyDatetimes.ts

import { supabase } from '../../lib/supabase';
import { fetchAllRows } from '../../lib/fetchAllRows';

/** 連続学習日数の計算に使う、ユーザーの全記録の日時を取得する（並びは日時順ではない） */
export function fetchStudyDatetimes(userId: string) {
  return fetchAllRows((afterId, limit) =>
    supabase
      .from('study_logs')
      .select('id, study_datetime', { count: 'exact' })
      .eq('user_id', userId)
      .gt('id', afterId)
      .order('id')
      .limit(limit),
  );
}
