"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers";
import { useApiResource } from "@/components/items/use-api-resource";
import type { MatchWeights } from "@/lib/agents/types";
import { ApiClientError, apiFetch, getErrorMessage } from "@/lib/api-client";
import type {
  MatchAction,
  MatchActionResponse,
  MatchDto,
  MatchesResponse,
  RecalculateResponse,
} from "@/types/api";
import { ACTION_SUCCESS_TITLE, type MatchScope } from "./match-constants";

const UNAUTHORIZED = 401;
const LOGIN_PATH = "/auth/login";

export interface MatchCenterState {
  matches: MatchDto[] | null;
  loading: boolean;
  error: string | null;
  /** True when the API rejected the request because the session is missing/expired. */
  unauthorized: boolean;
  reload: () => void;
  /** ID of the match whose action request is in flight (buttons are disabled). */
  pendingMatchId: string | null;
  runAction: (match: MatchDto, action: MatchAction) => Promise<void>;
  /** Re-scores every match with custom weights; resolves to the number updated. */
  applyWeights: (weights: MatchWeights) => Promise<number>;
}

/**
 * Data and mutations for the AI Match Center. Fetching is skipped while
 * signed out (`enabled = false`) because the matches API requires a session.
 */
export function useMatchCenter(scope: MatchScope, enabled: boolean): MatchCenterState {
  const router = useRouter();
  const { toast } = useApp();
  const [pendingMatchId, setPendingMatchId] = useState<string | null>(null);
  const { data, loading, error, errorStatus, reload, mutate } = useApiResource<MatchesResponse>(
    enabled ? `/api/matches?scope=${scope}` : null,
    { keepPreviousData: true }
  );

  const runAction = useCallback(
    async (match: MatchDto, action: MatchAction): Promise<void> => {
      setPendingMatchId(match.id);
      try {
        const result = await apiFetch<MatchActionResponse>(`/api/matches/${match.id}`, {
          method: "PATCH",
          json: { action },
        });
        if (result.redirectTo) {
          router.push(result.redirectTo);
          return;
        }
        toast({ type: "success", title: ACTION_SUCCESS_TITLE[action] ?? "Match updated" });
        reload();
      } catch (err) {
        if (err instanceof ApiClientError && err.status === UNAUTHORIZED) {
          toast({ type: "info", title: "Sign in to act on matches" });
          router.push(LOGIN_PATH);
          return;
        }
        toast({
          type: "error",
          title: "Could not update match",
          description: getErrorMessage(err),
        });
      } finally {
        setPendingMatchId(null);
      }
    },
    [reload, router, toast]
  );

  const applyWeights = useCallback(
    async (weights: MatchWeights): Promise<number> => {
      const result = await apiFetch<RecalculateResponse>("/api/matches", {
        method: "POST",
        json: { weights },
      });
      const byId = new Map(result.recalculated.map((scores) => [scores.id, scores]));
      mutate((current) => ({
        ...current,
        matches: current.matches
          .map((match) => {
            const scores = byId.get(match.id);
            return scores ? { ...match, ...scores, weights } : match;
          })
          .sort((a, b) => b.overallScore - a.overallScore),
      }));
      return (data?.matches ?? []).filter((match) => byId.has(match.id)).length;
    },
    [data, mutate]
  );

  return {
    matches: data?.matches ?? null,
    loading,
    error,
    unauthorized: errorStatus === UNAUTHORIZED,
    reload,
    pendingMatchId,
    runAction,
    applyWeights,
  };
}
