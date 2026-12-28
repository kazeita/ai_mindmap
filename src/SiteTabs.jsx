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
];

export const tabForPath = (path) =>
  TABS.find((t) => t.path !== "/" && (path === t.path || path.startsWith(`${t.path}/`)))?.id ?? "map";

export default function SiteTabs({ active, onNavigate }) {
  const inner = useRef(null);
  // On narrow screens the bar scrolls sideways; keep the current tab in view.
  useEffect(() => {
    inner.current?.querySelector(".is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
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
