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
