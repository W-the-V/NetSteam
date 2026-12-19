import axe from "axe-core";

// Runs axe-core over the page (modals render outside the component, so the
// whole body by default) and returns a readable list of violations.
//
// Not checked here, because jsdom can't: color contrast (no layout or
// computed colors). That's checked in a real browser instead (BASELINE.md).
export async function axeViolations(context = document.body, { rules = {} } = {}) {
  const results = await axe.run(context, {
    rules: { "color-contrast": { enabled: false }, ...rules },
    resultTypes: ["violations"],
  });
  return results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`
  );
}

// Rules that only make sense for a whole page, not one component.
export const COMPONENT_ONLY = {
  region: { enabled: false },
  "landmark-one-main": { enabled: false },
  "page-has-heading-one": { enabled: false },
};
