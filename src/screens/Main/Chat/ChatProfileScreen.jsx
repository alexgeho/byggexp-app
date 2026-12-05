import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BackButton } from "../../../components/common/BackButton/BackButton";
import { ScreenHeader } from "../../../components/common/ScreenHeader/ScreenHeader";
import { BottomBar } from "../../../components/common/BottomBar/BottomBar";
import AuthContext from "../../../contexts/AuthContext";
import { useTheme } from "../../../theme/ThemeContext";
import { shiftService } from "../../../services";
import { resolveUploadUrl } from "../../../utils/shifts";
import { PhotoDateGrid } from "../../../components/common/PhotoDateGrid/PhotoDateGrid";
import { ImagePreviewModal } from "../../../components/common/ImagePreviewModal/ImagePreviewModal";
import { createStyles } from "./ChatProfileScreen.styles";

const getId = (entity) => entity?._id || entity?.id;

const getInitials = (name) =>
  (name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");

export default function ChatProfileScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { user } = useContext(AuthContext);
  const person = route.params?.person || {};
  const personId = getId(person);
  const isAdmin = ["companyAdmin", "superadmin", "projectAdmin"].includes(
    user?.role,
  );

  const [photoSections, setPhotoSections] = useState([]);
  const [previewPhoto, setPreviewPhoto] = useState(null);

  const loadRecentPhotos = useCallback(async () => {
    if (!personId) {
      return;
    }
    try {
      const data = await shiftService.list({ workerId: personId });
      const sections = (data?.days || [])
        .map((day) => ({
          date: day.date,
          photos: (day.shifts || []).flatMap((shift) => shift.photos || []),
        }))
        .filter((day) => day.photos.length > 0)
        .sort((a, b) => (a.date < b.date ? 1 : -1));
      setPhotoSections(sections);
    } catch (error) {
      console.error("Failed to load profile photos:", error);
    }
  }, [personId]);

  useEffect(() => {
    loadRecentPhotos();
  }, [loadRecentPhotos]);

  const avatarUri = person.avatarUrl
    ? resolveUploadUrl(person.avatarUrl)
    : null;
  const phone =
    person.phoneAreaCode && person.phoneNumber
      ? `+${person.phoneAreaCode} ${person.phoneNumber}`
      : person.phoneNumber || null;
  const companyName =
    person.company?.name || person.companyName || person.company || null;
  const roleLabel = person.role
    ? t(`roles.${person.role}`, { defaultValue: person.role })
    : null;

  const fields = [
    { key: "email", label: t("profile.email"), value: person.email },
    { key: "role", label: t("profile.role"), value: roleLabel },
    {
      key: "profession",
      label: t("profile.professionalRole"),
      value: person.profession,
    },
    { key: "phone", label: t("profile.mobilePhone"), value: phone },
    { key: "company", label: t("profile.company"), value: companyName },
  ].filter((field) => field.value);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={t("profile.title")}
        onBack={() => navigation.goBack()}
        right={
          isAdmin && personId ? (
            // A round header button looks like the back button (BackButton
            // with a glyph), the same as every round header action.
            <BackButton
              icon="edit-2"
              accessibilityLabel={t("common.edit")}
              onPress={() =>
                navigation.navigate("Employee", { employeeId: personId })
              }
            />
          ) : null
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.identity}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>
                {getInitials(person.name)}
              </Text>
            </View>
          )}
          <Text
            style={[
              styles.name,
              { fontFamily: theme.text.fontFamily.semiBold },
            ]}
          >
            {person.name || t("employees.unnamed")}
          </Text>
          {person.profession ? (
            <Text style={styles.subtitle}>{person.profession}</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          {fields.map((field, index) => (
            <View
              key={field.key}
              style={[styles.field, index > 0 && styles.fieldSpacing]}
            >
              <Text style={styles.fieldLabel}>{field.label}</Text>
              <Text
                style={[
                  styles.fieldValue,
                  { fontFamily: theme.text.fontFamily.medium },
                ]}
              >
                {field.value}
              </Text>
            </View>
          ))}
        </View>

        {photoSections.length ? (
          <View style={styles.photosBlock}>
            <PhotoDateGrid
              sections={photoSections.map((section) => ({
                date: section.date,
                items: section.photos,
              }))}
              onPressItem={(_photo, uri) => setPreviewPhoto(uri)}
            />
          </View>
        ) : null}
      </ScrollView>

      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={false}
      />

      <ImagePreviewModal
        uri={previewPhoto}
        onClose={() => setPreviewPhoto(null)}
      />
    </View>
  );
}
