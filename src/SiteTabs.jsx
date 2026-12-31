import { useEffect, useRef } from "react";
import "./site-tabs.css";
import { pageById } from "./seo/pages.js";

export const TABS = [
  { id: "map", path: "/", label: "Mindmap", title: pageById.map.title },
  { id: "draft", path: "/draft-board", label: "Draft Board", title: pageById.draft.title, badge: "New" },
  { id: "endless", path: "/endless-way", label: "Endless Way", title: pageById.endless.title },
  { id: "amber", path: "/amber-heart", label: "Amber Heart", title: pageById.amber.title },
  { id: "yoasobi", path: "/yoasobi", label: "YOASOBI", title: pageById.yoasobi.title },
  { id: "fib", path: "/fib-lab", label: "Fib Lab", title: pageById.fib.title, badge: "New" },
  { id: "calendar", path: "/calendar", label: "Calendar", title: pageById.calendar.title, badge: "New" },
  { id: "today", path: "/today", label: "Today", title: pageById.today.title, badge: "New" },
  { id: "ships", path: "/two-thousand-metres", label: "Warships", title: pageById.ships.title, badge: "New" },
  { id: "sakura-sekai", path: "/sakura-sekai", label: "Sakura Sekai", title: pageById["sakura-sekai"].title, badge: "New" },
  { id: "anime-guess", path: "/anime-guess", label: "Anime Guess", title: pageById["anime-guess"].title, badge: "New" },
  { id: "nomikai-serifu", path: "/nomikai-serifu", label: "飲み会の台詞", title: pageById["nomikai-serifu"].title, badge: "New" },
  { id: "boats", path: "/boat-lanes", label: "Boat Lanes", title: pageById.boats.title, badge: "New" },
  { id: "square-cup", path: "/square-cup", label: "Square Cup", title: pageById["square-cup"].title, badge: "New" },
];

export const tabForPath = (path) =>
  TABS.find((t) => t.path !== "/" && (path === t.path || path.startsWith(`${t.path}/`)))?.id ?? "map";

export default function SiteTabs({ active, onNavigate }) {
  const inner = useRef(null);
  // When the tabs don't fit, the bar scrolls sideways; keep the current tab in view.
  // Once the web font arrives the tabs get wider, so look again then.
  useEffect(() => {
    const show = () => inner.current?.querySelector(".is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    show();
    document.fonts?.ready.then(show);
  }, [active]);
  // The bar has no scrollbar, so a mouse wheel over it scrolls it sideways. Sideways
  // trackpad swipes already work; at either end the wheel scrolls the page as usual.
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = el.scrollWidth - el.clientWidth;
      const step = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1);
      const left = Math.max(0, Math.min(max, el.scrollLeft + step));
      if (Math.abs(left - el.scrollLeft) < 1) return;
      e.preventDefault();
      el.scrollLeft = left;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  return (
    <nav className="site-tabs" aria-label="Site sections">
      <div className="site-tabs-inner" ref={inner}>
        {TABS.map((tab) => (
          <a
            key={tab.id}
            href={tab.path}
            className={`site-tab${tab.id === active ? " is-active" : ""}`}
            aria-current={tab.id === active ? "page" : undefined}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate(tab);
            }}
          >
            {tab.label}
            {tab.badge && tab.id !== active && <span className="site-tab-badge">{tab.badge}</span>}
          </a>
        ))}
      </div>
    </nav>
  );
}
