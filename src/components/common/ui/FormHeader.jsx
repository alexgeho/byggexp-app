import React from "react";
import { StyleSheet } from "react-native";
import { ScreenHeader } from "../ScreenHeader/ScreenHeader";
import { layout } from "../../../theme/spacing";

// Header of a FormScreen form: the one ScreenHeader (round back · title 17/600
// · round save ✓), with the form's own gutter, since a FormScreen has no page
// container around it.
export function FormHeader({ title, onBack, onSave, saving, saveLabel }) {
  return (
    <ScreenHeader
      title={title}
      onBack={onBack}
      onSave={onSave}
      saving={saving}
      saveLabel={saveLabel}
      style={styles.header}
    />
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: layout.formGutter,
    paddingTop: layout.headerToContent,
    paddingBottom: layout.headerToContent,
  },
});

export default FormHeader;
