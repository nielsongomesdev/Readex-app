import { describe, expect, it } from "vitest";
import { parseInsight } from "./insights.js";
import { parseProfile } from "./profile.js";
import { parseAssistantOutput } from "./assistant.js";
import { parsePolish, parseQuestions } from "./review-assist.js";

describe("parseInsight", () => {
  it("aceita uma resposta válida e normaliza espaços", () => {
    const result = parseInsight({
      summary: "  Um resumo   curto. ",
      themes: ["Poder", " Deserto ", "", "Fé"],
      idealFor: "Quem gosta de política.",
      discussionQuestions: ["Pergunta 1?", "Pergunta 2?", "Pergunta 3?", "Pergunta 4?"],
      readingTip: "Leia com calma.",
    });
    expect(result.summary).toBe("Um resumo curto.");
    expect(result.themes).toEqual(["Poder", "Deserto", "Fé"]);
    expect(result.discussionQuestions).toHaveLength(3);
  });

  it("rejeita respostas incompletas", () => {
    expect(() => parseInsight({ summary: "x" })).toThrow("formato inesperado");
    expect(() => parseInsight("texto solto")).toThrow();
    expect(() => parseInsight({ summary: "", themes: ["a", "b"], idealFor: "x", discussionQuestions: ["a", "b"], readingTip: "y" })).toThrow();
  });
});

describe("parseProfile", () => {
  const valid = {
    headline: "Leitor de épicos",
    summary: "Você concluiu Duna e deu nota 5.",
    traits: ["Épico", "Ficção científica", "Persistente"],
    strengths: ["Você termina livros longos."],
    diversify: [{ suggestion: "Experimente não ficção.", why: "Sua estante só tem ficção." }],
    nextStep: "Escolha um livro curto para esta semana.",
  };

  it("aceita um perfil válido", () => {
    const result = parseProfile(valid);
    expect(result.headline).toBe("Leitor de épicos");
    expect(result.diversify).toHaveLength(1);
  });

  it("rejeita diversificação vazia ou malformada", () => {
    expect(() => parseProfile({ ...valid, diversify: [] })).toThrow();
    expect(() => parseProfile({ ...valid, diversify: [{ suggestion: "x" }] })).toThrow();
    expect(() => parseProfile({ ...valid, traits: ["só um"] })).toThrow();
  });
});

describe("parseAssistantOutput", () => {
  it("aceita resposta com livros e perguntas", () => {
    const result = parseAssistantOutput({
      reply: "## Sugestão\n\nLeia **Duna**.\n\n\n\n- item",
      suggestedBooks: [{ title: "Duna", author: "Frank Herbert", reason: "Combina com você." }],
      followUps: ["O que ler depois?", "", "Compare dois livros", "quarta", "quinta"],
    });
    expect(result.reply).toBe("## Sugestão\n\nLeia **Duna**.\n\n- item");
    expect(result.suggestedBooks).toHaveLength(1);
    expect(result.followUps).toEqual(["O que ler depois?", "Compare dois livros", "quarta"]);
  });

  it("tolera listas ausentes mas exige a resposta", () => {
    expect(parseAssistantOutput({ reply: "Oi" }).suggestedBooks).toEqual([]);
    expect(() => parseAssistantOutput({ reply: "" })).toThrow();
    expect(() => parseAssistantOutput(null)).toThrow();
  });
});

describe("parseQuestions e parsePolish", () => {
  it("valida perguntas", () => {
    expect(parseQuestions({ questions: ["A?", "B?", "C?"] })).toHaveLength(3);
    expect(() => parseQuestions({ questions: ["A?"] })).toThrow();
    expect(() => parseQuestions({})).toThrow();
  });

  it("valida revisão", () => {
    const result = parsePolish({ polished: "Texto revisado.", changes: ["Pontuação", "Parágrafos"] });
    expect(result.changes).toEqual(["Pontuação", "Parágrafos"]);
    expect(() => parsePolish({ polished: "", changes: ["x"] })).toThrow();
    expect(() => parsePolish({ polished: "ok", changes: [] })).toThrow();
  });
});
