"use client";

import { siteName } from "@/lib/brand";
import { ChevronLeft, ChevronRight, Clipboard, Play } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { GoalDecisionPlay } from "@/lib/reviewed-goals";

const choices = [
  { value: "goal", label: "Goal" },
  { value: "no", label: "No goal" },
  { value: "unsure", label: "Unsure" },
] as const;
type Decision = typeof choices[number]["value"];
type Saved = { decisions: Record<string, Decision>; missed: string[] };
type Filter = "all" | "possible" | "missed" | "shots" | "likely" | "pending" | "listed" | "additional" | "far" | "new-far";
type Playback = { start: number; end: number; url: string };
const blank: Saved = { decisions: {}, missed: [] };

function savedReview(raw: string | null, plays: GoalDecisionPlay[]): Saved {
  if (!raw) return blank;
  const data = JSON.parse(raw);
  const decisions: Saved["decisions"] = {};
  for (const { id, ruledOut } of plays) {
    if (ruledOut) continue;
    const value = data?.decisions?.[id];
    if (choices.some((choice) => choice.value === value)) decisions[id] = value;
  }
  const missed = Array.isArray(data?.missed)
    ? data.missed.filter((time: unknown): time is string => typeof time === "string" && /^\d{2}:[0-5]\d(?:\.\d)?$/.test(time))
    : [];
  return { decisions, missed };
}

function matchesFilter(play: GoalDecisionPlay, filter: Filter, decisions: Saved["decisions"]) {
  if (play.ruledOut) return filter === "all";
  switch (filter) {
    case "possible":
      return play.goalNumber === undefined && !play.excludedFromShots
        && (play.likelihood ?? -1) >= 50;
    case "missed": return play.addedInFollowupReview === true;
    case "shots": return !play.excludedFromShots;
    case "likely": return (play.likelihood ?? -1) >= 60;
    case "pending": return !decisions[play.id] && !play.excludedFromShots;
    case "listed": return play.goalNumber !== undefined;
    case "additional": return play.goalNumber === undefined;
    case "far": return play.endOfCourt === "far" && !play.excludedFromShots;
    case "new-far": return play.addedInFarGoalReview === true && !play.excludedFromShots;
    default: return true;
  }
}

export function DecisionQueue({ gameId, date, recordingDuration, plays, initialFilter, mediaVersion }: {
  gameId: string;
  date: string;
  recordingDuration: number;
  plays: GoalDecisionPlay[];
  initialFilter: Filter;
  mediaVersion?: string;
}) {
  const [saved, setSaved] = useState<Saved>(blank);
  const [index, setIndex] = useState(() => Math.max(0, plays.findIndex((play) => matchesFilter(play, initialFilter, {}))));
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [speed, setSpeed] = useState<"full" | "slow">("full");
  const [missedInput, setMissedInput] = useState("");
  const [missedError, setMissedError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [showCopy, setShowCopy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const windowRef = useRef<Playback | null>(null);
  const storageKey = `touchline-goal-decisions-v1:${gameId}`;
  const media = `/api/playback/${encodeURIComponent(gameId)}`;

  useEffect(() => {
    try {
      const prior = savedReview(localStorage.getItem(storageKey), plays);
      setSaved(prior);
      const pending = plays.findIndex((play) => !prior.decisions[play.id] && matchesFilter(play, initialFilter, prior.decisions));
      if (pending >= 0) setIndex(pending);
    } catch {
      setStorageError(true);
    }
  }, [storageKey, plays, initialFilter]);

  const active = plays[index];
  const current = saved.decisions[active.id];
  const marked = Object.keys(saved.decisions).length;
  const visible = plays.map((play, position) => ({ play, position }))
    .filter(({ play }) => matchesFilter(play, filter, saved.decisions));
  const dismissed = filter === "possible" ? visible.filter(({ play }) => saved.decisions[play.id] === "no") : [];
  const previous = visible.filter(({ position }) => position < index).at(-1)?.position;
  const following = visible.find(({ position }) => position > index)?.position;

  function save(next: Saved) {
    setSaved(next);
    setCopyStatus("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
  }

  function reopenDismissed() {
    const decisions = { ...saved.decisions };
    for (const { play } of dismissed) delete decisions[play.id];
    save({ ...saved, decisions });
  }

  function start(playIndex: number, view: "full" | "slow" = "full") {
    const player = video.current;
    const play = plays[playIndex];
    if (!player || !play) return;
    const version = mediaVersion ? `-${mediaVersion}` : "";
    const url = `${media}/decision-part-${play.part}${version}`;
    const start = view === "full" ? play.start : play.slow;
    const end = view === "full" ? play.slow : play.end;
    windowRef.current = { start, end, url };
    setIndex(playIndex);
    setSpeed(view);
    if (player.getAttribute("src") !== url) {
      player.pause();
      player.src = url;
    }
    if (player.readyState >= HTMLMediaElement.HAVE_METADATA) player.currentTime = start + 0.045;
    void player.play().catch(() => {});
  }

  function mark(value: Decision) {
    if (active.ruledOut) return;
    const decisions = { ...saved.decisions };
    if (current === value) {
      delete decisions[active.id];
      save({ ...saved, decisions });
      return;
    }
    decisions[active.id] = value;
    save({ ...saved, decisions });
    const next = plays.findIndex((play, position) => position > index
      && !decisions[play.id] && matchesFilter(play, filter, decisions));
    if (next >= 0) start(next);
    else video.current?.pause();
  }

  function changeFilter(next: Filter) {
    setFilter(next);
    if (matchesFilter(active, next, saved.decisions)) return;
    const first = plays.findIndex((play) => matchesFilter(play, next, saved.decisions));
    if (first >= 0) start(first);
  }

  function addMissed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const match = /^(\d{1,2}):([0-5]\d)(\.\d)?$/.exec(missedInput.trim());
    if (!match || Number(match[1]) * 60 + Number(match[2] + (match[3] ?? "")) > recordingDuration) {
      setMissedError("Enter a time within the recording in MM:SS format.");
      return;
    }
    const time = `${match[1].padStart(2, "0")}:${match[2]}${match[3] ?? ""}`;
    if (!saved.missed.includes(time)) save({ ...saved, missed: [...saved.missed, time].sort() });
    setMissedInput("");
    setMissedError("");
  }

  const summary = [
    `${siteName} goal decisions · ${date}`,
    ...choices.map((choice) => {
      const ids = plays.filter(({ id }) => saved.decisions[id] === choice.value).map(({ id }) => id);
      return `${choice.label}: ${ids.join(", ") || "—"}`;
    }),
    `Missed play times: ${saved.missed.join(", ") || "—"}`,
  ].join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopyStatus("Copied. Paste your decisions into the chat.");
    } catch {
      setShowCopy(true);
      setCopyStatus("Select and copy your decisions below.");
    }
  }

  return (
    <>
      <div className="decision-toolbar">
        <p role="status"><strong>{marked}</strong> of {plays.length} plays marked</p>
        <div className="decision-buttons">
          {dismissed.length > 0 && <button type="button" className="secondary goal-small" onClick={reopenDismissed}>
            Reopen {dismissed.length} {dismissed.length === 1 ? "play" : "plays"} marked No goal
          </button>}
          <button type="button" className="secondary goal-small" disabled={!marked && !saved.missed.length} onClick={copy}>
            <Clipboard size={16} aria-hidden />Copy decisions
          </button>
        </div>
      </div>
      {copyStatus && <p className="goal-log-help" role="status">{copyStatus}</p>}
      {showCopy && <textarea className="decision-summary" aria-label="Your decisions" value={summary} readOnly onFocus={(event) => event.currentTarget.select()} />}
      {storageError && <p className="goal-log-help" role="status">Browser storage is unavailable. Copy your decisions before closing this page.</p>}
      <div className="decision-layout">
        <section className="decision-player" aria-labelledby="active-play">
          <div className="decision-active">
            <h2 id="active-play">{active.id} <span>·</span> {active.sourceTime}</h2>
            <div className="decision-labels">
              {active.ruledOut && <span className="decision-listed">Ruled out</span>}
              {!active.ruledOut && active.likelihood !== undefined && <span className="decision-probability">{active.likelihood}% estimated chance of a goal</span>}
              {active.goalNumber && <span className="decision-listed">Listed goal #{active.goalNumber}</span>}
              {active.excludedFromShots && <span className="decision-listed">{active.excludedFromShots === "off-target" ? "Off target" : "No shot visible"}</span>}
            </div>
          </div>
          <video
            ref={video}
            poster={`${media}/decision-poster`}
            controls
            playsInline
            preload="none"
            aria-label={`Play ${active.id} at ${active.sourceTime}`}
            onLoadedMetadata={(event) => {
              const player = event.currentTarget;
              const pending = windowRef.current;
              if (pending && player.getAttribute("src") === pending.url) player.currentTime = pending.start + 0.045;
            }}
            onTimeUpdate={(event) => {
              const player = event.currentTarget;
              const pending = windowRef.current;
              if (pending && player.currentTime >= pending.end && !player.paused) {
                player.pause();
                player.currentTime = pending.end - 0.09;
              }
            }}
          />
          <p className="decision-caption">{active.title}</p>
          <div className="decision-controls">
            <div className="decision-buttons" role="group" aria-label="Playback options">
              <button type="button" className="secondary goal-small" aria-pressed={speed === "full"} onClick={() => start(index, "full")}>
                <Play size={15} aria-hidden />Full play
              </button>
              <button type="button" className="secondary goal-small" aria-pressed={speed === "slow"} onClick={() => start(index, "slow")}>½-speed replay</button>
            </div>
            <div className="decision-buttons" role="group" aria-label="Go to another play">
              <button type="button" className="secondary goal-small" aria-label="Previous play" disabled={previous === undefined} onClick={() => previous !== undefined && start(previous)}>
                <ChevronLeft size={18} aria-hidden />
              </button>
              <button type="button" className="secondary goal-small" aria-label="Next play" disabled={following === undefined} onClick={() => following !== undefined && start(following)}>
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          </div>
          {!active.ruledOut && <div className="decision-buttons decision-vote" role="group" aria-label="Your call">
            {choices.map((choice) => (
              <button key={choice.value} type="button" className="secondary" data-decision={choice.value}
                aria-pressed={current === choice.value} onClick={() => mark(choice.value)}>{choice.label}</button>
            ))}
          </div>}
        </section>
        <section className="decision-list" aria-labelledby="decision-list-heading">
          <div className="decision-list-header">
            <h2 id="decision-list-heading">Plays</h2>
            <label className="goal-filter">Show
              <select value={filter} onChange={(event) => changeFilter(event.target.value as Filter)}>
                {plays.some((play) => matchesFilter(play, "possible", {}))
                  && <option value="possible">Possible goals · 50%+</option>}
                {plays.some((play) => play.addedInFollowupReview) && <option value="missed">New missed-goal candidates</option>}
                {plays.some((play) => play.excludedFromShots) && <option value="shots">Shots and close calls</option>}
                {plays.some((play) => play.likelihood !== undefined) && <option value="likely">60% or higher</option>}
                <option value="all">All plays</option>
                <option value="pending">Unreviewed</option>
                <option value="listed">Listed goals</option>
                <option value="additional">Additional plays</option>
                {plays.some((play) => play.endOfCourt === "far") && <option value="far">Far goal</option>}
                {plays.some((play) => play.addedInFarGoalReview) && <option value="new-far">New far-goal clips</option>}
              </select>
            </label>
          </div>
          <ol className="decision-rows">
            {visible.map(({ play, position }) => (
              <li key={play.id}>
                <button type="button" className="decision-row" aria-current={play.id === active.id ? "true" : undefined}
                  aria-label={`Watch ${play.id} at ${play.sourceTime}${play.likelihood === undefined ? "" : `, ${play.likelihood}% estimated chance of a goal`}`} onClick={() => start(position)}>
                  <span><strong>{play.id}</strong><span>{play.sourceTime}</span></span>
                  <span className="decision-row-status">
                    {!play.ruledOut && play.likelihood !== undefined && <strong className="decision-probability" aria-label={`${play.likelihood}% estimated chance of a goal`}>{play.likelihood}%</strong>}
                    <small>{play.ruledOut ? "Ruled out" : choices.find(({ value }) => value === saved.decisions[play.id])?.label ?? (play.goalNumber ? `Goal #${play.goalNumber}` : play.excludedFromShots === "off-target" ? "Off target" : play.excludedFromShots === "no-shot" ? "No shot visible" : "Review")}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {!visible.length && <p className="goal-log-help">No plays in this view.</p>}
        </section>
      </div>
      <section className="goal-section" aria-labelledby="missed-play-heading">
        <h2 id="missed-play-heading">Add a missed play</h2>
        <form className="decision-missed" onSubmit={addMissed}>
          <label>Recording time
            <input value={missedInput} onChange={(event) => setMissedInput(event.target.value)} placeholder="e.g. 27:14" maxLength={8} />
          </label>
          <button className="secondary goal-small" type="submit">Add timestamp</button>
        </form>
        {missedError && <p className="goal-log-help" role="alert">{missedError}</p>}
        {!!saved.missed.length && <ul className="decision-missed-times">
          {saved.missed.map((time) => <li key={time}>{time}
            <button type="button" className="secondary goal-small" aria-label={`Remove ${time}`}
              onClick={() => save({ ...saved, missed: saved.missed.filter((entry) => entry !== time) })}>Remove</button>
          </li>)}
        </ul>}
      </section>
    </>
  );
}
