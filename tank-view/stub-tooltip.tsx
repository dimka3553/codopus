// The app's tooltips bring much of the app's UI with them: the public tank draws the scene's parts with no tooltip at all.
import type { ReactElement } from "react";

export function SharedTooltipTrigger(props: { readonly label?: unknown; readonly render: ReactElement }) {
  return props.render;
}
