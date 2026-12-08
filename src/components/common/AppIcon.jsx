import React from "react";
import * as Feather from "react-native-feather";
import Svg, { Circle, Path, Rect, Text as SvgText } from "react-native-svg";

// SVG Feather icons with a thin, iOS-like stroke (default 1.5 vs the font
// Feather's baked-in 2). Accepts the same kebab-case names as
// react-native-vector-icons/Feather (e.g. "chevron-right", "file-text").
const toPascal = (name) =>
  String(name)
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

// Glyphs Feather lacks, drawn on the same 24-grid with round caps so they sit
// next to Feather icons unnoticed. Pure SVG — no icon font to bundle.
const CUSTOM = {
  // Org.nummer — an ID card.
  "id-card": (
    <>
      <Rect x="2" y="5" width="20" height="14" rx="2" />
      <Circle cx="8" cy="11" r="2" />
      <Path d="M5 16c.6-1.5 1.7-2 3-2s2.4.5 3 2M14 10h5M14 14h3" />
    </>
  ),
  // Momsreg.nr — a receipt.
  receipt: (
    <>
      <Path d="M5 2h14v20l-2.33-1.5L14.33 22 12 20.5 9.67 22l-2.34-1.5L5 22z" />
      <Path d="M9 7h6M9 11h6M9 15h4" />
    </>
  ),
  // Körjournal (owner 04.12, «машинка сбоку») — a car seen from the side.
  car: (
    <>
      <Path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
      <Circle cx="7" cy="17" r="2" />
      <Path d="M9 17h6" />
      <Circle cx="17" cy="17" r="2" />
    </>
  ),
  // Dagbok (owner 08.12): Feather's book with today's day of the month on
  // the cover, like the iOS Calendar icon. A function: the date is read on
  // every render, so the number turns over at midnight.
  "book-today": ({ color }) => (
    <>
      <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <SvgText
        x="13.25"
        y="12.6"
        fill={color}
        stroke="none"
        fontSize="8.5"
        fontWeight="700"
        textAnchor="middle"
      >
        {new Date().getDate()}
      </SvgText>
    </>
  ),
  // Bankgiro/Plusgiro — a bank.
  bank: (
    <>
      <Path d="M3 9l9-6 9 6M4 21h16M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 9h18" />
    </>
  ),
};

// True for the glyphs drawn here (not in the Feather font).
export const isCustomIcon = (name) => Boolean(CUSTOM[name]);

export function AppIcon({
  name,
  size = 24,
  color = "#007AFF",
  strokeWidth = 1.5,
  ...rest
}) {
  if (CUSTOM[name]) {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...rest}
      >
        {typeof CUSTOM[name] === "function"
          ? CUSTOM[name]({ color })
          : CUSTOM[name]}
      </Svg>
    );
  }
  const Cmp = Feather[toPascal(name)] || Feather.Circle;
  return (
    <Cmp
      width={size}
      height={size}
      stroke={color}
      strokeWidth={strokeWidth}
      {...rest}
    />
  );
}

export default AppIcon;
