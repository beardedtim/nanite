import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";

/**
 * The Tempered theme, in Sage: neobrutalism made polite. Structure is drawn
 * with real ink lines on the things you use, one hard offset shadow marks the
 * one place you act (`shadow="hard"`), and a pastel sage fills what is
 * current. Every colour has a light and a dark value; the dark ones apply
 * under `.dark` on `<html>`.
 *
 * Neutrals are tinted towards the accent, so the greys belong to the
 * palette instead of fighting it.
 */

/** Sage-tinted neutrals: 50 is the light page, 950 the dark one. */
const neutrals = {
  50: { value: "#F3F5F0" },
  100: { value: "#E8ECE5" },
  200: { value: "#D5DCD2" },
  300: { value: "#B9C3B6" },
  400: { value: "#8F9A8C" },
  500: { value: "#6B7669" },
  600: { value: "#4E5A52" },
  700: { value: "#3A443D" },
  800: { value: "#2A332D" },
  900: { value: "#1A211C" },
  950: { value: "#121713" },
};

/** Text and lines in light mode; the dark page's text is `paper`. */
const ink = "#18201B";
const paper = "#E8EEE9";
const mutedLight = "#4E5A52";
const mutedDark = "#A1AEA5";
/** The pastel accent: what is current, and dark mode's hard shadow. */
const sageLight = "#C6E8CF";
const sageDark = "#BCE2C6";
/** Sage dark enough to read as text or a focus ring on the light page. */
const sageDeep = "#2F6B43";

const config = defineConfig({
  globalCss: {
    html: {
      // Buttons, links and focus rings draw from ink unless told otherwise.
      colorPalette: "ink",
      colorScheme: "light",
    },
    "html.dark": { colorScheme: "dark" },
  },
  theme: {
    tokens: {
      colors: { gray: neutrals, ink: neutrals },
      fonts: {
        heading: {
          value:
            "'Bricolage Grotesque Variable', ui-sans-serif, system-ui, sans-serif",
        },
        body: {
          value:
            "'Instrument Sans Variable', ui-sans-serif, system-ui, sans-serif",
        },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          // biome-ignore lint/style/useNamingConvention: Chakra's key for a token's base value.
          DEFAULT: {
            value: { _light: "{colors.gray.50}", _dark: "{colors.gray.950}" },
          },
          panel: { value: { _light: "white", _dark: "{colors.gray.900}" } },
          subtle: {
            value: { _light: "{colors.gray.100}", _dark: "{colors.gray.900}" },
          },
          muted: {
            value: { _light: "{colors.gray.100}", _dark: "{colors.gray.800}" },
          },
          emphasized: {
            value: { _light: "{colors.gray.200}", _dark: "{colors.gray.700}" },
          },
        },
        fg: {
          // biome-ignore lint/style/useNamingConvention: Chakra's key for a token's base value.
          DEFAULT: { value: { _light: ink, _dark: paper } },
          muted: { value: { _light: mutedLight, _dark: mutedDark } },
          subtle: {
            value: { _light: "{colors.gray.500}", _dark: "{colors.gray.400}" },
          },
        },
        border: {
          // The ink line. Quiet dividers use `border.muted`.
          // biome-ignore lint/style/useNamingConvention: Chakra's key for a token's base value.
          DEFAULT: { value: { _light: ink, _dark: mutedDark } },
          emphasized: { value: { _light: ink, _dark: mutedDark } },
          muted: {
            value: { _light: "{colors.gray.200}", _dark: "{colors.gray.800}" },
          },
          subtle: {
            value: { _light: "{colors.gray.100}", _dark: "{colors.gray.900}" },
          },
        },
        ink: {
          // Solid buttons: ink on the light page, the accent on the dark one.
          solid: { value: { _light: ink, _dark: sageDark } },
          contrast: { value: { _light: "white", _dark: ink } },
          fg: { value: { _light: ink, _dark: paper } },
          subtle: {
            value: { _light: "{colors.gray.100}", _dark: "{colors.gray.800}" },
          },
          muted: {
            value: { _light: "{colors.gray.200}", _dark: "{colors.gray.700}" },
          },
          emphasized: {
            value: { _light: "{colors.gray.300}", _dark: "{colors.gray.600}" },
          },
          focusRing: { value: { _light: sageDeep, _dark: sageDark } },
          border: { value: { _light: ink, _dark: mutedDark } },
        },
        sage: {
          solid: { value: { _light: sageLight, _dark: sageDark } },
          contrast: { value: { _light: ink, _dark: ink } },
          fg: { value: { _light: sageDeep, _dark: sageDark } },
          subtle: { value: { _light: "#E3F2E7", _dark: "#1F2B23" } },
          muted: { value: { _light: "#D3EDDA", _dark: "#2A3B2F" } },
          emphasized: { value: { _light: "#B4DDBF", _dark: "#3A5241" } },
          focusRing: { value: { _light: sageDeep, _dark: sageDark } },
          border: { value: { _light: ink, _dark: sageDark } },
        },
      },
      shadows: {
        // The one hard shadow. An ink shadow would vanish on the dark page,
        // so there the accent carries it.
        hard: {
          value: {
            _light: `4px 4px 0 ${ink}`,
            _dark: `4px 4px 0 ${sageDark}`,
          },
        },
      },
      radii: {
        l1: { value: "4px" },
        l2: { value: "6px" },
        l3: { value: "10px" },
      },
    },
    recipes: {
      button: {
        base: { fontWeight: "semibold" },
        variants: {
          variant: {
            outline: { borderWidth: "1.5px", bg: "bg.panel" },
          },
        },
      },
      input: {
        variants: {
          variant: { outline: { borderWidth: "1.5px", bg: "bg.panel" } },
        },
      },
      textarea: {
        variants: {
          variant: { outline: { borderWidth: "1.5px", bg: "bg.panel" } },
        },
      },
      heading: {
        base: { letterSpacing: "-0.02em" },
      },
    },
  },
});

/** Chakra's defaults with the Tempered theme on top. */
export const system = createSystem(defaultConfig, config);
