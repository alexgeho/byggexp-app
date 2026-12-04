// Kind of order a project is (project.orderType). "project" is the default and
// is never labelled on a card — only the others are worth a note.
export const ORDER_TYPES = [
  "project",
  // Resa (owner 03.12): driving, not site work — on home one round button
  // starts and ends a GPS trip instead of Play and the camera. Second in the
  // list (owner 04.12).
  "trip",
  "service",
  "installation",
  "jour",
  "garanti",
];

export const orderTypeNote = (project, t) =>
  project?.orderType && project.orderType !== "project"
    ? t(`projects.orderType.${project.orderType}`)
    : null;
