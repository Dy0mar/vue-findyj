import { http } from "msw";
import { vi } from "vitest";
import { HttpResponse, server } from "test/utils/server";

type Method = "get" | "post" | "patch" | "delete";

function readQuery(params: URLSearchParams) {
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length > 1 ? values : values[0]];
    }),
  );
}

async function readRequest(request: Request) {
  const url = new URL(request.url);
  const body = await request.text();
  return {
    method: request.method,
    path: url.pathname,
    query: readQuery(url.searchParams),
    contentType: request.headers.get("Content-Type") ?? undefined,
    body: body ? (JSON.parse(body) as unknown) : undefined,
  };
}

/**
 * Serves one endpoint with the given JSON answer and records what the server received.
 *
 * @param method - The HTTP method to handle.
 * @param path - The literal path of the endpoint.
 * @param answer - The JSON body of the response.
 * @returns The mock called with `{ method, path, query, contentType, body }` for every request.
 * A repeated query key holds an array of its values.
 */
export function serveEndpoint(method: Method, path: string, answer: object) {
  const onRequest = vi.fn();
  server.use(
    http[method](path, async ({ request }) => {
      onRequest(await readRequest(request));
      return HttpResponse.json(answer);
    }),
  );
  return onRequest;
}
