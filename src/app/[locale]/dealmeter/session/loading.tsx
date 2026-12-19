import { PANEL, Page, BackLinkSkeleton, RowListSkeleton } from "../ui";

export default function SessionLoading() {
  return (
    <Page>
      <div className="mb-6 sm:mb-8 motion-safe:animate-pulse">
        <BackLinkSkeleton />
      </div>
      <div className={`${PANEL} h-38 lg:h-36 mb-4 sm:mb-5 motion-safe:animate-pulse`} />
      <RowListSkeleton rows={3} />
    </Page>
  );
}
