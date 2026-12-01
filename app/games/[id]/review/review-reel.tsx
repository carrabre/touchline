"use client";

import { Play } from "lucide-react";
import { useRef } from "react";
import type { GoalReviewCandidate } from "@/lib/reviewed-goals";

export function ReviewReel({ src, poster, candidates, bonusTime }: {
  src: string;
  poster: string;
  candidates: GoalReviewCandidate[];
  bonusTime: number;
}) {
  const video = useRef<HTMLVideoElement>(null);

  function playAt(time: number) {
    const player = video.current;
    if (!player) return;
    player.currentTime = time + 0.08;
    void player.play().catch(() => {});
    player.focus({ preventScroll: true });
    player.scrollIntoView({ block: "center" });
  }

  return (
    <>
      <section className="goal-section goal-reel" id="review-reel" aria-labelledby="review-reel-heading">
        <div className="goal-reel-label">
          <h2 id="review-reel-heading">Review reel</h2>
          <button className="secondary goal-small" type="button" onClick={() => playAt(bonusTime)}>
            <Play size={16} aria-hidden />Bicycle kick bonus
          </button>
        </div>
        <video ref={video} src={src} poster={poster} controls playsInline preload="metadata" tabIndex={0} aria-label="Goal review reel" />
      </section>
      <section className="goal-section" id="ranked-plays" aria-labelledby="ranked-plays-heading">
        <div className="sectionline"><h2 id="ranked-plays-heading">Ranked plays</h2></div>
        <ol className="goal-review-ranked">
          {candidates.map((candidate) => {
            const { reelTime } = candidate;
            return (
              <li className="goal-review-ranked-row" key={candidate.id} id={candidate.id}>
                <span className="goal-review-likelihood" data-included={reelTime !== undefined}>{candidate.likelihood}%</span>
                <div className="goal-description">
                  <strong>{candidate.title}</strong>
                  <small>{candidate.id} · {candidate.sourceTime}{candidate.goalNumber ? ` · Game goal #${candidate.goalNumber}` : ""}</small>
                  <p>{candidate.detail}</p>
                </div>
                {reelTime !== undefined && <button className="secondary goal-small" type="button"
                  aria-label={`Watch ${candidate.id}, ${candidate.title}`} onClick={() => playAt(reelTime)}>
                  <Play size={16} aria-hidden />Watch
                </button>}
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
