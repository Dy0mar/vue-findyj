import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosResponse } from "axios";
import { useRequest } from "src/hooks/useRequest";

describe("useRequest", () => {
  const response = { data: "done" } as AxiosResponse<string>;
  const error = new Error("Request failed");
  const request = vi.fn<() => Promise<AxiosResponse<string>>>();
  const afterRequest = vi.fn();

  function deferRequest() {
    let resolve!: (value: AxiosResponse<string>) => void;
    request.mockReturnValue(new Promise((done) => (resolve = done)));
    return resolve;
  }

  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue(response);
    afterRequest.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("should not be loading before a request", () => {
    const { loading } = useRequest(request);

    expect(loading.value).toBe(false);
  });

  it("should be loading while the request is running", () => {
    deferRequest();
    const { loading, requestAsync } = useRequest(request);

    requestAsync();

    expect(loading.value).toBe(true);
  });

  it("should stop loading after the request succeeds", async () => {
    const { loading, requestAsync } = useRequest(request);

    await requestAsync();

    expect(loading.value).toBe(false);
  });

  it("should stop loading after the request fails", async () => {
    request.mockRejectedValue(error);
    const { loading, requestAsync } = useRequest(request);

    await requestAsync();

    expect(loading.value).toBe(false);
  });

  it("should return the response of the request", async () => {
    const { requestAsync } = useRequest(request);

    const result = await requestAsync();

    expect(result).toBe(response);
  });

  it("should return undefined when the request fails", async () => {
    request.mockRejectedValue(error);
    const { requestAsync } = useRequest(request);

    const result = await requestAsync();

    expect(result).toBeUndefined();
  });

  it("should log the error of a failed request", async () => {
    request.mockRejectedValue(error);
    const { requestAsync } = useRequest(request);

    await requestAsync();

    expect(console.error).toHaveBeenCalledExactlyOnceWith(error);
  });

  it("should not run the after callback while the request is running", () => {
    deferRequest();
    const { requestAsync } = useRequest(request, afterRequest);

    requestAsync();

    expect(afterRequest).not.toHaveBeenCalled();
  });

  it("should run the after callback once the request succeeds", async () => {
    const resolveRequest = deferRequest();
    const { requestAsync } = useRequest(request, afterRequest);
    const running = requestAsync();

    resolveRequest(response);
    await running;

    expect(afterRequest).toHaveBeenCalledOnce();
  });

  it("should have stopped loading when the after callback runs", async () => {
    const loadingSeen = vi.fn();
    const { loading, requestAsync } = useRequest(request, (): void => loadingSeen(loading.value));

    await requestAsync();

    expect(loadingSeen).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("should not mark another request as loading", () => {
    deferRequest();
    const first = useRequest(request);
    const second = useRequest(request);

    first.requestAsync();

    expect(second.loading.value).toBe(false);
  });
});
