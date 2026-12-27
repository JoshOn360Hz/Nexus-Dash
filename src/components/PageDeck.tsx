import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

export function usePages(initial: string, pages: string[]) {
  const [page, setPage] = useState(initial);
  const [nearby, setNearby] = useState("");
  const [dragging, drag] = useState(false);
  const index = pages.indexOf(page);
  function show(next: string) {
    drag(false);
    if (next !== page) {
      setNearby(
        matchMedia("(prefers-reduced-motion: reduce)").matches ? "" : page,
      );
      setPage(next);
    }
  }
  function preview(direction: number) {
    drag(direction !== 0);
    if (direction) setNearby(pages[index + direction] || "");
  }
  useEffect(() => {
    if (!nearby || dragging) return;
    const timer = setTimeout(() => setNearby(""), 390);
    return () => clearTimeout(timer);
  }, [page, nearby, dragging]);
  return { page, nearby, dragging, show, preview };
}

type DeckProps = Pick<
  ReturnType<typeof usePages>,
  "page" | "nearby" | "dragging"
> & {
  pages: string[];
  background: string;
  children: (name: string, active: boolean) => ReactNode;
};

export function PageDeck({
  pages,
  page,
  nearby,
  dragging,
  background,
  children,
}: DeckProps) {
  const side = Math.sign(pages.indexOf(nearby) - pages.indexOf(page));
  return (
    <div className="pageDeck" data-dragging={dragging}>
      {[page, nearby].filter(Boolean).map((name) => {
        const active = name === page;
        const style = {
          "--side": active ? 0 : side,
          "--from": active && nearby ? -side : 0,
          "--wallpaper": name === "Home" ? background : undefined,
        } as CSSProperties;
        return (
          <div
            key={name}
            className="pagePane"
            data-name={name}
            inert={!active}
            style={style}
          >
            {children(name, active)}
          </div>
        );
      })}
    </div>
  );
}
