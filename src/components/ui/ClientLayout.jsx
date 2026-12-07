"use client";

import React, { useRef, useState } from "react";
import LoadingScreen from "@/components/ui/LoadingScreen";
import SmoothScroll from "@/components/ui/SmoothScroll";
import ScrollRope from "@/components/ui/ScrollRope";

export default function ClientLayout({ children }) {
  const [loaded, setLoaded] = useState(false);
  const contentRef = useRef(null);

  return (
    <>
      <SmoothScroll />
      {!loaded && <LoadingScreen onComplete={() => setLoaded(true)} />}
      <div className="relative z-0 min-h-screen overflow-x-clip">
        <ScrollRope targetRef={contentRef} />
        <div ref={contentRef}>{children}</div>
      </div>
    </>
  );
}
