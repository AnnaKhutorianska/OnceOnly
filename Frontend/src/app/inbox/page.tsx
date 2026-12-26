import { Container } from "@mantine/core";
import type { Metadata } from "next";

import { PageCard } from "@/components/PageCard";

import { InboxList } from "./InboxList";

export const metadata: Metadata = {
  title: "Inbox — OnceOnly",
};

const InboxPage = () => {
  return (
    <Container size="md" px={0} py="md">
      <PageCard
        title="Inbox"
        description="Secrets shared with you. Each one opens once, then it's gone."
      >
        <InboxList />
      </PageCard>
    </Container>
  );
};

export default InboxPage;
