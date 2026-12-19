export type RefractionMode = "backdrop" | "mirror" | "rim";

type RefractionState = {
  key: string;
  id: string;
  mode: RefractionMode;
  mirror?: {
    box: HTMLDivElement;
    bend: HTMLDivElement;
    copy: HTMLElement;
    tint: HTMLDivElement;
    src: Element;
    x: number;
    y: number;
    w: number;
    h: number;
  };
};

const SVG_NS = "http://www.w3.org/2000/svg";

function isChromiumEngine(): boolean {
  const nav = navigator as Navigator & {
    userAgentData?: { brands?: Array<{ brand: string }> };
  };
  const brands = nav.userAgentData?.brands;
  if (brands?.some((b) => /Chromium/.test(b.brand))) return true;
  const ua = navigator.userAgent;
  return /Chrome\/\d+/.test(ua) && !/Firefox|FxiOS|EdgiOS|CriOS/.test(ua);
}

function reducedTransparency(): boolean {
  return (
    window.matchMedia("(prefers-reduced-transparency: reduce)").matches ||
    window.matchMedia("(forced-colors: active)").matches ||
    document.documentElement.hasAttribute("data-rt")
  );
}

function supportsBackdropUrlFilter(): boolean {
  if (!isChromiumEngine()) return false;
  if (typeof CSS === "undefined" || !CSS.supports("backdrop-filter", "url(#a)")) {
    return false;
  }
  return !reducedTransparency();
}

function roundedRectSDF(
  x: number,
  y: number,
  hw: number,
  hh: number,
  r: number,
): { d: number; nx: number; ny: number } {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const qx = ax - (hw - r);
  const qy = ay - (hh - r);
  const sx = x < 0 ? -1 : 1;
  const sy = y < 0 ? -1 : 1;

  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1;
    return { d: len - r, nx: (qx / len) * sx, ny: (qy / len) * sy };
  }
  if (qx > qy) {
    return { d: qx - r, nx: sx, ny: 0 };
  }
  return { d: qy - r, nx: 0, ny: sy };
}

/**
 * Smooth C1 bezel slope [0..1] without u->0 singularity:
 * 0 in the flat interior, rising smoothly toward the outer bevel edge.
 */
function bezelSurfaceSlope(
  inside: number,
  bezel: number,
  bevelDepth: number,
): number {
  const u = Math.max(0, Math.min(1, inside / bezel));
  const t = 1 - u;
  const smooth = t * t * (3 - 2 * t);
  return smooth * (0.75 + bevelDepth * 6.0);
}

/**
 * Generates liquidGL-style optical maps:
 * 1. Quarter-symmetric bezel displacement map PNG (R=X, G=Y, 128=neutral)
 * 2. 3D SDF Schlick Fresnel + dual-light Blinn-Phong specular bevel PNG
 */
export function buildGlassMaps(
  w: number,
  h: number,
  radius: number,
  bezel: number,
  bezelDepth: number,
  magnify: number,
  includeDisplacement = true,
): { displacementUrl: string; specularUrl: string } {
  const dispCanvas = includeDisplacement ? document.createElement("canvas") : null;
  if (dispCanvas) {
    dispCanvas.width = w;
    dispCanvas.height = h;
  }
  const dispCtx = dispCanvas?.getContext("2d") ?? null;

  const specCanvas = document.createElement("canvas");
  specCanvas.width = w;
  specCanvas.height = h;
  const specCtx = specCanvas.getContext("2d");

  if ((includeDisplacement && !dispCtx) || !specCtx) {
    return { displacementUrl: "", specularUrl: "" };
  }

  const dispImg = dispCtx ? dispCtx.createImageData(w, h) : null;
  const dispData = dispImg?.data ?? null;
  const specImg = specCtx.createImageData(w, h);
  const specData = specImg.data;

  const hw = w / 2;
  const hh = h / 2;
  const maxMag = Math.max(1e-6, magnify);
  const safeMarginX = hw - bezel - radius;
  const safeMarginY = hh - bezel - radius;

  // Dual diagonal specular half-vectors (upper-left key light + lower-right rim fill).
  const l1x = -0.62, l1y = -0.68, l1z = 0.39;
  const h1Len = Math.hypot(l1x, l1y, l1z + 1);
  const h1x = l1x / h1Len, h1y = l1y / h1Len, h1z = (l1z + 1) / h1Len;

  const l2x = 0.62, l2y = 0.68, l2z = 0.39;
  const h2Len = Math.hypot(l2x, l2y, l2z + 1);
  const h2x = l2x / h2Len, h2y = l2y / h2Len, h2z = (l2z + 1) / h2Len;

  const putDisp = (px: number, py: number, vx: number, vy: number) => {
    if (!dispData) return;
    const i = (py * w + px) * 4;
    dispData[i] = Math.round(128 + Math.max(-1, Math.min(1, vx)) * 127);
    dispData[i + 1] = Math.round(128 + Math.max(-1, Math.min(1, vy)) * 127);
    dispData[i + 2] = 128;
    dispData[i + 3] = 255;
  };

  // Quarter-symmetric pass for displacement map (fills neutral 128 in flat center).
  if (dispData) {
    const maxY = Math.ceil(hh);
    const maxX = Math.ceil(hw);
    for (let py = 0; py < maxY; py++) {
      for (let px = 0; px < maxX; px++) {
        const x = px + 0.5 - hw;
        const y = py + 0.5 - hh;

        let vx = 0;
        let vy = 0;
        const inSafeInterior =
          Math.abs(x) < hw - bezel &&
          Math.abs(y) < hh - bezel &&
          (Math.abs(x) < safeMarginX || Math.abs(y) < safeMarginY);

        if (!inSafeInterior) {
          const f = roundedRectSDF(x, y, hw, hh, radius);
          const inside = -f.d;
          if (inside < bezel && inside > -1) {
            const slope = bezelSurfaceSlope(inside, bezel, bezelDepth);
            const m = Math.min(1, Math.pow(slope / (1 + slope), 0.82) * 1.4);
            vx = -f.nx * m;
            vy = -f.ny * m;
          }
        }

        if (magnify > 0) {
          vx -= (((x / hw) * magnify) / maxMag) * 0.25;
          vy -= (((y / hh) * magnify) / maxMag) * 0.25;
        }

        const xR = w - 1 - px;
        const yB = h - 1 - py;
        putDisp(px, py, vx, vy);
        if (xR !== px) putDisp(xR, py, -vx, vy);
        if (yB !== py) putDisp(px, yB, vx, -vy);
        if (xR !== px && yB !== py) putDisp(xR, yB, -vx, -vy);
      }
    }
  }

  // 2x2 SSAA directional pass for anti-aliased 3D Fresnel + dual-light Blinn-Phong specular rim.
  const subOffsets = [0.25, 0.75] as const;
  for (let py = 0; py < h; py++) {
    const cy = py + 0.5 - hh;
    const ay = Math.abs(cy);
    for (let px = 0; px < w; px++) {
      const cx = px + 0.5 - hw;
      const ax = Math.abs(cx);
      if (
        ax < hw - bezel - 1 &&
        ay < hh - bezel - 1 &&
        (ax < safeMarginX - 1 || ay < safeMarginY - 1)
      ) {
        continue;
      }

      let accum = 0;
      for (const sy of subOffsets) {
        for (const sx of subOffsets) {
          const x = px + sx - hw;
          const y = py + sy - hh;
          const f = roundedRectSDF(x, y, hw, hh, radius);
          const inside = -f.d;
          if (inside <= 0 || inside >= bezel) continue;

          const u = inside / bezel;
          const t = 1 - u;
          const slope = t * t * (3 - 2 * t) * (0.85 + bezelDepth * 6.5);
          const nLen = Math.hypot(f.nx * slope, f.ny * slope, 1);
          const n3x = (f.nx * slope) / nLen;
          const n3y = (f.ny * slope) / nLen;
          const n3z = 1 / nLen;

          const fresnel = Math.pow(Math.max(0, 1 - n3z), 2.2);
          const dot1 = Math.max(0, n3x * h1x + n3y * h1y + n3z * h1z);
          const dot2 = Math.max(0, n3x * h2x + n3y * h2y + n3z * h2z);
          const spec1 = Math.pow(dot1, 13);
          const spec2 = Math.pow(dot2, 11);

          const outerAA = Math.min(1, inside / 1.1);
          const innerFade = Math.pow(t, 2.8);
          accum +=
            (spec1 * 0.68 + spec2 * 0.38 + fresnel * 0.24) *
            outerAA *
            innerFade;
        }
      }

      const intensity = Math.min(0.84, accum * 0.25);
      if (intensity > 0.004) {
        const i = (py * w + px) * 4;
        specData[i] = 236;
        specData[i + 1] = 248;
        specData[i + 2] = 255;
        specData[i + 3] = Math.round(intensity * 255);
      }
    }
  }

  if (dispCtx && dispImg) dispCtx.putImageData(dispImg, 0, 0);
  specCtx.putImageData(specImg, 0, 0);
  return {
    displacementUrl: dispCanvas ? dispCanvas.toDataURL("image/png") : "",
    specularUrl: specCanvas.toDataURL("image/png"),
  };
}

function readAttrNumber(el: Element, name: string, fallback: number): number {
  const raw = el.getAttribute(name);
  if (raw === null) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sourceOf(el: Element): HTMLElement | null {
  const sel = el.getAttribute("data-refract-source");
  if (!sel) return null;
  try {
    return document.querySelector<HTMLElement>(sel);
  } catch {
    return null;
  }
}

export function initLiquidGlassRefraction(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let seq = 0;
  let defs: SVGDefsElement | null = null;
  let svgRoot: SVGSVGElement | null = null;
  const observed = new WeakMap<HTMLElement, RefractionState>();
  const mapCache = new Map<string, { displacementUrl: string; specularUrl: string }>();
  const mirrors = new Set<HTMLElement>();
  let syncing = false;
  let rafId = 0;
  let queueRafId = 0;
  let refreshScheduled = false;
  const pendingQueue: Array<{ el: HTMLElement; mode: RefractionMode }> = [];

  const ensureDefs = () => {
    if (defs) return defs;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.cssText =
      "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const d = document.createElementNS(SVG_NS, "defs");
    svg.appendChild(d);
    document.body.appendChild(svg);
    svgRoot = svg;
    defs = d;
    return defs;
  };

  const syncMirror = (
    el: HTMLElement,
    m: NonNullable<RefractionState["mirror"]>,
  ) => {
    const a = el.getBoundingClientRect();
    const b = m.src.getBoundingClientRect();
    const x = b.left - a.left - el.clientLeft;
    const y = b.top - a.top - el.clientTop;
    if (x !== m.x || y !== m.y) {
      m.copy.style.transform = `translate(${x}px,${y}px)`;
      m.x = x;
      m.y = y;
    }
    if (b.width !== m.w || b.height !== m.h) {
      m.copy.style.left = "0";
      m.copy.style.top = "0";
      m.copy.style.width = `${b.width}px`;
      m.copy.style.height = `${b.height}px`;
      m.w = b.width;
      m.h = b.height;
    }
  };

  const startSync = () => {
    if (syncing) return;
    syncing = true;
    const frame = () => {
      if (!mirrors.size) {
        syncing = false;
        return;
      }
      mirrors.forEach((el) => {
        const st = observed.get(el);
        if (st?.mirror) syncMirror(el, st.mirror);
      });
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
  };

  const buildMirror = (el: HTMLElement): NonNullable<RefractionState["mirror"]> => {
    const src = sourceOf(el)!;
    const box = document.createElement("div");
    box.className = "lg-refract-mirror";
    box.setAttribute("aria-hidden", "true");
    const bend = document.createElement("div");
    bend.className = "lg-refract-bend";
    box.appendChild(bend);

    const copy = src.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.querySelectorAll("[data-refract]").forEach((n) => n.remove());
    copy
      .querySelectorAll("a, button, input, select, textarea, [tabindex]")
      .forEach((n) => n.setAttribute("tabindex", "-1"));
    copy.setAttribute("inert", "");
    const cs = getComputedStyle(src);
    copy.style.position = "absolute";
    copy.style.margin = "0";
    copy.style.boxSizing = "border-box";
    copy.style.color = cs.color;
    copy.style.font = cs.font;
    bend.appendChild(copy);

    const tint = document.createElement("div");
    tint.className = "lg-refract-tint";
    tint.setAttribute("aria-hidden", "true");

    el.insertBefore(tint, el.firstChild);
    el.insertBefore(box, el.firstChild);
    el.style.setProperty("background-color", "transparent");
    el.style.setProperty("background-image", "none");
    el.style.setProperty("backdrop-filter", "none");
    el.style.setProperty("-webkit-backdrop-filter", "none");

    const m: NonNullable<RefractionState["mirror"]> = {
      box,
      bend,
      copy,
      tint,
      src,
      x: Number.NaN,
      y: Number.NaN,
      w: Number.NaN,
      h: Number.NaN,
    };
    syncMirror(el, m);
    return m;
  };

  const removeElement = (el: HTMLElement) => {
    const state = observed.get(el);
    if (!state) return;
    document.getElementById(state.id)?.remove();
    if (state.mirror) {
      state.mirror.box.remove();
      state.mirror.tint.remove();
      el.style.removeProperty("background-color");
      el.style.removeProperty("background-image");
      mirrors.delete(el);
    }
    el.style.removeProperty("backdrop-filter");
    el.style.removeProperty("-webkit-backdrop-filter");
    el.style.removeProperty("--lg-specular-map");
    el.classList.remove("is-refracting");
    observed.delete(el);
  };

  const applyElement = (el: HTMLElement, mode: RefractionMode) => {
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 8 || h < 8) return;

    const cs = getComputedStyle(el);
    const rawRadius = Number.parseFloat(cs.borderTopLeftRadius) || 0;
    const radius = Math.min(rawRadius, w / 2, h / 2);

    const strength = Math.max(
      0,
      Math.min(2, readAttrNumber(el, "data-refract", 1) || 1),
    );
    const shortSide = Math.min(w, h);
    const bevelWidthFraction = readAttrNumber(el, "data-refract-bezel-width", 0);
    const defaultBezel =
      bevelWidthFraction > 0
        ? Math.max(5, Math.min(12, shortSide * bevelWidthFraction))
        : Math.max(5, Math.min(11, radius * 0.4 || 8));
    const bezel = Math.min(
      readAttrNumber(el, "data-refract-bezel", defaultBezel),
      shortSide * 0.28,
    );
    const bevelDepth = Math.max(
      0.01,
      Math.min(0.25, readAttrNumber(el, "data-refract-bezel-depth", 0.052)),
    );

    const isClear = el.classList.contains("arena-glass-clear");
    const blur = readAttrNumber(el, "data-refract-blur", isClear ? 0.5 : 14);
    const aberrationAttr = el.hasAttribute("data-refract-aberration")
      ? readAttrNumber(el, "data-refract-aberration", 0.14)
      : readAttrNumber(el, "data-refract-dispersion", 0.08);
    const aberration = Math.max(0, Math.min(0.6, aberrationAttr));
    const magnify = readAttrNumber(el, "data-refract-magnify", 0);
    const scale = Math.round(bezel * (0.68 + bevelDepth * 5.2) * strength);

    const area = w * h;
    // Use 3-channel Cauchy dispersion on focal controls/pills; fast single-pass refraction on large cards.
    const effectiveAberration = area >= 140_000 ? 0 : aberration;

    const key = [
      mode,
      w,
      h,
      radius,
      bezel.toFixed(1),
      bevelDepth.toFixed(3),
      scale,
      blur,
      magnify,
      effectiveAberration.toFixed(3),
    ].join("|");
    const prevState = observed.get(el);
    if (prevState && prevState.key === key) return;
    if (prevState && prevState.mode !== mode) {
      removeElement(el);
    }

    const needsDisplacement = mode !== "rim";
    const mapKey = [
      needsDisplacement ? "d" : "r",
      w,
      h,
      radius,
      bezel.toFixed(1),
      bevelDepth.toFixed(3),
      magnify,
    ].join("|");
    let maps = mapCache.get(mapKey);
    if (!maps) {
      maps = buildGlassMaps(w, h, radius, bezel, bevelDepth, magnify, needsDisplacement);
      if (mapCache.size > 32) mapCache.clear();
      mapCache.set(mapKey, maps);
    }
    const { displacementUrl, specularUrl } = maps;
    if (needsDisplacement && !displacementUrl) return;

    if (prevState?.id) {
      document.getElementById(prevState.id)?.remove();
    }

    if (mode === "rim") {
      const nextState: RefractionState = { key, id: "", mode };
      if (specularUrl) {
        el.style.setProperty("--lg-specular-map", `url("${specularUrl}")`);
      }
      el.classList.add("is-refracting");
      observed.set(el, nextState);
      return;
    }

    // Always mint a fresh unique id per map update to avoid Safari SVG filter caching.
    const id = `lg-refract-${++seq}`;

    const filter = document.createElementNS(SVG_NS, "filter");
    filter.setAttribute("id", id);
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", String(w));
    filter.setAttribute("height", String(h));
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const addNode = (tag: string, attrs: Record<string, string | number>) => {
      const n = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        n.setAttribute(k, String(v));
      }
      filter.appendChild(n);
      return n;
    };

    addNode("feImage", {
      href: displacementUrl,
      x: 0,
      y: 0,
      width: w,
      height: h,
      preserveAspectRatio: "none",
      result: "raw",
    });
    addNode("feGaussianBlur", {
      in: "raw",
      stdDeviation: Math.max(2.0, bezel * 0.28).toFixed(1),
      result: "map",
    });

    if (effectiveAberration > 0) {
      // liquidGL Cauchy dispersion: blue bends further than green and red at the bevel.
      const channels = [
        {
          c: "r",
          s: scale * Math.max(0.4, 1 - effectiveAberration * 0.55),
          m: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
        },
        {
          c: "g",
          s: scale,
          m: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
        },
        {
          c: "b",
          s: scale * (1 + effectiveAberration * 0.95),
          m: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
        },
      ];
      for (const ch of channels) {
        addNode("feDisplacementMap", {
          in: "SourceGraphic",
          in2: "map",
          scale: ch.s.toFixed(2),
          xChannelSelector: "R",
          yChannelSelector: "G",
          result: `d${ch.c}`,
        });
        addNode("feColorMatrix", {
          in: `d${ch.c}`,
          type: "matrix",
          values: ch.m,
          result: ch.c,
        });
      }
      addNode("feComposite", {
        in: "r",
        in2: "g",
        operator: "arithmetic",
        k1: 0,
        k2: 1,
        k3: 1,
        k4: 0,
        result: "rg",
      });
      addNode("feComposite", {
        in: "rg",
        in2: "b",
        operator: "arithmetic",
        k1: 0,
        k2: 1,
        k3: 1,
        k4: 0,
      });
    } else {
      addNode("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "map",
        scale,
        xChannelSelector: "R",
        yChannelSelector: "G",
      });
    }

    ensureDefs().appendChild(filter);

    const filterValue = `url(#${id}) blur(${blur}px) saturate(185%)`;
    const nextState: RefractionState = { key, id, mode };

    if (mode === "backdrop") {
      el.style.setProperty("backdrop-filter", filterValue);
      el.style.setProperty("-webkit-backdrop-filter", filterValue);
    } else {
      nextState.mirror =
        prevState && prevState.mode === "mirror" && prevState.mirror
          ? prevState.mirror
          : buildMirror(el);
      nextState.mirror.bend.style.filter = filterValue;
    }

    if (specularUrl) {
      el.style.setProperty("--lg-specular-map", `url("${specularUrl}")`);
    }

    el.classList.add("is-refracting");
    observed.set(el, nextState);
    if (mode === "mirror") {
      mirrors.add(el);
      startSync();
    }
  };

  const modeFor = (el: HTMLElement): RefractionMode | null => {
    if (reducedTransparency()) return null;
    if (el.getAttribute("data-refract") === "rim") return "rim";
    if (el.matches("button, a") && el.closest(".arena-surface-card, .arena-glass")) {
      return "rim";
    }
    if (supportsBackdropUrlFilter()) return "backdrop";
    if (sourceOf(el)) return "mirror";
    return null;
  };

  const resizeTimers = new Map<HTMLElement, number>();
  const ro =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          for (const entry of entries) {
            const target = entry.target as HTMLElement;
            const prevTimer = resizeTimers.get(target);
            if (prevTimer) window.clearTimeout(prevTimer);
            const timer = window.setTimeout(() => {
              resizeTimers.delete(target);
              if (!target.isConnected) return;
              const mode = modeFor(target);
              if (mode) applyElement(target, mode);
            }, 120);
            resizeTimers.set(target, timer);
          }
        })
      : null;

  const trackedElements = new Set<HTMLElement>();

  const flushQueue = () => {
    queueRafId = 0;
    let processed = 0;
    while (pendingQueue.length > 0 && processed < 3) {
      const next = pendingQueue.shift()!;
      if (next.el.isConnected) {
        applyElement(next.el, next.mode);
        processed++;
      }
    }
    if (pendingQueue.length > 0) {
      queueRafId = requestAnimationFrame(flushQueue);
    }
  };

  const refresh = () => {
    refreshScheduled = false;
    pendingQueue.length = 0;
    if (queueRafId) {
      cancelAnimationFrame(queueRafId);
      queueRafId = 0;
    }

    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-refract]"));
    const currentSet = new Set(els);

    trackedElements.forEach((el) => {
      if (!currentSet.has(el)) {
        removeElement(el);
        ro?.unobserve(el);
        trackedElements.delete(el);
      }
    });

    let anyActive = false;
    let immediate = 0;
    for (const el of els) {
      trackedElements.add(el);
      const mode = modeFor(el);
      if (mode) {
        anyActive = true;
        ro?.observe(el);
        // Apply first 3 elements (navbar + above-the-fold controls) immediately, stagger the rest smoothly.
        if (immediate < 3 || observed.has(el)) {
          applyElement(el, mode);
          immediate++;
        } else {
          pendingQueue.push({ el, mode });
        }
      } else {
        removeElement(el);
        ro?.unobserve(el);
      }
    }
    if (pendingQueue.length > 0 && !queueRafId) {
      queueRafId = requestAnimationFrame(flushQueue);
    }
    document.documentElement.classList.toggle("refraction-on", anyActive);
  };

  const scheduleRefresh = () => {
    if (refreshScheduled) return;
    refreshScheduled = true;
    queueMicrotask(refresh);
  };

  const mo =
    typeof MutationObserver === "function"
      ? new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            if (
              mutation.target instanceof HTMLElement &&
              (mutation.target.closest("svg[aria-hidden='true']") === svgRoot ||
                mutation.target.classList.contains("lg-refract-mirror") ||
                mutation.target.classList.contains("lg-refract-tint"))
            ) {
              continue;
            }
            if (mutation.type === "childList") {
              const relevant = Array.from(mutation.addedNodes)
                .concat(Array.from(mutation.removedNodes))
                .some(
                  (node) =>
                    node instanceof HTMLElement &&
                    node !== (svgRoot as unknown as HTMLElement) &&
                    !node.classList.contains("lg-refract-mirror") &&
                    !node.classList.contains("lg-refract-tint"),
                );
              if (relevant) {
                scheduleRefresh();
                return;
              }
            } else if (mutation.attributeName === "data-refract") {
              scheduleRefresh();
              return;
            }
          }
        })
      : null;

  refresh();
  mo?.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-refract"],
  });

  const rtQuery = window.matchMedia("(prefers-reduced-transparency: reduce)");
  const fcQuery = window.matchMedia("(forced-colors: active)");
  rtQuery.addEventListener?.("change", refresh);
  fcQuery.addEventListener?.("change", refresh);
  document.fonts?.ready?.then(refresh);

  return () => {
    mo?.disconnect();
    ro?.disconnect();
    resizeTimers.forEach((timer) => window.clearTimeout(timer));
    resizeTimers.clear();
    if (rafId) cancelAnimationFrame(rafId);
    if (queueRafId) cancelAnimationFrame(queueRafId);
    pendingQueue.length = 0;
    mapCache.clear();
    rtQuery.removeEventListener?.("change", refresh);
    fcQuery.removeEventListener?.("change", refresh);
    trackedElements.forEach((el) => removeElement(el));
    trackedElements.clear();
    mirrors.clear();
    svgRoot?.remove();
    document.documentElement.classList.remove("refraction-on");
  };
}
