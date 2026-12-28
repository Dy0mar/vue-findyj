import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({ createClientMock: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({ createClient: createClientMock }));

describe("supabase", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    createClientMock.mockReset();
  });

  it.each([
    { missing: "the URL", url: "", key: "anon-key" },
    { missing: "the anon key", url: "https://project.supabase.co", key: "" },
    { missing: "both variables", url: "", key: "" },
  ])("should fail to load without $missing", async ({ url, key }) => {
    vi.stubEnv("VITE_SUPABASE_URL", url);
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", key);

    const result = import("src/api/client/supabase");

    await expect(result).rejects.toThrow(/^Supabase URL and Anon Key are required\.$/);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("should export the client created with the URL and the anon key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-key");
    const client = { auth: {} };
    createClientMock.mockReturnValue(client);

    const { supabase } = await import("src/api/client/supabase");

    expect(createClientMock).toHaveBeenCalledExactlyOnceWith("https://project.supabase.co", "anon-key");
    expect(supabase).toBe(client);
  });
});
