export const NOTIFICATION_KINDS = ['deployment', 'mcp', 'draft', 'system'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export interface NotificationRecord {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  /** Set automatically the first time the notification is opened. */
  readAt: string | null;
  createdAt: string;
}

/** An unexpected error reported by the website (technical details only). */
export interface ErrorRecord {
  id: string;
  message: string;
  stack: string | null;
  page: string | null;
  createdAt: string;
}
