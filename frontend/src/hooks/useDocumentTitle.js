import { useEffect } from "react";

export const APP_NAME = "NetSteam";

// A11: sets the tab title while the component is mounted (or while `title`
// is set) and restores the previous title afterwards.
export default function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    const previous = document.title;
    document.title = `${title} – ${APP_NAME}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
