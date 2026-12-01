import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { StatsShell } from "@/app/components/stats-shell";
import { gameHref } from "@/lib/game-paths";
import { loadReviewedRecord } from "@/lib/reviewed-goals";
import { DecisionQueue } from "./decision-queue";
import "@/app/goals/tracker.css";
import "./decisions.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review every play" };

export default async function DecisionsPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ end?: string | string[]; show?: string | string[] }>;
}) {
  const [{ id }, { end, show }] = await Promise.all([params, searchParams]);
  const match = await loadReviewedRecord(id);
  const queue = match?.review?.decisions;
  if (!match || !queue) notFound();

  const initialFilter = show === "possible" ? "possible"
    : show === "missed" && queue.plays.some((play) => play.addedInFollowupReview) ? "missed"
    : end === "new-far" && queue.plays.some((play) => play.addedInFarGoalReview) ? "new-far"
    : end === "far" && queue.plays.some((play) => play.endOfCourt === "far") ? "far"
    : queue.plays.some((play) => play.excludedFromShots) ? "shots" : "all";
  return (
    <StatsShell>
      <div className="pagehead goal-heading">
        <div>
          <h1>Review every play</h1>
          <p>{match.title} <span aria-hidden="true">·</span> {match.date}</p>
        </div>
        <div className="match-actions">
          <a className="secondary" href={gameHref(id)}><ArrowLeft size={17} aria-hidden />Game stats</a>
        </div>
      </div>
      <DecisionQueue gameId={id} date={match.date} recordingDuration={queue.recordingDuration}
        plays={queue.plays} initialFilter={initialFilter} mediaVersion={queue.mediaVersion} />
    </StatsShell>
  );
}
