// What the scene takes from the app's shop parts, without the app's tooltips (and the app's UI they bring): the public tank
// never arranges decorations nor holds food, so these only need to draw.
import type { ReactElement } from "react";

export function ArtIcon(props: { readonly src: string | undefined; readonly className?: string }) {
  return (
    <span
      className={`tk-icon${props.className ? ` ${props.className}` : ""}`}
      style={{ maskImage: `url("${props.src}")`, WebkitMaskImage: `url("${props.src}")` }}
      aria-hidden="true"
    />
  );
}

export function Tip(props: { readonly label: string | undefined; readonly children: ReactElement }) {
  return props.children;
}
