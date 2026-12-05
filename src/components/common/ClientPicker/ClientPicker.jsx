import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useTranslation } from "react-i18next";

import { clientService } from "../../../services";
import { clientDisplayName } from "../../../utils/clientName";
import { formatDateOrNull } from "../../../utils/dateLocale";
import { useTheme } from "../../../theme/ThemeContext";
import { useCardStyles } from "../../../styles/cards";
import { createStyles } from "../../../screens/Menu/Economy/billingForm.styles";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { ListCard } from "../ListCard/ListCard";
import { PickerList, PickerTopRow } from "../PickerSheet/PickerSheet";
import { ChoiceChips } from "../ui";

const idOf = (client) => String(client?._id || client?.id || "");

const searchOf = (client) => [
  clientDisplayName(client),
  client.customerNumber,
  client.email,
  client.phone,
];

// THE client card: the same one in Kunder and in the client picker.
export function ClientListCard({ client, onPress, selected }) {
  const { t } = useTranslation();
  const cardStyles = useCardStyles();
  const isPrivate = (client.clientType || "company") === "private";
  const created = formatDateOrNull(client.createdAt);
  return (
    <ListCard
      title={clientDisplayName(client) || t("common.noName")}
      onPress={onPress}
      selected={selected}
      badgeLabel={t(isPrivate ? "clients.private" : "clients.company")}
      badgeStyle={
        isPrivate ? cardStyles.cardBadgeOccupied : cardStyles.cardBadgeAvailable
      }
      line2={created ? t("common.createdLabel", { date: created }) : ""}
      line3={[client.customerNumber, client.email, client.phone]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

const NEW_CLIENT = {
  clientType: "company",
  companyName: "",
  orgNumber: "",
  vatNumber: "",
  contactPerson: "",
  firstName: "",
  lastName: "",
  personalNumber: "",
  email: "",
  phone: "",
  address: "",
  postalCode: "",
  city: "",
};

// THE client picker of the app (owner 05.12: one picker, the same as orders,
// people and tools): a sheet with the shared PickerList (search once the
// list is long) and the Kunder card. «＋ Ny kund» on top opens the short new-
// client form in the same sheet; saving picks the new client.
export function ClientPicker({ visible, onClose, onSelect, selectedId }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(NEW_CLIENT);

  const isCompany = form.clientType === "company";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await clientService.getAll();
      setClients(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load clients:", error);
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setCreating(false);
      setForm(NEW_CLIENT);
      load();
    }
  }, [visible, load]);

  const setField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const buildPayload = () => {
    const base = {
      clientType: form.clientType,
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      postalCode: form.postalCode.trim(),
      city: form.city.trim(),
    };
    if (isCompany) {
      return {
        ...base,
        companyName: form.companyName.trim(),
        orgNumber: form.orgNumber.trim(),
        vatNumber: form.vatNumber.trim(),
        contactPerson: form.contactPerson.trim(),
      };
    }
    const fullName = `${form.firstName} ${form.lastName}`.trim();
    return {
      ...base,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      personalNumber: form.personalNumber.trim(),
      companyName: fullName, // downstream offer/invoice display the customer name
    };
  };

  const saveNewClient = async () => {
    if (isCompany && !form.companyName.trim()) {
      Alert.alert(
        t("billing.clientNameRequiredTitle"),
        t("billing.clientNameRequired"),
      );
      return;
    }
    if (!isCompany && (!form.firstName.trim() || !form.lastName.trim())) {
      Alert.alert(
        t("billing.clientNameRequiredTitle"),
        t("billing.privateNameRequired"),
      );
      return;
    }
    try {
      setSaving(true);
      const created = await clientService.create(buildPayload());
      onSelect(created);
    } catch (error) {
      console.error("Failed to create client:", error);
      Alert.alert(t("billing.saveFailedTitle"), t("billing.clientSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, keyboardType) => (
    <View style={[styles.field, { marginBottom: 10 }]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={form[key]}
        onChangeText={(text) => setField(key, text)}
        keyboardType={keyboardType}
        autoCapitalize={key === "email" ? "none" : "sentences"}
      />
    </View>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={creating ? t("billing.newClient") : t("billing.selectClient")}
    >
      {creating ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text style={[styles.label, { marginBottom: 6 }]}>
            {t("billing.clientType")}
          </Text>
          <View style={{ marginBottom: 12 }}>
            {/* Same control as the Ny klient form (owner 05.12). */}
            <ChoiceChips
              values={["company", "private"]}
              value={form.clientType}
              onChange={(value) => setField("clientType", value)}
              format={(v) =>
                v === "company"
                  ? t("billing.typeCompany")
                  : t("billing.typePrivate")
              }
            />
          </View>

          {isCompany ? (
            <>
              {field("companyName", `${t("billing.companyNameField")} *`)}
              {field("orgNumber", t("billing.orgNumber"))}
              {field("vatNumber", t("billing.vatNumber"))}
              {field("contactPerson", t("billing.contactPerson"))}
            </>
          ) : (
            <View style={styles.two}>
              <View style={styles.half}>
                {field("firstName", `${t("billing.firstName")} *`)}
              </View>
              <View style={styles.half}>
                {field("lastName", `${t("billing.lastName")} *`)}
              </View>
            </View>
          )}
          {!isCompany && field("personalNumber", t("billing.personalNumber"))}

          {field("email", t("billing.email"), "email-address")}
          {field("phone", t("billing.phone"), "phone-pad")}
          {field("address", t("billing.address"))}
          <View style={styles.two}>
            <View style={styles.half}>
              {field("postalCode", t("billing.postalCode"))}
            </View>
            <View style={styles.half}>{field("city", t("billing.city"))}</View>
          </View>

          <View
            style={[
              styles.actions,
              {
                position: "relative",
                backgroundColor: "transparent",
                borderTopWidth: 0,
                paddingHorizontal: 0,
                paddingBottom: 8,
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost]}
              onPress={() => setCreating(false)}
            >
              <Text style={[styles.btnText, styles.btnTextGhost]}>
                {t("common.cancel")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.btn,
                styles.btnPrimary,
                saving && styles.btnDisabled,
              ]}
              onPress={saveNewClient}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.btnText, styles.btnTextPrimary]}>
                  {t("billing.saveClient")}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <PickerList
          items={clients}
          keyOf={idOf}
          searchOf={searchOf}
          searchPlaceholder={t("billing.searchClient")}
          emptyText={t("billing.noClients")}
          loading={loading}
          resetKey={visible}
          extraData={selectedId}
          topRow={
            <PickerTopRow
              label={`＋ ${t("billing.newClient")}`}
              onPress={() => setCreating(true)}
            />
          }
          renderRow={(client) => (
            <ClientListCard
              client={client}
              selected={
                Boolean(selectedId) && idOf(client) === String(selectedId)
              }
              onPress={() => onSelect(client)}
            />
          )}
        />
      )}
    </BottomSheet>
  );
}

export default ClientPicker;
