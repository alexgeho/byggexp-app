// A document status's colour: grey while it is a draft, accent once sent,
// green paid/accepted, red overdue/rejected — the same colours as the status
// Badge on the card (one status = one colour everywhere).
export const statusToneColors = (c) => ({
  draft: c.textMuted,
  sent: c.accent,
  ok: c.success,
  bad: c.danger,
});
