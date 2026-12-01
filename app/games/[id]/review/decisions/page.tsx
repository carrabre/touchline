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
export const metadata: Metadata = { title: "Review every play · Touchline" };

export default async function DecisionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = await loadReviewedRecord(id);
  const queue = match?.review?.decisions;
  if (!match || !queue) notFound();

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
      <DecisionQueue gameId={id} date={match.date} recordingDuration={queue.recordingDuration} plays={queue.plays} />
    </StatsShell>
  );
}
