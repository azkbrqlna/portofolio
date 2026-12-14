"use client";

import React, { useEffect, useState } from "react";
import TacetMark from "@/components/ui/TacetMark";

export default function LoadingScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const [fadeOutCounter, setFadeOutCounter] = useState(false);

  useEffect(() => {
    // Smooth progress counter from 0 to 100
    const duration = 1800; // 1.8s
    const startTime = performance.now();
    let frameId;

    const updateProgress = (currentTime) => {
      const elapsed = currentTime - startTime;
      const pct = Math.min(Math.floor((elapsed / duration) * 100), 100);
      setProgress(pct);

      if (pct < 100) {
        frameId = requestAnimationFrame(updateProgress);
      } else {
        // Step 1: Fade out the percentage counter
        setTimeout(() => {
          setFadeOutCounter(true);
        }, 140);

        // Step 2: Split the Tacet Mark & open both gates simultaneously
        setTimeout(() => {
          setIsOpening(true);
        }, 280);

        // Step 3: Complete opening transition and unmount
        setTimeout(() => {
          onComplete?.();
        }, 1450);
      }
    };

    frameId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(frameId);
  }, [onComplete]);

  const isResonating = progress >= 100;

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden select-none">
      {/* ── TOP GATE DOOR (Opens Upward with Upper Half of Tacet Mark) ── */}
      <div
        className={`absolute top-0 left-0 w-full h-1/2 bg-[#0c0d12] will-change-transform overflow-hidden ${isOpening ? "border-b border-[#d4a853]/25 shadow-[0_20px_40px_rgba(0,0,0,0.95)]" : ""
          }`}
        style={{
          transform: isOpening ? "translateY(-100%)" : "translateY(0%)",
          transition: "transform 1.1s cubic-bezier(0.85, 0, 0.15, 1)",
        }}
      >
        {/* Subtle dot grid on door */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />

        {/* Giant Watermark Echo in background */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.11] pointer-events-none px-6">
          <span
            className="font-serif font-bold text-[clamp(2rem,12vw,9rem)] tracking-[0.12em] text-[#e8e8f0] uppercase whitespace-nowrap leading-none select-none text-center"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            AZKBRQLNA
          </span>
        </div>

        {/* Upper Half of Tacet Mark (clipped cleanly at door bottom edge) */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 z-10 pointer-events-none">
          <div className="w-[310px] sm:w-[500px] md:w-[660px] lg:w-[760px] aspect-[920/195]">
            <TacetMark progress={progress} isResonating={isResonating} />
          </div>
        </div>
      </div>

      {/* ── BOTTOM GATE DOOR (Opens Downward with Lower Half of Tacet Mark) ── */}
      <div
        className={`absolute bottom-0 left-0 w-full h-1/2 bg-[#0c0d12] will-change-transform overflow-hidden ${isOpening ? "border-t border-[#d4a853]/25 shadow-[0_-20px_40px_rgba(0,0,0,0.95)]" : ""
          }`}
        style={{
          transform: isOpening ? "translateY(100%)" : "translateY(0%)",
          transition: "transform 1.1s cubic-bezier(0.85, 0, 0.15, 1)",
        }}
      >
        {/* Subtle dot grid on door */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />

        {/* Giant Watermark Echo in background */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.11] pointer-events-none px-6">
          <span
            className="font-serif font-bold text-[clamp(2rem,12vw,9rem)] tracking-[0.12em] text-[#e8e8f0] uppercase whitespace-nowrap leading-none select-none text-center"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            NOTHSPEC
          </span>
        </div>

        {/* Lower Half of Tacet Mark (clipped cleanly at door top edge) */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div className="w-[310px] sm:w-[500px] md:w-[660px] lg:w-[760px] aspect-[920/195]">
            <TacetMark progress={progress} isResonating={isResonating} />
          </div>
        </div>
      </div>

      {/* ── FOREGROUND COUNTER ── */}
      <div
        className="absolute inset-0 z-20 flex flex-col justify-end p-6 sm:p-12 pointer-events-none transition-opacity duration-300"
        style={{
          opacity: fadeOutCounter ? 0 : 1,
        }}
      >
        <div className="flex items-end justify-end font-mono">
          <div className="text-right">
            <div className="flex items-baseline justify-end">
              <span className="text-5xl sm:text-7xl font-light text-[#e8e8f0] tracking-tighter tabular-nums drop-shadow-[0_0_15px_rgba(255,255,255,0.25)]">
                {progress < 10 ? `0${progress}` : progress}
              </span>
              <span className="text-xs sm:text-sm text-[#d4a853] font-mono ml-1.5 font-medium">
                %
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
