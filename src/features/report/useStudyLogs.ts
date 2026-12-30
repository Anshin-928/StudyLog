// src/features/report/useStudyLogs.ts

import { useState, useEffect, useCallback } from 'react';
import { supabase, getSessionUser } from '../../lib/supabase';
import { fetchAllRows } from '../../lib/fetchAllRows';
import type { LogEntry } from './reportUtils';

interface UseStudyLogsReturn {
  allLogs: LogEntry[];
  isLoading: boolean;
  refetch: () => Promise<void>;
}

export function useStudyLogs(): UseStudyLogsReturn {
  const [allLogs, setAllLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const user = await getSessionUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await fetchAllRows((afterId, limit) =>
        supabase
          .from('study_logs')
          .select(
            `id, material_id, study_datetime, duration_minutes, materials ( title, image_url, categories ( name, color_code ) )`,
            { count: 'exact' },
          )
          .eq('user_id', user.id)
          .gt('id', afterId)
          .order('id')
          .limit(limit),
      );
      if (error) throw error;

      // 取得は id 順なので、記録の日時順に並べ直す（学習時間が同じ教材の並びと色は、先に出てきた順で決まる）
      const sorted = (data ?? []).sort((a, b) => a.study_datetime.localeCompare(b.study_datetime));
      setAllLogs(
        sorted.map((row: any) => ({
          id: row.id,
          materialId: row.material_id ?? null,
          materialName: row.materials?.title ?? null,
          materialImage: row.materials?.image_url ?? null,
          colorCode: row.materials?.categories?.color_code ?? null,
          studyDatetime: row.study_datetime,
          durationMinutes: row.duration_minutes ?? null,
        })),
      );
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { allLogs, isLoading, refetch };
}
