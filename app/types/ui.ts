import type { Component } from 'vue';

export interface PrimaryButtonProps {
  // A link to another site, opened in a new tab, rather than a button.
  readonly href?: string | undefined;
  readonly disabled?: boolean | undefined;
}

export interface ActionButtonProps {
  readonly label: string;
  readonly icon: Component;
  // Set for a toggle such as Favorite: aria-pressed, and the icon filled while pressed.
  readonly pressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  // A link to another site, opened in a new tab, rather than a button.
  readonly href?: string | undefined;
  // A link to a page of the app, rather than a button.
  readonly to?: string | undefined;
}

// `cover`: inside the cover, on mobile; `shell`: beside the cover, on the near-black, on desktop.
export type StepButtonVariant = 'cover' | 'shell';

export interface StepButtonProps {
  // Accessible name: the button shows only its icon.
  readonly label: string;
  readonly icon: Component;
  readonly variant: StepButtonVariant;
  readonly disabled?: boolean | undefined;
}

export interface NoticeBarProps {
  // Label of the Close button; without it, the notice cannot be dismissed.
  readonly closeLabel?: string | undefined;
}
