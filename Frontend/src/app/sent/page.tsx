import { Container } from "@mantine/core";
import type { Metadata } from "next";

import { PageCard } from "@/components/PageCard";

import { SentList } from "./SentList";

export const metadata: Metadata = {
  title: "Sent — OnceOnly",
};

const SentPage = () => {
  return (
    <Container size="md" px={0} py="md">
      <PageCard
        title="Sent"
        description="Secrets you've shared and who has opened them. You can't read them again."
      >
        <SentList />
      </PageCard>
    </Container>
  );
};

export default SentPage;
