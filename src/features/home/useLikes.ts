// src/features/home/useLikes.ts
// いいねの取得・トグル（楽観的更新）ロジック

import { useRef, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

export interface LikesInfo {
  /** study_log_id → いいね件数 */
  countMap: Record<string, number>;
  /** 自分がいいね済みの study_log_id 集合 */
  mySet: Set<string>;
}

/** いいねの行を、記録ごとの件数と自分のいいね状態に集計する */
export function summarizeLikes(
  likes: { study_log_id: string; user_id: string }[],
  userId: string,
): LikesInfo {
  const countMap: Record<string, number> = {};
  const mySet = new Set<string>();
  likes.forEach((l) => {
    countMap[l.study_log_id] = (countMap[l.study_log_id] ?? 0) + 1;
    if (l.user_id === userId) mySet.add(l.study_log_id);
  });
  return { countMap, mySet };
}

/** 表示中ログのいいね件数と自分のいいね状態をまとめて取得する */
export async function fetchLikes(logIds: string[], userId: string): Promise<LikesInfo> {
  if (logIds.length === 0) return summarizeLikes([], userId);
  const { data: likes } = await supabase
    .from('likes')
    .select('study_log_id, user_id')
    .in('study_log_id', logIds);
  return summarizeLikes(likes ?? [], userId);
}

/**
 * いいねのトグル処理を返すフック。
 * applyUpdate で呼び出し側のリスト状態を楽観的に更新し、DB操作が失敗したらロールバックする。
 * 送信と並行して取得した一覧には楽観的更新が入っていないので、trackLikes で補ってから表示する
 * （補わないと、いいねが消えて見えたり、失敗時のロールバックで件数がずれたりする）。
 */
export function useLikeToggle(
  myId: string | null,
  applyUpdate: (logId: string, delta: number, likedByMe: boolean) => void,
) {
  // 送信中の study_log_id → 送信後のいいね状態
  const processing = useRef<Map<string, boolean>>(new Map());
  // 送信に成功したいいねを、終わった順に並べたもの
  const completed = useRef<{ logId: string; liked: boolean }[]>([]);

  const toggleLike = useCallback(
    async (logId: string, likedByMe: boolean) => {
      if (!myId || processing.current.has(logId)) return;
      processing.current.set(logId, !likedByMe);
      applyUpdate(logId, likedByMe ? -1 : 1, !likedByMe);
      try {
        if (likedByMe) {
          const { error } = await supabase
            .from('likes')
            .delete()
            .eq('user_id', myId)
            .eq('study_log_id', logId);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('likes')
            .insert({ user_id: myId, study_log_id: logId });
          // 23505 = 重複（すでにいいね済み）は成功扱い
          if (error && error.code !== '23505') throw error;
        }
        completed.current.push({ logId, liked: !likedByMe });
      } catch (e) {
        console.error(e);
        applyUpdate(logId, likedByMe ? 1 : -1, likedByMe);
      } finally {
        processing.current.delete(logId);
      }
    },
    [myId, applyUpdate],
  );

  /**
   * いいねの取得を始める前に呼ぶ。返り値の関数に取得結果を渡すと、取得中に送信が終わったものと
   * まだ送信中のもののうち、取得結果に入っていない自分のいいねを補う
   */
  const trackLikes = useCallback(() => {
    const completedBefore = completed.current.length;
    return (info: LikesInfo): LikesInfo => {
      const countMap = { ...info.countMap };
      const mySet = new Set(info.mySet);
      const apply = (logId: string, liked: boolean) => {
        if (mySet.has(logId) === liked) return;
        countMap[logId] = (countMap[logId] ?? 0) + (liked ? 1 : -1);
        if (liked) mySet.add(logId);
        else mySet.delete(logId);
      };
      completed.current.slice(completedBefore).forEach((l) => apply(l.logId, l.liked));
      processing.current.forEach((liked, logId) => apply(logId, liked));
      return { countMap, mySet };
    };
  }, []);

  return { toggleLike, trackLikes };
}
