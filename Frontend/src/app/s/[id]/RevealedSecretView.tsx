import type { RevealedSecret } from "@/api/secrets";

import { RevealedFile } from "./RevealedFile";
import { RevealedText } from "./RevealedText";

export const RevealedSecretView = ({ result }: { result: RevealedSecret }) =>
  result.kind === "text" ? (
    <RevealedText text={result.text} />
  ) : (
    <RevealedFile file={result} />
  );
