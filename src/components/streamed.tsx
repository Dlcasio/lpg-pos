import { Suspense, type ReactNode } from "react";
import Loading from "@/app/(app)/loading";

export function streamed<P extends object>(
  Page: (props: P) => Promise<ReactNode> | ReactNode,
) {
  return function StreamedPage(props: P) {
    return (
      <Suspense fallback={<Loading />}>
        <Page {...props} />
      </Suspense>
    );
  };
}