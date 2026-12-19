import { PANEL, Page, BackLinkSkeleton } from "../../ui";

export default function MatchDetailLoading() {
  return (
    <Page>
      <div className="motion-safe:animate-pulse">
        <div className="mb-6 sm:mb-8">
          <BackLinkSkeleton />
        </div>
        {/* The hero, the fight flow, then both teams at 7 players (the most common team size). */}
        <div className={`${PANEL} h-42 lg:h-36 mb-4 sm:mb-5`} />
        <div className={`${PANEL} h-84 sm:h-76 mb-4 sm:mb-5`} />
        <div className="grid grid-cols-1 min-[1100px]:grid-cols-2 gap-4 sm:gap-5">
          <div className={`${PANEL} h-118`} />
          <div className={`${PANEL} h-118`} />
        </div>
      </div>
    </Page>
  );
}
