"use client";

import { Anchor, type AnchorProps } from "@mantine/core";
import Link from "next/link";
import type { ReactNode } from "react";

type TextLinkProps = AnchorProps & { href: string; children: ReactNode };

export const TextLink = (props: TextLinkProps) => {
  return <Anchor component={Link} {...props} />;
};
