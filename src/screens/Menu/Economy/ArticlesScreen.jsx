import React, { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import { articleService } from "../../../services/article.service";
import { EntityListScreen } from "../../../components/common/EntityListScreen/EntityListScreen";
import { ArticleListCard } from "../../../components/common/ArticleListCard/ArticleListCard";
import { getEntityId } from "../../../utils/entityId";

export default function ArticlesScreen() {
  const { t } = useTranslation();

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await articleService.getAll();
      setArticles(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load articles:", error);
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleDelete = useCallback(
    async (article) => {
      const id = getEntityId(article);
      try {
        await articleService.remove(id);
        setArticles((previous) =>
          previous.filter((item) => getEntityId(item) !== id),
        );
      } catch (error) {
        const status = error?.response?.status;
        const raw = error?.response?.data?.message ?? error?.message;
        const detail = Array.isArray(raw) ? raw.join(", ") : raw;
        console.error("Failed to delete article:", status, detail, error);
        Alert.alert(
          t("common.error"),
          `${t("articleForm.deleteFailed")}\n[${status ?? "?"}] ${detail ?? ""}`,
        );
      }
    },
    [t],
  );

  return (
    <EntityListScreen
      title={t("articleForm.title")}
      data={articles}
      loading={loading}
      keyExtractor={(article, index) =>
        getEntityId(article) || `article-${index}`
      }
      onDelete={handleDelete}
      emptyText={t("articleForm.emptyList")}
      addScreen="CreateArticle"
      renderCard={(article) => <ArticleListCard article={article} />}
    />
  );
}
