import type { Metadata } from "next";
import { ArrowLeft, Download, ListChecks } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { StatsShell } from "@/app/components/stats-shell";
import { gameHref } from "@/lib/game-paths";
import { loadReviewedRecord } from "@/lib/reviewed-goals";
import { signed } from "@/lib/aws";
import { ReviewReel } from "./review-reel";
import "@/app/goals/tracker.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Goal review" };

export default async function GoalReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = await loadReviewedRecord(id);
  if (!match?.review) notFound();
  const { review } = match;
  if (review.decisions?.plays.some((play) => play.ruledOut)) {
    redirect(`${gameHref(id)}/review/decisions?show=missed`);
  }
  const prefix = `/api/playback/${encodeURIComponent(id)}`;
  const download = await signed(review.reel, "GET", "?response-content-disposition=attachment%3B%20filename%3D%22fun%20soccer%20Goal%20Review.mp4%22");
  const candidates = [...review.candidates].sort((a, b) => b.likelihood - a.likelihood || a.sourceTime.localeCompare(b.sourceTime));
  const included = candidates.filter((candidate) => candidate.reelTime !== undefined).length;

  return (
    <StatsShell>
      <div className="pagehead goal-heading">
        <div>
          <h1>Goal review</h1>
          <p>{match.title} <span aria-hidden="true">·</span> {match.date}</p>
        </div>
        <div className="match-actions">
          <a className="secondary" href={gameHref(id)}><ArrowLeft size={17} />Game stats</a>
          {review.decisions && <a className="primary" href={`${gameHref(id)}/review/decisions`}><ListChecks size={17} />Review every play</a>}
          <a className="secondary" href={download} download><Download size={17} />Download reel</a>
        </div>
      </div>
      <p className="goal-log-help">{included} of {candidates.length} plays made the reel at 60% confidence or higher. Percentages reflect a judgment from the recording. The animated bicycle kick is fictional.</p>
      <ReviewReel src={`${prefix}/review-reel`} poster={`${prefix}/review-poster`} candidates={candidates} bonusTime={review.bonusTime} />
    </StatsShell>
  );
}
