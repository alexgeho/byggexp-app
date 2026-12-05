import React, { useContext, useMemo, useState } from "react";
import { formatYmdTime } from "../../utils/dateLocale";
import { ScrollView, Text, View } from "react-native";
import { createStyles } from "./ToolActionSheet.styles";
import { useTheme } from "../../theme/ThemeContext";
import { useTranslation } from "react-i18next";
import AuthContext from "../../contexts/AuthContext";
import { toolService } from "../../services";
import { BottomSheet } from "../../components/common/BottomSheet/BottomSheet";
import { Badge } from "../../components/common/ui/Badge";
import { Loader } from "../../components/common/ui/Loader";
import { Button } from "../../components/common/ui/Button";
import { TOOL_STATUS_BADGE_KEYS } from "../../components/common/ToolListCard/ToolListCard";
import { useCardStyles } from "../../styles/cards";

const idOf = (v) => (v && typeof v === "object" ? v._id || v.id : v);

// Bottom sheet shown after scanning (or tapping) a tool: who holds it now,
// plus Take-over / Return / History. Writes go through the same hand-off
// endpoint the admin uses.
export default function ToolActionSheet({ visible, tool, onClose, onUpdated }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const cardStyles = useCardStyles();
  const { userId, user } = useContext(AuthContext);
  const myId = userId || user?._id || user?.id || null;
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const holderId = tool ? idOf(tool.currentHolderId) : null;
  const heldByMe = holderId && String(holderId) === String(myId);

  const holderText = useMemo(() => {
    if (heldByMe) return t("toolScan.heldByMe");
    if (holderId) return t("toolScan.heldByOther");
    return t("toolScan.inStock");
  }, [heldByMe, holderId, t]);

  if (!tool) return null;

  const run = async (payload) => {
    setBusy(true);
    try {
      const updated = await toolService.handoff(idOf(tool), payload);
      onUpdated?.(updated);
    } catch {
      /* surfaced elsewhere */
    } finally {
      setBusy(false);
    }
  };

  const loadHistory = async () => {
    if (history) {
      setHistory(null);
      return;
    }
    setLoadingHistory(true);
    try {
      setHistory(await toolService.history(idOf(tool)));
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={tool.name}>
      {/* Status, holder, place and code read as one block. */}
      <View style={styles.info}>
        <View style={styles.metaRow}>
          <Badge
            label={t(`tools.status.${tool.status}`, tool.status)}
            colors={
              cardStyles[TOOL_STATUS_BADGE_KEYS[tool.status]] ||
              cardStyles.cardBadgeAvailable
            }
          />
          <Text style={styles.holder}>{holderText}</Text>
        </View>

        {tool.location ? (
          <Text style={styles.location}>📍 {tool.location}</Text>
        ) : null}
        {tool.qrId ? <Text style={styles.qr}>{tool.qrId}</Text> : null}
      </View>

      <View style={styles.actions}>
        <Button
          style={styles.primaryBtn}
          loading={busy}
          title={heldByMe ? t("toolScan.return") : t("toolScan.takeOver")}
          onPress={() => run({ toUserId: heldByMe ? "" : myId })}
        />
        <Button
          variant="outline"
          style={styles.secondaryBtn}
          title={history ? t("toolScan.hideHistory") : t("toolScan.history")}
          onPress={loadHistory}
        />
      </View>

      {loadingHistory ? <Loader inline /> : null}
      {history ? (
        <ScrollView style={styles.historyBox}>
          {history.length === 0 ? (
            <Text style={styles.historyEmpty}>{t("toolScan.noHistory")}</Text>
          ) : (
            history.map((e, i) => (
              <View key={e._id || i} style={styles.historyItem}>
                <Text style={styles.historyType}>
                  {t(`toolScan.events.${e.type}`, e.type)}
                </Text>
                <Text style={styles.historyDate}>
                  {e.createdAt ? formatYmdTime(e.createdAt) : ""}
                  {e.note ? ` · ${e.note}` : ""}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      ) : null}

      <Button
        variant="outline"
        title={t("createProject.close")}
        onPress={onClose}
      />
    </BottomSheet>
  );
}
