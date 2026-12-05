import React from "react";
import { useTranslation } from "react-i18next";

import { ListCard } from "../ListCard/ListCard";
import { formatMoney } from "../../../utils/format";

// THE article card: the same one in «Artiklar» and in the article picker
// (owner 05.12: one component per kind). `showPrice={false}` for a worker's
// material order — the worker orders, he doesn't price; `priceKey` picks the
// price field (sales price by default).
export function ArticleListCard({
  article,
  onPress,
  showPrice = true,
  priceKey = "priceExclMoms",
}) {
  const { t } = useTranslation();
  const unit = article.unit || "st";
  const price = article[priceKey];
  return (
    <ListCard
      title={article.name || article.articleNumber || t("common.noName")}
      onPress={onPress}
      line2={
        showPrice
          ? price != null
            ? `${formatMoney(price)} / ${unit}`
            : ""
          : article.articleNumber
      }
      line3={[
        showPrice && article.articleNumber,
        unit,
        showPrice && `${article.momsPercent ?? 25}%`,
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

export default ArticleListCard;
