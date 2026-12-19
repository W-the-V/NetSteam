export const ACCOUNT_MENU_ID = "account-menu";
export const ABOUT_MENU_ID = "about-menu";

// Keyboard behavior shared by the header menus (A2): Escape closes the menu
// and returns focus to its button; tabbing out of the menu closes it.
export function menuHandlers({ triggerRef, onClose, onEscape }) {
  return {
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onEscape();
      }
    },
    onBlur: (e) => {
      const next = e.relatedTarget;
      if (!next) return; // Focus went nowhere (e.g. a click on the page); pointerdown handles that.
      if (e.currentTarget.contains(next) || triggerRef?.current === next) return;
      onClose();
    },
  };
}
