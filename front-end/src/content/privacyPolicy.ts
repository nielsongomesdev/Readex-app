export interface PolicyItem {
  term: string
  detail: string
}

export interface PolicySection {
  id: string
  title: string
  paragraphs: string[]
  items?: PolicyItem[]
}

export const PRIVACY_POLICY_UPDATED_AT = '24 de dezembro de 2026'
export const PRIVACY_CONTROLLER = 'Nielson Gomes'
export const PRIVACY_CONTACT_EMAIL = 'nielsongomes16@gmail.com'
export const MINIMUM_AGE = 13

export const privacyPolicySections: PolicySection[] = [
  {
    id: 'dados-coletados',
    title: 'Quais dados coletamos',
    paragraphs: ['Coletamos apenas o que o app precisa para funcionar.'],
    items: [
      {
        term: 'Cadastro',
        detail: 'Nome, e-mail e senha. A senha é guardada somente como hash, nunca em texto legível.',
      },
      {
        term: 'Login com Google',
        detail:
          'Recebemos do Google seu nome, seu e-mail e a confirmação de que o e-mail é verificado. Não recebemos sua senha do Google, não guardamos sua foto e não acessamos contatos, arquivos ou outros dados da sua conta.',
      },
      {
        term: 'Perfil',
        detail:
          'Nome de usuário, biografia, avatar (um mascote do app ou uma imagem enviada por você), meta mensal e gêneros favoritos.',
      },
      {
        term: 'Leitura',
        detail: 'Livros da sua estante, o status de cada um e as páginas lidas.',
      },
      {
        term: 'Comunidade',
        detail: 'Resenhas, notas, curtidas e quem você segue.',
      },
      {
        term: 'Readex AI',
        detail:
          'Mensagens trocadas com o assistente, o perfil literário e as recomendações gerados para você, e o registro de quando cada recurso de IA foi usado.',
      },
      {
        term: 'Dados técnicos',
        detail:
          'Endereço IP, data, hora e rota acessada, registrados pelo servidor para segurança e para limitar tentativas abusivas.',
      },
    ],
  },
  {
    id: 'uso-dos-dados',
    title: 'Como usamos seus dados',
    paragraphs: [
      'Usamos seus dados para manter sua conta, mostrar sua estante e seu progresso, exibir suas resenhas na comunidade, personalizar os recursos de IA, enviar o e-mail de redefinição de senha e proteger o serviço contra abuso.',
      'O tratamento se apoia na execução do serviço que você solicita ao criar a conta e no legítimo interesse de manter o app seguro, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).',
      'Não vendemos seus dados, não exibimos anúncios e não usamos ferramentas de rastreamento ou de análise de audiência.',
    ],
  },
  {
    id: 'visibilidade',
    title: 'O que outros leitores veem',
    paragraphs: [
      'Outros leitores do Readex podem ver seu nome, nome de usuário, biografia, avatar, a data em que você entrou, o número de seguidores e de pessoas que você segue, e suas resenhas e notas.',
      'Seu e-mail, sua estante, seu progresso e suas conversas com o assistente não aparecem para outros leitores.',
    ],
  },
  {
    id: 'readex-ai',
    title: 'Readex AI e o Google Gemini',
    paragraphs: [
      'Os recursos de IA (assistente, recomendações, perfil literário, insights de livros e ajuda na resenha) são processados pela API Gemini, do Google.',
      'Para responder, enviamos ao Gemini seu primeiro nome, sua meta mensal, seus gêneros favoritos, os livros da sua estante com status e páginas lidas, suas resenhas e as mensagens que você escreve. Nunca enviamos seu e-mail nem sua senha.',
      'O Readex usa o plano gratuito dessa API. Nos termos desse plano, o Google pode usar o conteúdo enviado e as respostas para melhorar seus produtos, inclusive com revisão humana, depois de desvincular os dados da conta que os enviou. Por isso, não escreva informações pessoais sensíveis nas conversas com o assistente.',
      'Você pode apagar o histórico do assistente a qualquer momento em Configurações.',
    ],
  },
  {
    id: 'terceiros',
    title: 'Serviços de terceiros',
    paragraphs: [
      'O Readex depende dos serviços abaixo. Eles processam dados fora do Brasil, inclusive nos Estados Unidos.',
    ],
    items: [
      { term: 'Supabase', detail: 'Banco de dados onde ficam sua conta, sua estante e suas resenhas.' },
      { term: 'Render', detail: 'Hospedagem do servidor do app e dos registros técnicos de acesso.' },
      { term: 'Vercel', detail: 'Hospedagem do site.' },
      {
        term: 'Google',
        detail:
          'Login com Google, API Gemini, fontes do site e a busca, as capas e a amostra de leitura do Google Books.',
      },
      { term: 'Resend', detail: 'Envio do e-mail de redefinição de senha para o seu endereço.' },
      {
        term: 'Open Library e Project Gutenberg',
        detail:
          'Catálogo, capas e textos em domínio público. Seu navegador baixa as capas diretamente desses serviços, que recebem seu endereço IP.',
      },
    ],
  },
  {
    id: 'dispositivo',
    title: 'O que fica no seu dispositivo',
    paragraphs: [
      'O Readex guarda no armazenamento do seu navegador a sessão de login (válida por 7 dias), uma cópia do seu perfil, o tema e o tamanho da fonte, suas buscas recentes, a aparência do leitor e a página em que você parou em cada livro.',
      'Não usamos cookies próprios de publicidade ou rastreamento. Ao entrar com Google, o próprio Google pode gravar cookies no seu navegador.',
    ],
  },
  {
    id: 'retencao',
    title: 'Por quanto tempo guardamos',
    paragraphs: [
      'Guardamos seus dados enquanto sua conta existir.',
      'Ao excluir a conta em Configurações, apagamos de forma imediata e permanente seu perfil, sua estante, suas resenhas, suas curtidas, quem você segue e todo o seu histórico de IA. Os registros de uso de IA permanecem apenas como contagem, sem ligação com você.',
      'O link de redefinição de senha expira em 1 hora. Os registros técnicos de acesso ficam com o provedor de hospedagem por período limitado.',
    ],
  },
  {
    id: 'direitos',
    title: 'Seus direitos',
    paragraphs: [
      'A LGPD garante a você confirmar se tratamos seus dados, acessá-los, corrigi-los, pedir a exclusão, pedir a portabilidade, saber com quem os compartilhamos e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
      'No próprio app, em Configurações e no seu perfil, você pode editar seus dados, apagar o histórico do assistente e excluir a conta. Para os demais pedidos, use o contato no fim desta página.',
    ],
  },
  {
    id: 'seguranca',
    title: 'Segurança',
    paragraphs: [
      'A comunicação com o app é criptografada (HTTPS), as senhas são guardadas com hash, as rotas com dados pessoais exigem login e há limite de tentativas de acesso.',
      'Nenhum sistema é totalmente imune a falhas. Se identificarmos um incidente que afete seus dados, avisaremos pelos meios disponíveis.',
    ],
  },
  {
    id: 'idade-minima',
    title: 'Idade mínima',
    paragraphs: [
      `O Readex é destinado a pessoas com ${MINIMUM_AGE} anos ou mais. Não coletamos intencionalmente dados de menores de ${MINIMUM_AGE} anos. Se você souber de uma conta criada por alguém abaixo dessa idade, avise pelo contato no fim desta página para que ela seja excluída.`,
    ],
  },
  {
    id: 'alteracoes',
    title: 'Alterações desta política',
    paragraphs: [
      'Esta política pode mudar quando o app mudar. A data da última atualização fica sempre no topo da página.',
    ],
  },
]
