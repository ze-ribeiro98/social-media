import { scrapeInstagramProfileReels, getInstagramFollowers } from "./instagram-api";
import type { CreatorStats } from "./apify";

/** Creator profile metrics via Instagram web API + cookies. */
export async function scrapeCreatorStatsYtdlp(username: string): Promise<CreatorStats> {
  const clean = username.replace(/^@/, "");

  const [reels, followers] = await Promise.all([
    scrapeInstagramProfileReels(clean, 50, 30),
    getInstagramFollowers(clean).catch(() => 0),
  ]);

  const reelsCount30d = reels.length;
  const avgViews30d =
    reelsCount30d > 0
      ? Math.round(reels.reduce((sum, r) => sum + r.views, 0) / reelsCount30d)
      : 0;

  const profilePicUrl = reels.find((r) => r.thumbnail)?.thumbnail || "";

  return {
    profilePicUrl,
    followers,
    reelsCount30d,
    avgViews30d,
  };
}
