import { Film, Plus, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import { siteName } from "@/lib/brand";
import { ADD_GAME_HREF } from "@/lib/game-paths";

export function StatsShell({ leaderboard = false, children }: { leaderboard?: boolean; children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="rail" aria-label={`${siteName} navigation`}>
        <a className="brand" href="/">
          <span className="brandmark"><img src="/favicon.svg?v=soccer-2" alt="" width={25} height={25} /></span>
          {siteName}
        </a>
        <a className={leaderboard ? "nav" : "nav chosen"} href="/" aria-label="All games"><Film size={19} />All games</a>
        <a className="nav" href={ADD_GAME_HREF} aria-label="Add game"><Plus size={19} />Add game</a>
        <a className={leaderboard ? "nav chosen" : "nav"} href="/leaderboard" aria-label="Leaderboard" aria-current={leaderboard ? "page" : undefined}>
          <Trophy size={19} />Leaderboard
        </a>
      </aside>
      <main className="goal-main">
        <header className="topbar"><span>{siteName} / MATCH STUDIO</span></header>
        {children}
        <footer>{siteName}</footer>
      </main>
    </div>
  );
}
