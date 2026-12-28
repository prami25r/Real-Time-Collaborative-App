"use client";

import dynamic from "next/dynamic";

const BoardShell = dynamic(() => import("../components/BoardShell"), { ssr: false });

export default function Page() {
  return <BoardShell />;
}
