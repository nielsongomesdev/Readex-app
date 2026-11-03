import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const books = [
  {
    id: "oN-ODwAAQBAJ",
    title: "Atelier of Witch Hat",
    author: "Kamome Shirahama",
    description: "Coco sonha em se tornar bruxa e descobre que a magia é desenhada, mudando seu destino para sempre.",
  },
  {
    id: "L_SjAgAAQBAJ",
    title: "O Nome do Vento",
    author: "Patrick Rothfuss",
    description: "Kvothe, o lendário mago, herói e músico, narra sua própria história em três dias.",
  },
  {
    id: "oT9-DwAAQBAJ",
    title: "Duna",
    author: "Frank Herbert",
    description: "A obra-prima da ficção científica sobre o planeta desértico Arrakis e a especiaria.",
  },
  {
    id: "1N8zEAAAQBAJ",
    title: "1984",
    author: "George Orwell",
    description: "O clássico romance distópico sobre vigilância governamental e totalitarismo.",
  },
  {
    id: "0s1u9iT788AC",
    title: "O Hobbit",
    author: "J.R.R. Tolkien",
    description: "A clássica história de aventura de Bilbo Bolseiro nas Terras Ermas.",
  },
  {
    id: "qjZPAAAAMAAJ",
    title: "Objetos Cortantes",
    author: "Gillian Flynn",
    description: "Um thriller psicológico sombrio da autora de Garota Exemplar.",
  },
  {
    id: "w9P3BAAAQBAJ",
    title: "Sapiens: Uma Breve História da Humanidade",
    author: "Yuval Noah Harari",
    description: "Uma breve história da humanidade, desde os primeiros hominídeos até o presente.",
  },
  {
    id: "W1_LDQAAQBAJ",
    title: "Hábitos Atômicos",
    author: "James Clear",
    description: "Um guia prático para criar bons hábitos e quebrar os ruins.",
  },
  {
    id: "o3v8AgAAQBAJ",
    title: "O Alquimista",
    author: "Paulo Coelho",
    description: "A jornada de Santiago em busca de sua Lenda Pessoal.",
  },
];

async function main() {
  for (const book of books) {
    const saved = await prisma.book.upsert({
      where: { id: book.id },
      update: { title: book.title, author: book.author, description: book.description },
      create: book,
    });
    console.log(`Livro: ${saved.title} (${saved.id})`);
  }
  console.log("Seed concluído.");
}

main()
  .catch((error) => {
    console.error("Erro ao executar o seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
