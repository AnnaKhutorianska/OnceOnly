"use client";

import { ActionIcon, Box, Code, CopyButton, Tooltip } from "@mantine/core";
import { IconCheck, IconCopy } from "@tabler/icons-react";

export const RevealedText = ({ text }: { text: string }) => {
  return (
    <Box pos="relative">
      <Code
        block
        pr={56}
        mah={{ base: "50vh", sm: 420 }}
        fz="sm"
        style={{
          overflow: "auto",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {text}
      </Code>
      <CopyButton value={text} timeout={2000}>
        {({ copied, copy }) => (
          <Tooltip label={copied ? "Copied" : "Copy"} withArrow position="left">
            <ActionIcon
              onClick={copy}
              variant="default"
              color={copied ? "teal" : "gray"}
              size={44}
              pos="absolute"
              top={6}
              right={6}
              aria-label={copied ? "Copied" : "Copy secret"}
            >
              {copied ? <IconCheck size={20} /> : <IconCopy size={20} />}
            </ActionIcon>
          </Tooltip>
        )}
      </CopyButton>
    </Box>
  );
};
