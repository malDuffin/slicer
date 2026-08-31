import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BootScreen } from "@/components/slicer/LoadingPanel";

const SlicerApp = lazy(() =>
  import("@/components/slicer/SlicerApp").then((m) => ({ default: m.SlicerApp })),
);

export const Route = createFileRoute("/")({
  ssr: false,
  component: Home,
});

function Home() {
  return (
    <BootScreen>
      <Suspense fallback={null}>
        <SlicerApp />
      </Suspense>
    </BootScreen>
  );
}
