"use client";

import { Text, Tooltip, type TextProps } from "@mantine/core";
import { useEffect, useEffectEvent, useState } from "react";

import { formatDateTime } from "@/lib/format-date";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const formatRemaining = (ms: number) => {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  const seconds = Math.floor((ms % MINUTE) / SECOND);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
};

const countdownColor = (remaining: number) => {
  if (remaining === 0) return "dimmed";
  if (remaining < HOUR) return "orange";
  return undefined;
};

type ExpiryCountdownProps = {
  expiresAt: string;
  onExpire?: () => void;
  size?: TextProps["size"];
};

export const ExpiryCountdown = ({
  expiresAt,
  onExpire,
  size = "sm",
}: ExpiryCountdownProps) => {
  const expiresAtMs = new Date(expiresAt).getTime();
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, expiresAtMs - now);
  const expired = remaining === 0;

  const handleExpire = useEffectEvent(() => onExpire?.());

  useEffect(() => {
    if (expiresAtMs <= Date.now()) {
      handleExpire();
      return;
    }
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= expiresAtMs) {
        clearInterval(id);
        handleExpire();
      }
    }, SECOND);
    return () => clearInterval(id);
  }, [expiresAtMs]);

  return (
    <Tooltip
      label={`${expired ? "Expired" : "Expires"} ${formatDateTime(expiresAtMs)}`}
      withArrow
    >
      <Text
        component="time"
        dateTime={expiresAt}
        size={size}
        c={countdownColor(remaining)}
        style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
      >
        {expired ? "Expired" : `${formatRemaining(remaining)} left`}
      </Text>
    </Tooltip>
  );
};
