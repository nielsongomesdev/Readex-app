import type { FastifyRequest } from "fastify";

const EDGE_CLIENT_ADDRESS_HEADER = "cf-connecting-ip";

export function clientAddress(request: Pick<FastifyRequest, "headers" | "ip">, behindTrustedEdge: boolean): string {
  const edgeAddress = request.headers[EDGE_CLIENT_ADDRESS_HEADER];
  if (behindTrustedEdge && typeof edgeAddress === "string" && edgeAddress.trim()) {
    return edgeAddress.trim();
  }
  return request.ip;
}
