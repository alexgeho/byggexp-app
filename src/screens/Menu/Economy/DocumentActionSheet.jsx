import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";

import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { useTheme } from "../../../theme/ThemeContext";

const DANGER = "#E5484D";

// The action sheet of an invoice/offer (customer or supplier): a list of
// action rows, plus the credit flow — "Kreditera hela / delvis" and the
// amount field for a partial credit. Screens pass only their rows.
//
// A row: { key, icon, label, onPress, iconColor?, danger?, opens? }.
// `opens: "credit"` shows the full/partial choice, `opens: "partial"` the
// amount field, instead of calling onPress.
export default function DocumentActionSheet({
  visible,
  onClose,
  busy,
  actions,
  onCreditFull,
  onCreditPartial,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // "list" | "credit" (full or partial) | "partial" (the amount field).
  const [step, setStep] = useState("list");
  const [amount, setAmount] = useState("");

  // Every opening starts on the action list with an empty amount.
  useEffect(() => {
    if (!visible) {
      setStep("list");
      setAmount("");
    }
  }, [visible]);

  const creditRows = [
    {
      key: "creditFull",
      icon: "rotate-ccw",
      label: t("supplierInvoices.creditFull"),
      onPress: onCreditFull,
    },
    {
      key: "creditPartly",
      icon: "divide-circle",
      label: t("supplierInvoices.creditPartly"),
      opens: "partial",
    },
  ];

  const renderRow = (row) => (
    <TouchableOpacity
      key={row.key}
      style={styles.row}
      onPress={row.opens ? () => setStep(row.opens) : row.onPress}
      activeOpacity={0.8}
    >
      <Icon
        name={row.icon}
        size={20}
        color={row.iconColor || (row.danger ? DANGER : theme.colors.primary)}
      />
      <Text style={[styles.rowText, row.danger && styles.rowDanger]}>
        {row.label}
      </Text>
    </TouchableOpacity>
  );

  let body;
  if (busy) {
    body = (
      <ActivityIndicator color={theme.colors.primary} style={styles.busy} />
    );
  } else if (step === "partial") {
    body = (
      <>
        <TextInput
          style={styles.amountInput}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder={t("supplierInvoices.amountExclVat")}
          placeholderTextColor={theme.content.placeholder}
          autoFocus
        />
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            onCreditPartial(Number(String(amount).replace(",", ".")) || 0)
          }
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>
            {t("economy.creditInvoice")}
          </Text>
        </TouchableOpacity>
      </>
    );
  } else {
    // Rows sit flush; the sheet's gap is for blocks, not list rows.
    body = (
      <View>
        {(step === "credit" ? creditRows : actions.filter(Boolean)).map(
          renderRow,
        )}
      </View>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={
        !busy && step === "partial"
          ? t("supplierInvoices.creditPartly")
          : undefined
      }
    >
      {body}
    </BottomSheet>
  );
}

const createStyles = (theme) => {
  const c = theme.content;
  return StyleSheet.create({
    busy: { marginVertical: 18 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 15,
    },
    rowText: {
      fontSize: 16,
      fontFamily: theme.text.fontFamily.medium,
      color: c.textPrimary,
    },
    rowDanger: { color: DANGER },
    amountInput: {
      backgroundColor: c.inputSurface,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 17,
      color: c.textPrimary,
    },
    primaryBtn: {
      backgroundColor: theme.colors.primary,
      borderRadius: 999,
      paddingVertical: 15,
      alignItems: "center",
    },
    primaryBtnText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontFamily: theme.text.fontFamily.semiBold,
    },
  });
};
