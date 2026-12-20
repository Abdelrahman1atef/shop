import { useEffect, useRef, useState } from "react";
import { Minus, Plus, MapPin, Check } from "lucide-react";
import type { Point } from "../../domain/delivery";
import { Dialog } from "./AppDialog";
import { useLocale } from "../../../core/i18n/index";
import "../styles/map.css";

// Web Mercator in CSS pixels. The pin stays at the viewport centre during a drag.
function pixel(p: Point, scale: number) {
  const lat =
    (Math.min(85.05112878, Math.max(-85.05112878, p.latitude)) * Math.PI) / 180;
  return {
    x: ((p.longitude + 180) * scale) / 360,
    y: ((1 - Math.asinh(Math.tan(lat)) / Math.PI) * scale) / 2,
  };
}
function point(x: number, y: number, scale: number): Point {
  return {
    longitude: ((((x / scale) % 1) + 1) % 1) * 360 - 180,
    latitude:
      (Math.atan(
        Math.sinh(Math.PI * (1 - 2 * Math.min(1, Math.max(0, y / scale)))),
      ) *
        180) /
      Math.PI,
  };
}
export function MapPicker({
  initial,
  zoom: level,
  close,
  choose,
}: {
  initial: Point;
  zoom: number;
  close: () => void;
  choose: (center: Point) => void;
}) {
  const { t } = useLocale();
  const [center, move] = useState(initial);
  const [zoom, setZoom] = useState(level);
  const [retry, reload] = useState(0);
  const [error, fail] = useState(false);
  const [size, resize] = useState({ w: 0, h: 0 });
  const view = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    origin: Point;
    moved: boolean;
  } | null>(null);
  useEffect(() => {
    const node = view.current!;
    const measure = () => resize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const n = 2 ** zoom,
    scale = n * 256;
  const { x, y } = pixel(center, scale);
  const start = x - size.w / 2,
    top = y - size.h / 2;
  const tiles = [];
  if (size.w && size.h) {
    for (
      let j = Math.max(0, Math.floor(top / 256));
      j < Math.min(n, Math.ceil((top + size.h) / 256));
      j++
    ) {
      for (
        let i = Math.floor(start / 256);
        i < Math.ceil((start + size.w) / 256);
        i++
      ) {
        const url =
          "https://tile.openstreetmap.org/" +
          zoom +
          "/" +
          (((i % n) + n) % n) +
          "/" +
          j +
          ".png";
        tiles.push(
          <img
            alt=""
            key={url + "-" + retry}
            width={256}
            height={256}
            src={url}
            draggable={false}
            onError={() => fail(true)}
            style={{
              insetInlineStart: Math.round(i * 256 - start),
              insetBlockStart: Math.round(j * 256 - top),
            }}
          />,
        );
      }
    }
  }
  const chosen = {
    latitude: +center.latitude.toFixed(6),
    longitude: +center.longitude.toFixed(6),
  };
  const controls = {
    ArrowUp: [0, -40],
    ArrowDown: [0, 40],
    ArrowLeft: [-40, 0],
    ArrowRight: [40, 0],
  };
  return (
    <Dialog title={t("Pick on map")} close={close}>
      <small>
        {t("Tap to place the pin, drag the map or use the arrow keys.")}
      </small>
      <div className="geo-frame" dir="ltr">
        <div
          ref={view}
          className="geo-map"
          tabIndex={0}
          role="application"
          aria-label={t("Location map")}
          onKeyDown={(e) => {
            if (Object.hasOwn(controls, e.key)) {
              e.preventDefault();
              const [dx, dy] = controls[e.key as keyof typeof controls];
              move(point(x + dx, y + dy, scale));
            }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              origin: center,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            const dx = d.x - e.clientX,
              dy = d.y - e.clientY;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            d.moved = true;
            const p = pixel(d.origin, scale);
            move(point(p.x + dx, p.y + dy, scale));
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            if (!d.moved) {
              const rect = e.currentTarget.getBoundingClientRect();
              move(
                point(
                  start + e.clientX - rect.x,
                  top + e.clientY - rect.y,
                  scale,
                ),
              );
            }
            drag.current = null;
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          {tiles}
          <MapPin className="geo-pin" size={39} fill="currentColor" />
        </div>
        <div className="geo-zoom">
          <button
            className="icon"
            aria-label={t("Zoom in")}
            disabled={zoom >= 19}
            onClick={() => setZoom(zoom + 1)}
          >
            <Plus size={20} />
          </button>
          <button
            className="icon"
            aria-label={t("Zoom out")}
            disabled={zoom <= 2}
            onClick={() => setZoom(zoom - 1)}
          >
            <Minus size={20} />
          </button>
        </div>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener"
        >
          © OpenStreetMap contributors
        </a>
      </div>
      {error && (
        <div className="warning between" role="alert">
          {t("Map tiles unavailable. Use the address fields or GPS.")}
          <button
            className="text-link"
            onClick={() => {
              reload(retry + 1);
              fail(false);
            }}
          >
            {t("Retry")}
          </button>
        </div>
      )}
      <div className="between geo-confirm">
        <bdi dir="ltr">
          {chosen.latitude}, {chosen.longitude}
        </bdi>
        <button className="primary" onClick={() => choose(chosen)}>
          <Check size={18} />
          {t("Use this pin")}
        </button>
      </div>
    </Dialog>
  );
}
