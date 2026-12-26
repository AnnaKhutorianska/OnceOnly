import { Container } from "@mantine/core";
import type { Metadata } from "next";

import { PageCard } from "@/components/PageCard";

import { NewSecretForm } from "./NewSecretForm";

export const metadata: Metadata = {
  title: "New secret — OnceOnly",
};

const NewSecretPage = () => {
  return (
    <Container size="sm" px={0} py="md">
      <PageCard
        title="New secret"
        description="Each recipient can open it once. Then it's gone."
      >
        <NewSecretForm />
      </PageCard>
    </Container>
  );
};

export default NewSecretPage;
