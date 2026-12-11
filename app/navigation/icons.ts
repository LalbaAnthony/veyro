import type { LucideIcon } from '@lucide/vue';
import { h } from 'vue';
import type { FunctionalComponent } from 'vue';

// Icons as DESIGN.md draws them: 22 px, 1.75 stroke on the 24 grid, round caps and joins (the
// Lucide defaults), hidden from assistive technologies since a label always goes with them. The
// attributes of the usage, such as a class, are passed on to the SVG element.

export function designIcon(icon: LucideIcon): FunctionalComponent {
  return (_props, { attrs }) => h(icon, { size: 22, strokeWidth: 1.75, 'aria-hidden': 'true', ...attrs });
}

// The Feed icon of DESIGN.md, the only one outside Lucide: a cover with its band.
export const FeedIcon: FunctionalComponent = (_props, { attrs }) =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      width: 22,
      height: 22,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.75,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      ...attrs,
    },
    [h('rect', { x: 5, y: 3, width: 14, height: 18, rx: 1 }), h('path', { d: 'M5 8.5h14' })],
  );
