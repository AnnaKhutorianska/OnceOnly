import {
  Button,
  Card,
  createTheme,
  Paper,
  PasswordInput,
  rem,
  TextInput,
  type MantineColorsTuple,
} from "@mantine/core";

const brand: MantineColorsTuple = [
  "#eef1ff",
  "#dce1fb",
  "#b6c0f0",
  "#8d9de6",
  "#6a7fdd",
  "#5469d8",
  "#4860d6",
  "#3a50bf",
  "#3147ab",
  "#253d98",
];

const dark: MantineColorsTuple = [
  "#c9cde0",
  "#a6abc4",
  "#7c82a0",
  "#5a6080",
  "#3b405a",
  "#2c3047",
  "#22263a",
  "#1a1d2e",
  "#151726",
  "#10121d",
];

const sansFallback =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const monoFallback =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

export const theme = createTheme({
  colors: { brand, dark },
  white: "#ffffff",
  black: "#14161f",
  autoContrast: true,
  primaryColor: "brand",
  primaryShade: { light: 6, dark: 5 },
  fontFamily: `var(--font-inter), ${sansFallback}`,
  fontFamilyMonospace: `var(--font-jetbrains-mono), ${monoFallback}`,

  headings: {
    fontFamily: `var(--font-inter), ${sansFallback}`,
    fontWeight: "700",
    sizes: {
      h1: { fontSize: rem(34), lineHeight: "1.2" },
      h2: { fontSize: rem(26), lineHeight: "1.25" },
      h3: { fontSize: rem(21), lineHeight: "1.3" },
      h4: { fontSize: rem(18), lineHeight: "1.35" },
      h5: { fontSize: rem(16), lineHeight: "1.4" },
      h6: { fontSize: rem(14), lineHeight: "1.4" },
    },
  },

  defaultRadius: "md",
  radius: {
    xs: rem(4),
    sm: rem(6),
    md: rem(8),
    lg: rem(12),
    xl: rem(16),
  },

  spacing: {
    xs: rem(8),
    sm: rem(12),
    md: rem(16),
    lg: rem(24),
    xl: rem(32),
  },

  components: {
    Button: Button.extend({
      defaultProps: { size: "md" },
    }),
    TextInput: TextInput.extend({
      defaultProps: { size: "md" },
    }),
    PasswordInput: PasswordInput.extend({
      defaultProps: { size: "md" },
    }),
    Paper: Paper.extend({
      defaultProps: { p: "lg", shadow: "sm", withBorder: true },
    }),
    Card: Card.extend({
      defaultProps: { padding: "lg", shadow: "sm", withBorder: true },
    }),
  },
});
