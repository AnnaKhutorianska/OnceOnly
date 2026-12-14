import { isApiError } from "@/lib/api";

export const formErrorMessage = (error: unknown) => {
  if (isApiError(error)) {
    if (error.status === 429) {
      return "Too many attempts. Try again in a minute.";
    }
    return error.message;
  }
  return "Something went wrong. Please try again.";
};
