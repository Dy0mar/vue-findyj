import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMessage } from "src/hooks/useMessage";

const add = vi.hoisted(() => vi.fn());

vi.mock("primevue/usetoast", () => ({
  useToast: () => ({ add }),
}));

describe("useMessage", () => {
  beforeEach(() => {
    add.mockReset();
  });

  it("should add a success toast for 3 seconds", () => {
    const { successMessage } = useMessage();

    successMessage("Saved", "Changes are stored");

    expect(add).toHaveBeenCalledExactlyOnceWith({
      severity: "success",
      summary: "Saved",
      detail: "Changes are stored",
      life: 3000,
    });
  });

  it("should add an error toast for 3 seconds", () => {
    const { errorMessage } = useMessage();

    errorMessage("Failed", "Changes are lost");

    expect(add).toHaveBeenCalledExactlyOnceWith({
      severity: "error",
      summary: "Failed",
      detail: "Changes are lost",
      life: 3000,
    });
  });
});
