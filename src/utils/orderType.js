// Kind of order a project is (project.orderType). "project" is the default and
// is never labelled on a card — only the others are worth a note. There is no
// Ordertyp choice any more (owner 04.12): the kind of work is the order's
// articles, and «Resa» ("trip") is a switch when the order is created. Older
// projects keep service / installation / jour / garanti and still show it.
export const orderTypeNote = (project, t) =>
  project?.orderType && project.orderType !== "project"
    ? t(`projects.orderType.${project.orderType}`)
    : null;
