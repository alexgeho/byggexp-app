import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";

// Straight from the module: the services barrel doesn't re-export this one,
// so importing it from there handed back `undefined` and every load threw —
// the sheet said "no articles" however many the company had.
import { articleService } from "../../../services/article.service";
import { PickerSheet } from "../../../components/common/PickerSheet/PickerSheet";
import { ArticleListCard } from "../../../components/common/ArticleListCard/ArticleListCard";

const keyOf = (article) =>
  article._id || article.id || article.articleNumber || article.name;

const searchOf = (article) => [
  article.articleNumber,
  article.name,
  article.nameEnglish,
];

// Pick an article from the company catalogue onto an invoice/offer row — the
// same list the web form offers in its row dropdown. Picking fills the row's
// article number, name, price, unit and VAT rate; new articles are created on
// the Articles screen, as on the web. A material order passes `filter` (only
// grossist articles), `fetchArticles(query)` (server search, the worker can't
// read the whole register) and `showPrice={false}` — the worker orders, not
// prices.
export default function ArticlePickerModal({
  visible,
  onClose,
  onSelect,
  filter,
  fetchArticles,
  showPrice = true,
  priceKey = "priceExclMoms",
}) {
  const { t } = useTranslation();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Latest search function (it closes over the order's supplier).
  const fetchRef = useRef(fetchArticles);
  fetchRef.current = fetchArticles;

  const load = useCallback(async (query = "") => {
    setLoading(true);
    try {
      const data = fetchRef.current
        ? await fetchRef.current(query)
        : await articleService.getAll();
      setArticles(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load articles:", error);
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setSearch("");
      load();
    }
  }, [visible, load]);

  // Server search: ask again as the worker types (results are capped at 50,
  // so filtering only what came back would miss articles).
  useEffect(() => {
    if (!visible || !fetchArticles) return undefined;
    const timer = setTimeout(() => load(search.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const active = useMemo(
    () =>
      articles.filter((article) =>
        filter ? filter(article) : article?.active !== false,
      ),
    [articles, filter],
  );

  // THE picker sheet (owner 05.12: one picker, like the client picker): the
  // shared search field and the Artiklar card. Server search (`fetchArticles`)
  // keeps the field always on and asks again as the worker types.
  return (
    <PickerSheet
      visible={visible}
      onClose={onClose}
      title={t("billing.selectArticle")}
      items={active}
      keyOf={keyOf}
      searchOf={searchOf}
      searchPlaceholder={t("billing.searchArticle")}
      onSearch={fetchArticles ? setSearch : undefined}
      emptyText={t("billing.noArticles")}
      loading={loading}
      renderRow={(article) => (
        <ArticleListCard
          article={article}
          showPrice={showPrice}
          priceKey={priceKey}
          onPress={() => onSelect(article)}
        />
      )}
    />
  );
}
