"use client";

import {
  ActionIcon,
  Box,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { IconMoon, IconSun } from "@tabler/icons-react";

export const ThemeToggle = () => {
  const { setColorScheme } = useMantineColorScheme();
  // Resolves "auto" to the actual light/dark value; read only on click, so SSR markup stays stable.
  const computed = useComputedColorScheme("light", {
    getInitialValueInEffect: true,
  });

  return (
    <ActionIcon
      variant="default"
      size="lg"
      aria-label="Toggle color scheme"
      onClick={() => setColorScheme(computed === "light" ? "dark" : "light")}
    >
      {/* Both icons are rendered; CSS hides one per scheme, so there's no hydration mismatch or flash. */}
      <Box component="span" display="flex" darkHidden>
        <IconMoon size={18} stroke={2} aria-hidden />
      </Box>
      <Box component="span" display="flex" lightHidden>
        <IconSun size={18} stroke={2} aria-hidden />
      </Box>
    </ActionIcon>
  );
};
