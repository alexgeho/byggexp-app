import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, Alert, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { invoiceService } from "../../../services";
import AuthContext from "../../../contexts/AuthContext";
import { useFeedback } from "../../../contexts/FeedbackContext";
import { getDateLocale, formatDisplayDate } from "../../../utils/dateLocale";
import {
  computeTotals,
  deriveSettlement,
  formatMoney,
  toIsoDate,
  addDaysIso,
  emptyLineItem,
  isHourRow,
  DEDUCTION_KEYS,
} from "../../../utils/billingTotals";
import { createStyles, PRIMARY } from "./billingForm.styles";
import { downloadAndShareDocument } from "../../../utils/documentPreview";
import { clientDisplayName } from "../../../utils/clientName";
import { API_BASE_URL } from "../../../config/env";
import { useTheme } from "../../../theme/ThemeContext";
import LineItemsEditor from "./LineItemsEditor";
import ClientPickerModal from "./ClientPickerModal";
import { ProjectPicker } from "../../../components/common/ProjectPicker/ProjectPicker";
import {
  FieldCard,
  FieldRow,
} from "../../../components/common/FieldRow/FieldRow";
import {
  Button,
  ChoiceChips,
  FormFooter,
  FormHeader,
  FormScreen,
} from "../../../components/common/ui";

const DEFAULT_TERMS_DAYS = 20;

export default function CreateInvoiceScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  // A draft opened from the list arrives whole, so the form fills itself in
  // and saving updates it instead of writing a second invoice. Maria could
  // only look at a draft before — never correct one.
  const editingInvoice = route.params?.invoice || null;
  const editingId = editingInvoice?._id || editingInvoice?.id || null;
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { t } = useTranslation();
  const { showSuccess } = useFeedback();
  const { user } = useContext(AuthContext);

  const [client, setClient] = useState(null);
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [dueDate, setDueDate] = useState(
    addDaysIso(toIsoDate(new Date()), DEFAULT_TERMS_DAYS),
  );
  const [items, setItems] = useState([emptyLineItem()]);
  const [rotEnabled, setRotEnabled] = useState(false);
  const [rotLaborAmount, setRotLaborAmount] = useState("");
  // ROT / RUT / grön teknik — which skattereduktion the rot* fields carry.
  const [deductionType, setDeductionType] = useState("rot");
  // Skatteverket needs the buyer's personnummer and the property designation on
  // a ROT invoice — without them the deduction can't be claimed.
  const [rotPersonalNumber, setRotPersonalNumber] = useState("");
  const [rotProperty, setRotProperty] = useState("");
  // Byggmoms (reverse charge): carried from the client, like the admin form.
  const [reverseVAT, setReverseVAT] = useState(false);
  // References printed on the invoice: ours defaults to the person issuing it,
  // yours to the client's contact person.
  const [ourReference, setOurReference] = useState(() => user?.name || "");
  const [yourReference, setYourReference] = useState("");
  // Optional link to a project — makes the invoice roll up into that project's
  // economy ("Fakturerat"). null = not linked.
  const [project, setProject] = useState(null);
  // Order reference (littera). Auto-filled from the chosen project, editable.
  const [orderReference, setOrderReference] = useState("");
  // Payment terms in days: prefilled from the client, and editing it moves the
  // due date with it — the same pair the web form keeps in step.
  const [paymentTerms, setPaymentTerms] = useState(String(DEFAULT_TERMS_DAYS));

  const [clientPickerVisible, setClientPickerVisible] = useState(false);
  const isPrivateClient = client?.clientType === "private";
  const [projectPickerVisible, setProjectPickerVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  // Guard against a double-tap: `saving` is state, so a second tap fires before
  // React re-renders the disabled button and creates a second document. A ref
  // blocks the re-entrant call synchronously (same fix the admin forms use).
  const submittingRef = useRef(false);

  // Fill the form from the invoice we were handed. The stored document is flat
  // (it keeps the customer's details, not a client reference), so the client
  // object is rebuilt from those fields — enough for ROT, byggmoms and the
  // addresses to come back exactly as they were saved.
  useEffect(
    function prefillFromInvoice() {
      if (!editingInvoice) return;
      setClient({
        clientType: editingInvoice.rotEnabled ? "private" : "company",
        companyName: editingInvoice.companyName || "",
        customerNumber: editingInvoice.customerNumber || "",
        vatNumber: editingInvoice.vatNumber || "",
        address: editingInvoice.address || "",
        postalCode: editingInvoice.postalCode || "",
        city: editingInvoice.city || "",
        phone: editingInvoice.phone || "",
        email: editingInvoice.email || "",
        contactPerson: editingInvoice.representative || "",
        reverseVAT: String(editingInvoice.reverseVAT) === "true",
      });
      setCompanyName(editingInvoice.companyName || "");
      setEmail(editingInvoice.email || "");
      if (editingInvoice.dueDate) setDueDate(editingInvoice.dueDate);
      if (editingInvoice.paymentTerms) {
        setPaymentTerms(String(editingInvoice.paymentTerms));
      }
      setItems(
        Array.isArray(editingInvoice.items) && editingInvoice.items.length
          ? editingInvoice.items.map((item) => ({
              ...emptyLineItem(),
              ...item,
            }))
          : [emptyLineItem()],
      );
      setReverseVAT(String(editingInvoice.reverseVAT) === "true");
      setRotEnabled(Boolean(editingInvoice.rotEnabled));
      setDeductionType(
        DEDUCTION_KEYS.includes(editingInvoice.deductionType)
          ? editingInvoice.deductionType
          : "rot",
      );
      setRotLaborAmount(
        editingInvoice.rotLaborAmount
          ? String(editingInvoice.rotLaborAmount)
          : "",
      );
      setRotPersonalNumber(editingInvoice.rotPersonalNumber || "");
      setRotProperty(editingInvoice.rotProperty || "");
      setOurReference(editingInvoice.ourReference || "");
      setYourReference(editingInvoice.yourReference || "");
      setOrderReference(editingInvoice.orderReference || "");
      if (editingInvoice.projectId) {
        setProject({
          _id: editingInvoice.projectId,
          name: editingInvoice.projectName || "",
        });
      }
    },
    [editingInvoice],
  );

  const locale = getDateLocale();
  const totals = useMemo(
    () => computeTotals(items, { reverseVAT }),
    [items, reverseVAT],
  );
  const settlement = useMemo(
    () =>
      deriveSettlement(totals.total, {
        rotEnabled: isPrivateClient && rotEnabled,
        rotLaborAmount: Number(String(rotLaborAmount).replace(",", ".")) || 0,
        deductionType,
      }),
    [totals.total, rotEnabled, rotLaborAmount, isPrivateClient, deductionType],
  );

  const onSelectClient = (picked) => {
    setClient(picked);
    // Same carry-over the admin InvoiceForm does when a client is picked.
    setReverseVAT(Boolean(picked?.reverseVAT));
    setYourReference((prev) => picked?.contactPerson || prev);
    // ROT is a deduction on a private person's labour cost — a company customer
    // can't have it. Same rule the admin InvoiceForm applies: switching to a
    // company clears the flag so a stale toggle can't ride along.
    if (picked?.clientType !== "private") {
      setRotEnabled(false);
      setRotLaborAmount("");
      setRotPersonalNumber("");
      setRotProperty("");
    }
    setCompanyName(clientDisplayName(picked));
    setEmail(picked.email || "");
    const termDays = Number(picked.paymentTerms) || DEFAULT_TERMS_DAYS;
    setPaymentTerms(String(termDays));
    setDueDate(addDaysIso(toIsoDate(new Date()), termDays));
    // Repeat invoices to this client carry the agreed labour article and the
    // agreed hourly rate onto the labour rows, exactly as the web form does.
    const labourArticle = String(picked?.labourArticleNumber || "").trim();
    const hourlyRate = Number(picked?.hourlyRate) || 0;
    if (labourArticle || hourlyRate) {
      setItems((prev) =>
        prev.map((item) => {
          if (!isHourRow(item)) return item;
          const next = { ...item };
          if (labourArticle && !String(item.articleNumber || "").trim()) {
            next.articleNumber = labourArticle;
          }
          if (hourlyRate && !(Number(item.price) > 0)) {
            next.price = hourlyRate;
          }
          return next;
        }),
      );
    }
    setClientPickerVisible(false);
  };

  // Typing "tim" into a row's unit drops the client's agreed hourly rate into
  // its price — unless the row already has one.
  const onRowUnitChange = (index, unit) => {
    const rate = Number(client?.hourlyRate) || 0;
    if (!rate || !isHourRow({ unit })) return;
    setItems((prev) =>
      prev.map((item, i) =>
        i === index && !(Number(item.price) > 0)
          ? { ...item, price: rate }
          : item,
      ),
    );
  };

  // Payment terms drive the due date: N days from today, like the web form.
  const onChangePaymentTerms = (value) => {
    setPaymentTerms(value);
    const days = Number(String(value).replace(/[^0-9]/g, ""));
    if (Number.isFinite(days) && days > 0) {
      setDueDate(addDaysIso(toIsoDate(new Date()), days));
    }
  };

  // Mirrors the admin InvoiceForm: selecting a project drops its name into the
  // first line's description (only when empty) and its order reference (littera)
  // into Orderreferens (only when empty). null clears the link.
  const onSelectProject = (picked) => {
    setProjectPickerVisible(false);
    setProject(picked);
    if (!picked) return;
    if (picked.littera && !orderReference.trim()) {
      setOrderReference(String(picked.littera));
    }
    if (picked.name) {
      setItems((prev) => {
        const next = prev.length ? [...prev] : [emptyLineItem()];
        if (!String(next[0].description || "").trim()) {
          next[0] = { ...next[0], description: picked.name };
        }
        return next;
      });
    }
  };

  const buildPayload = () => ({
    companyName: companyName.trim(),
    customerNumber: client?.customerNumber || "",
    vatNumber: client?.vatNumber || "",
    address: client?.address || "",
    // The PDF prints one line under the street: postcode, town, country. The
    // web packs all three into `postalCode` (the template never reads `city`),
    // so an app-made invoice used to show the postcode with no town.
    postalCode: [client?.postalCode, client?.city, client?.country]
      .filter(Boolean)
      .join(" "),
    phone: client?.phone || "",
    email: email.trim(),
    date: toIsoDate(new Date()),
    dueDate,
    city: client?.city || "",
    deliveryDate: toIsoDate(new Date()),
    status: "draft",
    // The backend stores reverseVAT as a string, like the admin form sends it.
    reverseVAT: reverseVAT ? "true" : "false",
    ...(paymentTerms.trim() ? { paymentTerms: paymentTerms.trim() } : {}),
    // The client's contact person, as the web sends it; the PDF falls back to
    // it when "Er referens" is empty.
    ...(client?.contactPerson ? { representative: client.contactPerson } : {}),
    ...(ourReference.trim() ? { ourReference: ourReference.trim() } : {}),
    ...(yourReference.trim() ? { yourReference: yourReference.trim() } : {}),
    // Belt and braces: a company customer never carries ROT, whatever the
    // toggle happened to be before the customer was switched.
    rotEnabled: isPrivateClient && rotEnabled,
    rotLaborAmount:
      isPrivateClient && rotEnabled
        ? Number(String(rotLaborAmount).replace(",", ".")) || 0
        : 0,
    ...(isPrivateClient && rotEnabled
      ? {
          deductionType,
          rotPersonalNumber: rotPersonalNumber.trim(),
          rotProperty: deductionType === "rut" ? "" : rotProperty.trim(),
        }
      : {}),
    // Optional: link to a project so it counts toward the project economy.
    ...(project?._id || project?.id
      ? { projectId: project._id || project.id }
      : {}),
    ...(orderReference.trim() ? { orderReference: orderReference.trim() } : {}),
    // Strip the client-only keys (row id, remembered article name).
    items: items.map((item) =>
      Object.fromEntries(
        Object.entries(item).filter(([key]) => !key.startsWith("_")),
      ),
    ),
  });

  const validate = () => {
    if (!companyName.trim()) {
      Alert.alert(
        t("billing.missingCustomerTitle"),
        t("billing.missingCustomer"),
      );
      return false;
    }
    return true;
  };

  const handleSaveDraft = async () => {
    if (!validate() || submittingRef.current) return;
    submittingRef.current = true;
    try {
      setSaving(true);
      if (editingId) {
        await invoiceService.update(editingId, buildPayload());
      } else {
        await invoiceService.create(buildPayload());
      }
      showSuccess({ title: t("billing.invoiceSaved") });
      navigation.goBack();
    } catch (error) {
      console.error("Failed to save invoice:", error);
      Alert.alert(t("billing.saveFailedTitle"), t("billing.invoiceSaveFailed"));
    } finally {
      setSaving(false);
      submittingRef.current = false;
    }
  };

  // No customer e-mail? Then make the PDF and hand it to the phone's share
  // sheet — mail, WhatsApp, Files, print. The invoice is created either way.
  const handleCreateAndShare = async () => {
    if (!validate() || submittingRef.current) return;
    submittingRef.current = true;
    try {
      setSaving(true);
      const created = editingId
        ? await invoiceService.update(editingId, buildPayload())
        : await invoiceService.create(buildPayload());
      const id = created?._id || created?.id;
      const number = created?.invoiceNumber;
      if (id) {
        await downloadAndShareDocument({
          url: `${API_BASE_URL}/invoices/${id}/pdf`,
          fileName: `faktura-${number || id}.pdf`,
        });
      }
      showSuccess({ title: t("billing.invoiceSaved") });
      navigation.goBack();
    } catch (error) {
      console.error("Failed to share invoice:", error);
      Alert.alert(
        t("billing.shareFailedTitle"),
        t("billing.invoiceSendFailed"),
      );
    } finally {
      setSaving(false);
      submittingRef.current = false;
    }
  };

  const handleCreateAndSend = async () => {
    if (!validate() || submittingRef.current) return;
    submittingRef.current = true;
    if (!email.trim()) {
      // Release the double-tap guard before bailing out — leaving it set left
      // BOTH buttons dead for the rest of the screen's life.
      submittingRef.current = false;
      Alert.alert(t("billing.missingEmailTitle"), t("billing.missingEmail"), [
        { text: t("common.cancel", "Avbryt"), style: "cancel" },
        {
          text: t("billing.downloadInstead", "Ladda ner i stället"),
          onPress: handleCreateAndShare,
        },
      ]);
      return;
    }
    try {
      setSaving(true);
      const created = editingId
        ? await invoiceService.update(editingId, buildPayload())
        : await invoiceService.create(buildPayload());
      const id = created?._id || created?.id;
      const result = await invoiceService.send(id, { email: email.trim() });
      if (result?.sent) {
        showSuccess({ title: t("billing.invoiceSent") });
      } else {
        Alert.alert(t("billing.notSentTitle"), t("billing.notSentMessage"));
      }
      navigation.goBack();
    } catch (error) {
      console.error("Failed to send invoice:", error);
      Alert.alert(t("billing.saveFailedTitle"), t("billing.invoiceSendFailed"));
    } finally {
      setSaving(false);
      submittingRef.current = false;
    }
  };

  return (
    <FormScreen style={styles.container}>
      {/* Save the draft straight from the header — the buttons at the end
          of the form are a long scroll away. */}
      <FormHeader
        title={
          editingInvoice?.creditOfNumber
            ? t("billing.creditNoteTitle", {
                number: editingInvoice.creditOfNumber,
              })
            : editingId
              ? t("billing.editInvoiceTitle")
              : t("billing.newInvoiceTitle")
        }
        onBack={() => navigation.goBack()}
        onSave={handleSaveDraft}
        saving={saving}
        saveLabel={t("billing.saveDraft", "Spara utkast")}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FieldCard>
          <FieldRow
            variant="select"
            floating
            label={t("billing.selectClient")}
            value={companyName}
            onPress={() => setClientPickerVisible(true)}
          />
          {/* Payment terms (days) — moves the due date with it. */}
          <FieldRow
            variant="input"
            floating
            label={t("billing.paymentTerms")}
            value={paymentTerms}
            onChangeText={onChangePaymentTerms}
            keyboardType="number-pad"
            inputProps={{ selectTextOnFocus: true }}
          />
          <FieldRow
            variant="select"
            floating
            label={t("billing.dueDate")}
            value={formatDisplayDate(dueDate)}
            onPress={() => setShowDatePicker(true)}
          />
          <FieldRow
            variant="select"
            floating
            label={t("billing.projectOptional")}
            value={project?.name}
            onPress={() => setProjectPickerVisible(true)}
            isLast
          />
        </FieldCard>

        {/* Order reference (littera) — auto-filled from the project, editable;
            then the references printed on the invoice, like the admin form. */}
        <FieldCard>
          <FieldRow
            variant="input"
            floating
            label={t("billing.orderReference")}
            value={orderReference}
            onChangeText={setOrderReference}
          />
          <FieldRow
            variant="input"
            floating
            label={t("billing.ourReference")}
            value={ourReference}
            onChangeText={setOurReference}
          />
          <FieldRow
            variant="input"
            floating
            label={t("billing.yourReference")}
            value={yourReference}
            onChangeText={setYourReference}
            isLast
          />
        </FieldCard>

        {/* Invoice rows */}
        <LineItemsEditor
          items={items}
          onChange={setItems}
          label={t("billing.invoiceRows")}
          onUnitChange={onRowUnitChange}
        />

        {/* ROT deduction — private customers only. */}
        {isPrivateClient ? (
          <FieldCard>
            <FieldRow
              variant="toggle"
              floating
              label={t("billing.deductionApply")}
              switchValue={rotEnabled}
              onSwitchChange={setRotEnabled}
              isLast={!rotEnabled}
            />
            {rotEnabled ? (
              <>
                <FieldRow label={t("billing.deductionType")}>
                  <ChoiceChips
                    values={DEDUCTION_KEYS}
                    value={deductionType}
                    onChange={setDeductionType}
                    format={(key) => t(`billing.deductionTypes.${key}`)}
                  />
                </FieldRow>
                <FieldRow
                  variant="input"
                  floating
                  label={t("billing.rotPersonalNumber")}
                  value={rotPersonalNumber}
                  onChangeText={setRotPersonalNumber}
                  keyboardType="numbers-and-punctuation"
                />
                {/* RUT is household services — no property to name. */}
                {deductionType === "rut" ? null : (
                  <FieldRow
                    variant="input"
                    floating
                    label={t("billing.rotProperty")}
                    value={rotProperty}
                    onChangeText={setRotProperty}
                  />
                )}
                <FieldRow
                  variant="input"
                  floating
                  label={t("billing.rotLabor")}
                  value={String(rotLaborAmount)}
                  onChangeText={setRotLaborAmount}
                  keyboardType="decimal-pad"
                  inputProps={{ selectTextOnFocus: true }}
                  isLast
                />
              </>
            ) : null}
          </FieldCard>
        ) : null}

        {/* Totals */}
        <View style={styles.totals}>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabel}>{t("billing.exVat")}</Text>
            <Text style={styles.totalValue}>
              {formatMoney(totals.subtotal, locale)}
            </Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabel}>{t("billing.vat")}</Text>
            <Text style={styles.totalValue}>
              {formatMoney(totals.vat, locale)}
            </Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabel}>{t("billing.total")}</Text>
            <Text style={styles.totalValue}>
              {formatMoney(totals.total, locale)}
            </Text>
          </View>
          {rotEnabled && settlement.rotDeduction > 0 && (
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>
                {t(`billing.deductionLine.${deductionType}`)}
              </Text>
              <Text style={[styles.totalValue, styles.totalValueNeg]}>
                −{formatMoney(settlement.rotDeduction, locale)}
              </Text>
            </View>
          )}
          {settlement.rounding !== 0 && (
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>{t("billing.rounding")}</Text>
              <Text style={styles.totalValue}>
                {formatMoney(settlement.rounding, locale)}
              </Text>
            </View>
          )}
          <View style={styles.grandLine}>
            <Text style={styles.grandLabel}>{t("billing.toPay")}</Text>
            <Text style={styles.grandValue}>
              {formatMoney(settlement.roundedTotal, locale)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <FormFooter>
        <Button
          variant="outline"
          title={t("billing.saveDraft")}
          onPress={handleSaveDraft}
          disabled={saving}
        />
        <Button
          icon="mail"
          title={t("billing.createAndSend")}
          onPress={handleCreateAndSend}
          loading={saving}
        />
      </FormFooter>

      <ClientPickerModal
        visible={clientPickerVisible}
        onClose={() => setClientPickerVisible(false)}
        onSelect={onSelectClient}
      />

      <ProjectPicker
        visible={projectPickerVisible}
        onClose={() => setProjectPickerVisible(false)}
        selectedId={project?._id || project?.id}
        onSelect={onSelectProject}
        noneLabel={t("billing.noProject")}
      />

      {showDatePicker && (
        <DateTimePicker
          value={dueDate ? new Date(dueDate) : new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "calendar"}
          onChange={(event, date) => {
            setShowDatePicker(Platform.OS === "ios");
            if (date) setDueDate(toIsoDate(date));
          }}
          accentColor={PRIMARY}
        />
      )}
    </FormScreen>
  );
}
