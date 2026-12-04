// Kind of order a project is (project.orderType). "project" is the default and
// is never labelled on a card — only the others are worth a note. There is no
// Ordertyp choice any more (owner 04.12): the kind of work is the order's
// articles, and «Resa» ("trip") is a switch when the order is created. Older
// projects keep service / installation / jour / garanti and still show it.
export const orderTypeNote = (project, t) =>
  project?.orderType && project.orderType !== "project"
    ? t(`projects.orderType.${project.orderType}`)
    : null;

// The two lines under an order's name in every order list (owner 04.12:
// list cards are always three lines): the start date — or, without one, the
// day it was created — and the place · the order type.
export const orderCardLines = (project, t, formatDate) => {
  const start = formatDate(project?.beginningDate);
  const created = formatDate(project?.createdAt);
  const line2 = start
    ? t("projects.startLabel", { date: start })
    : created
      ? t("common.createdLabel", { date: created })
      : "";
  const type = t(`projects.orderType.${project?.orderType || "project"}`);
  const line3 = [project?.location, type].filter(Boolean).join(" · ");
  return { line2, line3 };
};
