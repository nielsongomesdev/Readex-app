import { describe, expect, it } from "vitest";
import { clientAddress } from "./client-address.js";

const SOCKET_ADDRESS = "10.0.0.7";
const EDGE_ADDRESS = "203.0.113.20";

describe("clientAddress", () => {
  it("usa o endereço informado pela borda quando o servidor está atrás dela", () => {
    const request = { ip: SOCKET_ADDRESS, headers: { "cf-connecting-ip": EDGE_ADDRESS } };
    expect(clientAddress(request, true)).toBe(EDGE_ADDRESS);
  });

  it("ignora o cabeçalho da borda fora de produção, onde qualquer cliente pode forjá-lo", () => {
    const request = { ip: SOCKET_ADDRESS, headers: { "cf-connecting-ip": EDGE_ADDRESS } };
    expect(clientAddress(request, false)).toBe(SOCKET_ADDRESS);
  });

  it("não deixa o X-Forwarded-For do cliente escolher a chave do limite", () => {
    const request = {
      ip: SOCKET_ADDRESS,
      headers: { "cf-connecting-ip": EDGE_ADDRESS, "x-forwarded-for": "198.51.100.1" },
    };
    expect(clientAddress(request, true)).toBe(EDGE_ADDRESS);
  });

  it("cai para o endereço da conexão quando a borda não manda o cabeçalho", () => {
    expect(clientAddress({ ip: SOCKET_ADDRESS, headers: {} }, true)).toBe(SOCKET_ADDRESS);
    expect(clientAddress({ ip: SOCKET_ADDRESS, headers: { "cf-connecting-ip": "  " } }, true)).toBe(SOCKET_ADDRESS);
  });
});
