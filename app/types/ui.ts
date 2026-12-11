import type { Component } from 'vue';

// `cover`: drawn on the cover; `shell`: drawn on the near-black.
export type ButtonSurface = 'cover' | 'shell';

export interface PrimaryButtonProps {
  // A link to another site, opened in a new tab, rather than a button.
  readonly href?: string | undefined;
  readonly disabled?: boolean | undefined;
  // `cover` by default.
  readonly surface?: ButtonSurface | undefined;
  // `button` by default; `submit` for the primary action of a form.
  readonly type?: 'button' | 'submit' | undefined;
}

export interface OutlineButtonProps {
  readonly disabled?: boolean | undefined;
  // `button` by default.
  readonly type?: 'button' | 'submit' | undefined;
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

// The confirmation of a destructive action (DESIGN.md, "Confirmation dialog").
export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message: string;
  readonly cancelLabel: string;
  readonly confirmLabel: string;
}

// The header of a page with a visible title, and its page buttons in the default slot.
export interface PageHeaderProps {
  readonly title: string;
}
