"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";

const f = (n) => Number(n).toFixed(2);

/**
 * Helper to transform local icon coordinates (dx, dy) with scale & tilt angle around (cx, cy).
 */
function makeTransform(cx, cy, scale, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return (dx, dy) => {
    const sx = dx * scale;
    const sy = dy * scale;
    return [cx + sx * cos - sy * sin, cy + sx * sin + sy * cos];
  };
}

/**
 * Smooth vertical organic wave between (x, y1) and (x, y2) with purely vertical entry/exit tangents.
 */
function appendVerticalWave(x, y1, y2, amplitude, startPhase = 0) {
  const span = y2 - y1;
  if (span <= 24) {
    return ` L ${f(x)} ${f(y2)}`;
  }

  const segTarget = 155;
  const count = Math.max(2, Math.round(span / segTarget));
  const segH = span / count;

  let d = "";
  let prevX = x;
  let prevY = y1;

  for (let i = 0; i < count; i++) {
    const nextY = i === count - 1 ? y2 : y1 + (i + 1) * segH;
    const isLast = i === count - 1;
    const dir = (i + startPhase) % 2 === 0 ? 1 : -1;
    const organicAmp = amplitude * (0.82 + 0.18 * Math.sin((i + startPhase) * 1.7));
    const nextX = isLast ? x : x + dir * organicAmp;

    const cp1X = prevX;
    const cp1Y = prevY + (nextY - prevY) * 0.52;
    const cp2X = nextX;
    const cp2Y = nextY - (nextY - prevY) * 0.52;

    d += ` C ${f(cp1X)} ${f(cp1Y)}, ${f(cp2X)} ${f(cp2Y)}, ${f(nextX)} ${f(nextY)}`;

    prevX = nextX;
    prevY = nextY;
  }

  return d;
}

/**
 * True wide circular-arc S-sweep ("melengkung mulus") from vertical entry at (x1, midY - r)
 * around a large 1:1 circular quarter-arc of radius r, gliding softly across the divider,
 * and turning down around a matching large circular quarter-arc to (x2, midY + r).
 */
function appendSmoothCross(x1, x2, midY, drop = 96) {
  const dx = x2 - x1;
  const dir = dx >= 0 ? 1 : -1;
  // True symmetric arc radius (1:1 vertical & horizontal) for a big, smooth round curve
  const r = Math.min(drop, Math.abs(dx) * 0.38);
  const k = r * 0.448; // 1 - 0.55228 (exact cubic Bezier quarter-circle constant)

  const arc1EndX = x1 + dir * r;
  const arc2StartX = x2 - dir * r;
  const bridgeSpan = arc2StartX - arc1EndX;

  // Quarter-circle turn 1: vertical down at x1 -> horizontal at midY
  const turn1 = ` C ${f(x1)} ${f(midY - k)}, ${f(x1 + dir * k)} ${f(midY)}, ${f(arc1EndX)} ${f(midY)}`;

  // Fluid horizontal S-wave across the divider gap (100% horizontal tangents at both ends)
  let bridge = "";
  if (Math.abs(bridgeSpan) > 40) {
    const waveH = Math.min(20, Math.max(10, Math.abs(bridgeSpan) * 0.04));
    const s = bridgeSpan / 3;
    const p1x = arc1EndX + s;
    const p2x = arc1EndX + s * 2;
    const yUp = midY - waveH;
    const yDown = midY + waveH;

    bridge =
      ` C ${f(arc1EndX + s * 0.5)} ${f(midY)}, ${f(p1x - s * 0.5)} ${f(yUp)}, ${f(p1x)} ${f(yUp)}` +
      ` C ${f(p1x + s * 0.5)} ${f(yUp)}, ${f(p2x - s * 0.5)} ${f(yDown)}, ${f(p2x)} ${f(yDown)}` +
      ` C ${f(p2x + s * 0.5)} ${f(yDown)}, ${f(arc2StartX - s * 0.5)} ${f(midY)}, ${f(arc2StartX)} ${f(midY)}`;
  } else if (Math.abs(bridgeSpan) > 4) {
    bridge = ` L ${f(arc2StartX)} ${f(midY)}`;
  }

  // Quarter-circle turn 2: horizontal at midY -> vertical down at x2
  const turn2 = ` C ${f(x2 - dir * k)} ${f(midY)}, ${f(x2)} ${f(midY + k)}, ${f(x2)} ${f(midY + r)}`;

  return turn1 + bridge + turn2;
}

/* ══════════════════════════════════════════════════════════════════════ */
/* BIGGER, PLAYFULLY TILTED ONE-LINE ART ICONS                            */
/* Each enters smoothly from (cx, cy - entryR) & exits at (cx, cy + entryR) */
/* ══════════════════════════════════════════════════════════════════════ */

function C(p1, p2, p3) {
  return ` C ${f(p1[0])} ${f(p1[1])}, ${f(p2[0])} ${f(p2[1])}, ${f(p3[0])} ${f(p3[1])}`;
}

function Q(p1, p2) {
  return ` Q ${f(p1[0])} ${f(p1[1])}, ${f(p2[0])} ${f(p2[1])}`;
}

function L(p) {
  return ` L ${f(p[0])} ${f(p[1])}`;
}

/**
 * 1. ABOUT — One-line Person / User silhouette (head + shoulder arch), playfully tilted
 */
function appendPersonIcon(cx, cy, scale, angleDeg) {
  const T = makeTransform(cx, cy, scale, angleDeg);
  const entryR = 38 * scale;
  let d = "";
  // Smooth vertical entry into left of head
  d += C([cx, cy - entryR + 12 * scale], T(-12, -26), T(-10.5, -15));
  // Smooth head circle (radius ~10.5)
  d += C(T(-10.5, -21), T(-6, -25.5), T(0, -25.5));
  d += C(T(6, -25.5), T(10.5, -21), T(10.5, -15));
  d += C(T(10.5, -9), T(6, -4.5), T(0, -4.5));
  d += C(T(-6, -4.5), T(-10.5, -9), T(-10.5, -15));
  // Fluid sweep down-left into left base of shoulders
  d += C(T(-17, -6), T(-23, 5), T(-21, 19));
  // Smooth shoulder arch over torso
  d += C(T(-21, 4), T(-11.5, -1.5), T(0, -1.5));
  d += C(T(11.5, -1.5), T(21, 4), T(21, 19));
  // Gentle curved exit back to vertical center
  d += C(T(19, 29), [cx, cy + entryR - 14 * scale], [cx, cy + entryR]);
  return d;
}

/**
 * 2. EXPERIENCE — One-line Briefcase / Tas Kerja (handle + soft rounded body + flap & clasp)
 */
function appendBriefcaseIcon(cx, cy, scale, angleDeg) {
  const T = makeTransform(cx, cy, scale, angleDeg);
  const entryR = 38 * scale;
  let d = "";
  // Smooth entry into left handle base
  d += C([cx, cy - entryR + 12 * scale], T(-9, -28), T(-8.5, -14));
  // Handle arch
  d += L(T(-8.5, -19.5));
  d += C(T(-8.5, -23), T(-6, -24), T(-3, -24));
  d += L(T(3, -24));
  d += C(T(6, -24), T(8.5, -23), T(8.5, -19.5));
  d += L(T(8.5, -14));
  // Rounded briefcase body clockwise
  d += L(T(18, -14));
  d += Q(T(23, -14), T(23, -9));
  d += L(T(23, 11));
  d += Q(T(23, 16), T(18, 16));
  d += L(T(-18, 16));
  d += Q(T(-23, 16), T(-23, 11));
  d += L(T(-23, -9));
  d += Q(T(-23, -14), T(-18, -14));
  d += L(T(-8.5, -14));
  // Flow softly into middle flap + center clasp
  d += C(T(-17, -14), T(-23, -8), T(-23, -1));
  d += L(T(-4, -1));
  d += Q(T(-4, 4.5), T(0, 4.5));
  d += Q(T(4, 4.5), T(4, -1));
  d += L(T(23, -1));
  // Smooth exit to bottom vertical center
  d += C(T(24, 18), [cx, cy + entryR - 14 * scale], [cx, cy + entryR]);
  return d;
}

/**
 * 3. PROJECTS — One-line Code Brackets < / > with smooth flowing turns
 */
function appendCodeIcon(cx, cy, scale, angleDeg) {
  const T = makeTransform(cx, cy, scale, angleDeg);
  const entryR = 38 * scale;
  let d = "";
  // Smooth entry into top of '<'
  d += C([cx, cy - entryR + 12 * scale], T(-5, -22), T(-10, -13));
  // '<' with softly rounded tip
  d += L(T(-20, -2.5));
  d += Q(T(-22.5, 0), T(-20, 2.5));
  d += L(T(-10, 13));
  // Smooth sweep into diagonal slash '/'
  d += C(T(-6, 17), T(-4, 14), T(-2, 9));
  d += L(T(5, -13));
  // Curve into '>' with softly rounded tip
  d += C(T(7, -17), T(9.5, -15.5), T(11.5, -12));
  d += L(T(20, -2.5));
  d += Q(T(22.5, 0), T(20, 2.5));
  d += L(T(10, 13));
  // Smooth exit to bottom vertical center
  d += C(T(5, 20), [cx, cy + entryR - 14 * scale], [cx, cy + entryR]);
  return d;
}

/**
 * 4. MY STACKS — One-line Isometric Stacked Layers
 */
function appendStacksIcon(cx, cy, scale, angleDeg) {
  const T = makeTransform(cx, cy, scale, angleDeg);
  const entryR = 38 * scale;
  let d = "";
  // Smooth entry into left vertex of top diamond
  d += C([cx, cy - entryR + 12 * scale], T(-16, -23), T(-21, -9.5));
  // Top diamond with softly eased vertices
  d += L(T(-2.5, -19.5));
  d += Q(T(0, -21), T(2.5, -19.5));
  d += L(T(20, -10.5));
  d += Q(T(22, -9.5), T(20, -8.5));
  d += L(T(2.5, 1));
  d += Q(T(0, 2.5), T(-2.5, 1));
  d += L(T(-21, -9.5));
  // Flow into middle layer V-chevron
  d += C(T(-24, -4), T(-24, -0.5), T(-21, 1.5));
  d += L(T(-2.5, 11));
  d += Q(T(0, 12.5), T(2.5, 11));
  d += L(T(21, 1.5));
  // Flow into bottom layer V-chevron
  d += C(T(24, 5.5), T(24, 9), T(21, 11));
  d += L(T(2.5, 20.5));
  d += Q(T(0, 22), T(-2.5, 20.5));
  d += L(T(-21, 11));
  // Smooth exit to bottom vertical center
  d += C(T(-16, 23), [cx, cy + entryR - 14 * scale], [cx, cy + entryR]);
  return d;
}

/**
 * 5. CONTACT — One-line Mail Envelope with rounded corners & smooth flap
 */
function appendEnvelopeIcon(cx, cy, scale, angleDeg) {
  const T = makeTransform(cx, cy, scale, angleDeg);
  const entryR = 38 * scale;
  let d = "";
  // Smooth entry into top-left of envelope
  d += C([cx, cy - entryR + 12 * scale], T(-17, -24), T(-21.5, -13));
  // Rounded envelope rectangle
  d += L(T(17, -13));
  d += Q(T(22, -13), T(22, -8));
  d += L(T(22, 10));
  d += Q(T(22, 15), T(17, 15));
  d += L(T(-17, 15));
  d += Q(T(-22, 15), T(-22, 10));
  d += L(T(-22, -8));
  d += Q(T(-22, -13), T(-21.5, -13));
  // Envelope V-flap
  d += L(T(-2, 1.5));
  d += Q(T(0, 3), T(2, 1.5));
  d += L(T(21, -12.5));
  // Smooth exit to bottom vertical center
  d += C(T(25, 8), [cx, cy + entryR - 14 * scale], [cx, cy + entryR]);
  return d;
}

const ICON_RENDERERS = {
  about: appendPersonIcon,
  experience: appendBriefcaseIcon,
  projects: appendCodeIcon,
  skills: appendStacksIcon,
  contact: appendEnvelopeIcon,
};

const HOME_SECTION_CONFIG = [
  { id: "about", side: "right", tilt: 11 },
  { id: "experience", side: "left", tilt: -10 },
  { id: "projects", side: "right", tilt: 9 },
  { id: "skills", side: "left", tilt: -11 },
  { id: "contact", side: "right", tilt: 10 },
];

/**
 * Builds the full-document organic SVG path starting invisibly beside "Azka Bariqlana",
 * curving smoothly across section dividers and forming large, playfully tilted one-line icons.
 */
function buildLayoutRope({
  startX,
  startY,
  vw,
  docHeight,
  colLeft,
  colRight,
  sectionStops,
  dividers,
  isWalkthroughReader,
}) {
  const isDesktop = vw >= 1024;
  const endY = Math.max(startY + 260, docHeight - 40);

  if (isWalkthroughReader) {
    const rightX = isDesktop ? Math.min(vw - 56, colRight + 42) : vw - 12;
    const topGlideY = Math.min(startY + 60, 110);

    let d = `M ${f(startX)} ${f(startY)}`;
    d += ` C ${f(startX + (rightX - startX) * 0.5)} ${f(startY - 6)}, ${f(rightX)} ${f(startY + 12)}, ${f(rightX)} ${f(topGlideY)}`;
    d += appendVerticalWave(rightX, topGlideY, endY, isDesktop ? 10 : 4);
    return d;
  }

  // Compute responsive icon scale & generous gutter centers on desktop
  const gutterSpace = Math.max(0, colLeft - 48); // space between SocialSidebar (~44px) and column
  const iconScale = vw >= 1360 ? 1.85 : vw >= 1180 ? 1.6 : isDesktop ? 1.25 : 1;
  const iconHalfW = 24 * iconScale;
  const iconEntryR = 38 * iconScale;

  const leftX = isDesktop
    ? Math.max(54 + iconHalfW, colLeft - Math.min(110, Math.max(58, gutterSpace * 0.45)))
    : 12;
  const rightX = isDesktop
    ? Math.min(vw - 54 - iconHalfW, colRight + Math.min(110, Math.max(58, gutterSpace * 0.45)))
    : vw - 12;

  const waveAmp = isDesktop ? 16 : 5;
  const crossDrop = isDesktop ? 96 : 44;

  let d = `M ${f(startX)} ${f(startY)}`;

  if (sectionStops.length > 0) {
    const firstStop = sectionStops[0]; // #about on Right
    const firstIconEntryY = Math.max(startY + 90, firstStop.y - iconEntryR);

    // Wide, sweeping arc from beside "Azka Bariqlana" out to the right gutter (no sharp corner)
    const dropY = Math.min(firstIconEntryY - 20, startY + (isDesktop ? 120 : 68));
    d += ` C ${f(startX + (rightX - startX) * 0.52)} ${f(startY - 14)}, ${f(rightX)} ${f(startY + 26)}, ${f(rightX)} ${f(dropY)}`;

    let currSide = "right";
    let currY = dropY;

    for (let i = 0; i < sectionStops.length; i++) {
      const stop = sectionStops[i];
      const nextStop = sectionStops[i + 1];
      const targetSide = stop.side;
      const targetX = targetSide === "right" ? rightX : leftX;
      const fromX = currSide === "right" ? rightX : leftX;

      // Smooth wide circular-arc cross positioned cleanly ABOVE the divider line & next heading
      if (targetSide !== currSide) {
        const crossY = stop.dividerY ? stop.dividerY - 16 : (currY + stop.y) / 2;
        const availableAbove = Math.max(28, crossY - currY - 4);
        const maxRadius = Math.abs(targetX - fromX) * 0.38;
        const effectiveDrop = Math.min(crossDrop, availableAbove, maxRadius);

        if (crossY - effectiveDrop > currY + 4) {
          d += appendVerticalWave(fromX, currY, crossY - effectiveDrop, waveAmp, i);
        }
        d += appendSmoothCross(fromX, targetX, crossY, effectiveDrop);
        currSide = targetSide;
        currY = crossY + effectiveDrop;
      }

      if (isDesktop && ICON_RENDERERS[stop.id]) {
        // Keep icon comfortably above the next section's elevated crossY so the wide arc has room
        const maxIconCenterY = nextStop?.dividerY
          ? nextStop.dividerY - 16 - iconEntryR - 36
          : endY - iconEntryR - 20;
        const clampedCenterY = Math.max(currY + iconEntryR + 10, Math.min(stop.y, maxIconCenterY));
        const iconEntryY = clampedCenterY - iconEntryR;

        if (iconEntryY > currY + 4) {
          d += appendVerticalWave(targetX, currY, iconEntryY, waveAmp, i + 1);
        }
        d += ICON_RENDERERS[stop.id](targetX, clampedCenterY, iconScale, stop.tilt);
        currY = clampedCenterY + iconEntryR;
      } else {
        const passY = Math.max(currY + 20, stop.y + 18);
        d += appendVerticalWave(targetX, currY, passY, waveAmp, i + 1);
        currY = passY;
      }
    }

    const finalX = currSide === "right" ? rightX : leftX;
    if (endY > currY + 16) {
      d += appendVerticalWave(finalX, currY, endY, waveAmp, sectionStops.length);
    }
    return d;
  }

  // Fallback for /achievements & /writes root pages
  const dropY = startY + (isDesktop ? 100 : 60);
  d += ` C ${f(startX + (rightX - startX) * 0.52)} ${f(startY - 10)}, ${f(rightX)} ${f(startY + 24)}, ${f(rightX)} ${f(dropY)}`;

  let currSide = "right";
  let currY = dropY;
  const candidateDividers = dividers.filter((dy) => dy > currY + 200 && dy < endY - 160);
  const chosenCrossings = [];
  for (const dy of candidateDividers) {
    if (chosenCrossings.length === 0 || dy - chosenCrossings[chosenCrossings.length - 1] >= 460) {
      chosenCrossings.push(dy);
    }
  }

  for (let i = 0; i < chosenCrossings.length; i++) {
    const crossY = chosenCrossings[i];
    const fromX = currSide === "right" ? rightX : leftX;
    const toX = currSide === "right" ? leftX : rightX;

    d += appendVerticalWave(fromX, currY, crossY - crossDrop, waveAmp, i);
    d += appendSmoothCross(fromX, toX, crossY, crossDrop);
    currSide = currSide === "right" ? "left" : "right";
    currY = crossY + crossDrop;
  }

  const finalX = currSide === "right" ? rightX : leftX;
  d += appendVerticalWave(finalX, currY, endY, waveAmp, 2);
  return d;
}

function ScrollRopeInner({ targetRef }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isWalkthroughReader = pathname === "/writes" && Boolean(searchParams.get("platform"));

  const [layoutState, setLayoutState] = useState(null);
  const pathRef = useRef(null);
  const knotRef = useRef(null);
  const haloRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 22,
    restDelta: 0.0008,
  });
  const pathLengthValue = useTransform(smoothProgress, [0, 1], [0, 1]);

  useEffect(() => {
    const measureAndBuild = () => {
      const vw = window.innerWidth;
      const targetEl = targetRef?.current;
      const docHeight = Math.max(
        targetEl ? targetEl.offsetHeight : document.documentElement.scrollHeight,
        window.innerHeight
      );

      // Measure invisible anchor beside "Azka Bariqlana" / page H1
      const anchorEl = document.getElementById("rope-start-anchor");
      let startX = Math.min(vw - 40, Math.max(80, vw / 2));
      let startY = 82;
      if (anchorEl) {
        const aRect = anchorEl.getBoundingClientRect();
        startX = aRect.left + aRect.width / 2;
        startY = aRect.top + window.scrollY - 6;
      }

      // Measure editorial content column bounds
      const mainCol =
        document.querySelector("main .max-w-\\[680px\\]") ||
        document.querySelector("main .max-w-3xl") ||
        document.querySelector("main");

      let colLeft = Math.max(0, (vw - 680) / 2);
      let colRight = Math.min(vw, (vw + 680) / 2);
      if (mainCol) {
        const cRect = mainCol.getBoundingClientRect();
        if (cRect.width > 0) {
          colLeft = cRect.left;
          colRight = cRect.right;
        }
      }

      // Measure all dashed section dividers inside <main>
      const dividerEls = Array.from(document.querySelectorAll("main hr.dotted-divider"));
      const dividers = dividerEls
        .map((el) => el.getBoundingClientRect().top + window.scrollY)
        .filter((y) => y > startY + 40);

      // Measure HomePage sections for big tilted one-line icon stops
      const sectionStops = [];
      for (const cfg of HOME_SECTION_CONFIG) {
        const el = document.getElementById(cfg.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const topY = rect.top + window.scrollY;
        const midY = topY + rect.height * 0.5;

        const aboveDividers = dividers.filter((dy) => dy < topY + 8);
        const dividerY = aboveDividers.length ? aboveDividers[aboveDividers.length - 1] : null;

        sectionStops.push({
          id: cfg.id,
          side: cfg.side,
          tilt: cfg.tilt,
          y: Math.max(topY + 80, midY),
          dividerY,
        });
      }

      const pathD = buildLayoutRope({
        startX,
        startY,
        vw,
        docHeight,
        colLeft,
        colRight,
        sectionStops,
        dividers,
        isWalkthroughReader,
      });

      setLayoutState({
        vw,
        docHeight,
        startX,
        startY,
        pathD,
        isDesktop: vw >= 1024,
      });
    };

    const rafMeasure = () => requestAnimationFrame(measureAndBuild);
    rafMeasure();
    const settleTimer = setTimeout(measureAndBuild, 400);

    const resizeObserver = new ResizeObserver(rafMeasure);
    if (targetRef?.current) {
      resizeObserver.observe(targetRef.current);
    } else {
      resizeObserver.observe(document.documentElement);
    }

    window.addEventListener("resize", rafMeasure, { passive: true });
    return () => {
      clearTimeout(settleTimer);
      resizeObserver.disconnect();
      window.removeEventListener("resize", rafMeasure);
    };
  }, [pathname, searchParams, targetRef, isWalkthroughReader]);

  // Keep leading glowing tip locked to the rope and hidden when scroll is at very top (0)
  useEffect(() => {
    if (!layoutState?.pathD) return;

    const updateKnot = (progress) => {
      const pathEl = pathRef.current;
      const knotEl = knotRef.current;
      if (!pathEl || !knotEl) return;

      const totalLen = pathEl.getTotalLength();
      if (!totalLen) return;

      const clamped = Math.max(0, Math.min(1, progress));
      const pt = pathEl.getPointAtLength(clamped * totalLen);
      knotEl.setAttribute("transform", `translate(${f(pt.x)}, ${f(pt.y)})`);

      // Hide dot cleanly at scrollY === 0 so no stray yellow dot sits beside "Azka Bariqlana"
      const opacity = clamped <= 0.002 ? 0 : Math.min(1, clamped * 40);
      knotEl.setAttribute("opacity", f(opacity));

      if (haloRef.current) {
        const velocity = Math.abs(smoothProgress.getVelocity());
        const baseR = layoutState.isDesktop ? 7.5 : 5;
        const r = Math.min(14, baseR + velocity * 3.5);
        haloRef.current.setAttribute("r", f(r));
      }
    };

    updateKnot(smoothProgress.get());
    const unsubscribe = smoothProgress.on("change", updateKnot);
    return () => unsubscribe();
  }, [layoutState, smoothProgress]);

  if (!layoutState) return null;

  const { vw, docHeight, startX, startY, pathD, isDesktop } = layoutState;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-[1] select-none"
    >
      <svg
        width={vw}
        height={docHeight}
        viewBox={`0 0 ${vw} ${docHeight}`}
        fill="none"
        className="block w-full h-full overflow-visible"
      >
        <defs>
          <linearGradient id="scroll-rope-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d4a853" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#e6bd6b" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#f3cf7a" stopOpacity="1" />
          </linearGradient>
          <radialGradient id="scroll-rope-knot-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f3cf7a" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#d4a853" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#d4a853" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft ambient gold aura along the extending rope & one-line icons */}
        <motion.path
          d={pathD}
          stroke="rgba(212, 168, 83, 0.16)"
          strokeWidth={isDesktop ? 5.5 : 3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pathLength: pathLengthValue }}
        />

        {/* Crisp golden one-line rope strand */}
        <motion.path
          ref={pathRef}
          d={pathD}
          stroke="url(#scroll-rope-gold)"
          strokeWidth={isDesktop ? 1.9 : 1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pathLength: pathLengthValue }}
        />

        {/* Leading glowing tip (fades in only once scrolling begins) */}
        <g ref={knotRef} opacity="0" transform={`translate(${f(startX)}, ${f(startY)})`}>
          <circle
            ref={haloRef}
            cx="0"
            cy="0"
            r={isDesktop ? 7.5 : 5}
            fill="url(#scroll-rope-knot-glow)"
          />
          <circle
            cx="0"
            cy="0"
            r={isDesktop ? 2.6 : 2}
            fill="#f3cf7a"
          />
        </g>
      </svg>
    </div>
  );
}

export default function ScrollRope({ targetRef }) {
  return (
    <Suspense fallback={null}>
      <ScrollRopeInner targetRef={targetRef} />
    </Suspense>
  );
}
