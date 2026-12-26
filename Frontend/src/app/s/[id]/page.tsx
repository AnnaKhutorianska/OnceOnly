import { Center, Container, Loader } from "@mantine/core";
import type { Metadata } from "next";
import { Suspense } from "react";

import { RevealSecret } from "./RevealSecret";

// Static, generic metadata so link-preview bots learn nothing about the secret.
export const metadata: Metadata = {
  title: "Someone shared a secret with you",
  robots: { index: false, follow: false },
};

const SecretPage = () => {
  return (
    <Container size="sm" px={0} py="md">
      {/* useParams suspends under cacheComponents because the id is only known at request time. */}
      <Suspense
        fallback={
          <Center py="xl">
            <Loader />
          </Center>
        }
      >
        <RevealSecret />
      </Suspense>
    </Container>
  );
};

export default SecretPage;
