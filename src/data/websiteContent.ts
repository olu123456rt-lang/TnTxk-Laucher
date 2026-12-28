export type SiteTab = 'inicio' | 'baixar' | 'novidades' | 'roteiro' | 'servidores' | 'blog';

export type RoadmapStatus = 'lancado' | 'andamento' | 'planejado';

export interface RoadmapItem {
  id: string;
  title: string;
  status: RoadmapStatus;
  versionOrEta: string;
  description: string;
  highlights: string[];
}

export type BlogCategory = 'guias' | 'versoes';

export interface BlogPost {
  id: string;
  category: BlogCategory;
  date: string;
  readTime: string;
  title: string;
  excerpt: string;
  versionTag?: string;
  sections: {
    heading?: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
}

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'Preciso ter o Minecraft original ou outro launcher instalado?',
    a: 'Não. O TnTxk Launcher funciona sozinho. Se você já tem a pasta .minecraft no Windows, ele reconhece suas instalações; se não tiver nada instalado, baixa o Java, o jogo e os mods automaticamente.',
  },
  {
    q: 'Qual a diferença entre o TnTxk Novo e o TnTxk Clássico?',
    a: 'O TnTxk Novo tem painel moderno escuro, navegador de 1.502 servidores, editor de skins/capas 3D e painel de console. O TnTxk Clássico traz a interface leve e direta inspirada em launchers tradicionais, com barra lateral de instâncias e botão JOGAR fixo. Os dois ficam instalados lado a lado sem se sobrescrever.',
  },
  {
    q: 'Funciona com conta Offline e conta Microsoft?',
    a: 'Sim. Você pode entrar com sua conta Microsoft oficial ou criar quantas contas Offline quiser, escolhendo skin e capa personalizadas via authlib-injector.',
  },
  {
    q: 'Como baixar e jogar no Android (Celular)?',
    a: 'Abra o TnTxk Celular (/celular) ou vá em Baixar → Celular (Android). Lá você instala o app na tela inicial, escolhe o perfil Turbo FPS (Ultra Leve, Equilibrado ou Fluidez Máxima), gera o pacote .mrpack já otimizado (mods de FPS, options.txt, sodium-options.json e flags JVM) e abre no MojoLauncher, Zalith Launcher 2 ou PojavLauncher.',
  },
  {
    q: 'Os instaladores .bat do Windows são seguros?',
    a: 'Sim. São scripts em texto puro gerados na hora com o código aberto e legível. O Windows SmartScreen pode exibir um aviso apenas porque o arquivo não possui certificado comercial pago; clique em "Mais informações" e "Executar assim mesmo".',
  },
];

export const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    id: 'dual-editions',
    title: 'TnTxk Clássico + Novo lado a lado',
    status: 'lancado',
    versionOrEta: 'v2.3.5 · Lançado',
    description:
      'Duas interfaces oficiais independentes no mesmo projeto, cada uma com seu próprio instalador Windows e perfil isolado.',
    highlights: [
      'Login Online e Offline com lista de contas salvas',
      'Fundo de floresta em voxels desfocado com tema claro e escuro',
      'Busca real de Mods, Modpacks, Shaders, Resource Packs, Mapas e Data Packs',
    ],
  },
  {
    id: 'website-redesign',
    title: 'Novo site oficial com abas integradas',
    status: 'lancado',
    versionOrEta: 'v2.3.6 · Lançado',
    description:
      'Portal /download completamente reformulado com navegação limpa por abas, lista real de 1.502 servidores, roteiro, novidades e guias.',
    highlights: [
      'Detecção automática de atualização e proteção contra download antigo',
      'Comparador interativo entre TnTxk Novo e TnTxk Clássico',
      'Diretório completo de servidores com status ao vivo',
    ],
  },
  {
    id: 'sw-cache-fix',
    title: 'Atualizações sem cache preso',
    status: 'lancado',
    versionOrEta: 'v2.3.4 · Lançado',
    description:
      'Reestruturação do Service Worker e dos cabeçalhos HTTP para garantir que o site e o app Desktop sempre carreguem a versão mais recente.',
    highlights: [
      'Remoção de cache agressivo no index.html e version.json',
      'Limpeza segura de cache antigo preservando nick, instâncias e skin',
    ],
  },
  {
    id: 'java-auto-repair',
    title: 'Reparo automático do Java 21 e 1.21.11',
    status: 'lancado',
    versionOrEta: 'v2.3.1 – v2.3.2 · Lançado',
    description:
      'Correção completa de downloads corrompidos de Java e suporte estável às versões mais novas do Minecraft com Forge, NeoForge, Fabric e Quilt.',
    highlights: [
      'Verificação automática de integridade de lib\\jvm.cfg antes de abrir o jogo',
      'Gravação UTF-8 sem BOM para launcher_profiles.json e manifests',
      'Fallback automático caso authlib-injector cause conflito na 1.21.11',
    ],
  },
  {
    id: 'global-servers',
    title: 'Diretório com 1.502 servidores reais',
    status: 'lancado',
    versionOrEta: 'v2.3.0 · Lançado',
    description:
      'Lista verificada com banners reais, ícones, modos de jogo, versões compatíveis, filtro PC + Celular e consulta de jogadores online.',
    highlights: [
      'Filtros por região (Brasil, América do Sul, NA, EU, Ásia, Oceania)',
      'Botão rápido para copiar o IP ou abrir direto na instância selecionada',
    ],
  },
  {
    id: 'android-companion',
    title: 'TnTxk Celular & Motor Turbo FPS (.mrpack)',
    status: 'lancado',
    versionOrEta: 'v2.3.25 · Lançado',
    description:
      'Edição dedicada em /celular com perfis de desempenho, flags JVM por RAM/GPU e geração automática de .mrpack para MojoLauncher, Zalith Launcher 2 e PojavLauncher.',
    highlights: [
      '3 perfis prontos (Ultra Leve, Equilibrado e Fluidez Máxima) com options.txt e sodium-options.json pré-ajustados',
      'Guias e links oficiais de APK para MojoLauncher, Zalith 2 e PojavLauncher',
    ],
  },
  {
    id: 'instance-export',
    title: 'Exportação e compartilhamento de instâncias',
    status: 'lancado',
    versionOrEta: 'v2.3.24',
    description:
      'Exportar uma instância pronta (mods, versão, configurações e ícone) em um único arquivo para enviar aos amigos jogarem junto.',
    highlights: [
      'Compatível com o padrão aberto .mrpack',
      'Restauração em um clique no TnTxk Novo ou Clássico',
    ],
  },
  {
    id: 'classic-themes',
    title: 'Mais temas e fundos para o TnTxk Clássico',
    status: 'planejado',
    versionOrEta: 'Planejado',
    description:
      'Novas opções de papel de parede desfocado e personalização de cores para quem prefere o visual leve e nostálgico.',
    highlights: [
      'Seleção de imagem personalizada de fundo',
      'Atalhos rápidos para backup de mundos',
    ],
  },
];

export const BLOG_POSTS: BlogPost[] = [
  {
    id: 'novo-site-v2-3-6',
    category: 'versoes',
    date: '21/12/2026',
    readTime: '3 min',
    versionTag: 'v2.3.6',
    title: 'Novo site oficial do TnTxk Launcher: abas completas e visual mais limpo',
    excerpt:
      'O portal /download foi reorganizado com navegação por Início, Baixar, Novidades, Roteiro, Servidores e Blog — mantendo downloads rápidos para o TnTxk Novo e Clássico.',
    sections: [
      {
        paragraphs: [
          'O site oficial do TnTxk Launcher agora reúne tudo em um só lugar, com tema escuro limpo, foco total no conteúdo e zero anúncios ou janelas pop-up.',
          'Você pode consultar as notas reais de cada versão na aba Novidades, acompanhar o que vem por aí em Roteiro e explorar os 1.502 servidores reais diretamente na aba Servidores sem precisar abrir o jogo antes.',
        ],
      },
      {
        heading: 'O que mudou na prática',
        paragraphs: ['Confira os principais destaques desta atualização do site:'],
        bullets: [
          'Comparador interativo entre o TnTxk Novo (Moderno) e o TnTxk Clássico (Leve).',
          'Aba Baixar dedicada com instaladores Windows separados, pacote .mrpack para Android e script .sh para Linux/macOS.',
          'Aba Servidores conectada ao mesmo diretório real de 1.502 servidores do launcher.',
          'Atualização automática do site sincronizada com o endpoint /api/app/version.',
        ],
      },
    ],
  },
  {
    id: 'lancamento-classico-v2-3-5',
    category: 'versoes',
    date: '21/12/2026',
    readTime: '3 min',
    versionTag: 'v2.3.5',
    title: 'TnTxk Clássico: agora você pode escolher entre dois launchers',
    excerpt:
      'Criamos uma edição leve e nostálgica do TnTxk com tela de login Online/Offline, barra lateral de instalações e botão JOGAR fixo.',
    sections: [
      {
        paragraphs: [
          'Muita gente sente falta de um launcher mais simples, rápido e direto ao ponto — sem menus sobrando. Pensando nisso, nasceu o TnTxk Launcher Clássico (/classico).',
          'Ele não substitui o TnTxk Novo: cada edição usa sua própria pasta de perfil no Windows e seu próprio atalho na Área de Trabalho.',
        ],
      },
      {
        heading: 'Recursos incluídos no Clássico',
        paragraphs: ['Mesmo com visual enxuto, o Clássico mantém os principais recursos reais do TnTxk:'],
        bullets: [
          'Login com conta Microsoft ou Offline e troca rápida de usuários salvos.',
          'Editor de instalação com Vanilla, Forge, Fabric e NeoForge.',
          'Configurações com tema claro ou escuro e escolha de cor de destaque.',
          'Gerenciador de Mods, Modpacks, Resource Packs, Shaders, Mapas e Data Packs.',
        ],
      },
    ],
  },
  {
    id: 'guia-windows-smartscreen',
    category: 'guias',
    date: '20/12/2026',
    readTime: '2 min',
    title: 'Como instalar o TnTxk no Windows (e liberar o aviso do SmartScreen)',
    excerpt:
      'Passo a passo rápido para baixar o instalador .bat, criar o atalho com ícone TNT e manter suas instâncias e skins sempre salvas.',
    sections: [
      {
        paragraphs: [
          'O instalador do Windows cria um perfil dedicado no Edge/Chrome em modo aplicativo e baixa os utilitários de inicialização localmente para você abrir o TnTxk como um programa comum.',
        ],
      },
      {
        heading: 'Passo a passo',
        paragraphs: ['Siga esta ordem simples na primeira instalação:'],
        bullets: [
          'Vá até a aba Baixar → Windows e escolha TnTxk Novo ou TnTxk Clássico.',
          'Dê um duplo clique no arquivo .bat baixado.',
          'Se aparecer a tela azul do Windows Defender SmartScreen, clique em "Mais informações" e depois em "Executar assim mesmo".',
          'Aguarde a criação do atalho na Área de Trabalho. Nas próximas atualizações, seus mundos, nicks e skins são preservados.',
        ],
      },
    ],
  },
  {
    id: 'guia-android-mrpack',
    category: 'guias',
    date: '19/12/2026',
    readTime: '2 min',
    title: 'Como jogar no celular Android com pacotes .mrpack leves',
    excerpt:
      'Aprenda a exportar o modpack de otimização (Sodium, Lithium e FerriteCore) pelo site e importar no Zalith Launcher ou PojavLauncher.',
    sections: [
      {
        paragraphs: [
          'Rodar Minecraft Java Edition no celular exige mods de otimização para manter o FPS estável. Por isso, o site do TnTxk gera um pacote .mrpack pronto para você importar em poucos toques.',
        ],
      },
      {
        heading: 'Passos recomendados',
        paragraphs: ['O arquivo já vem configurado para Fabric 1.21.4 com os principais mods leves:'],
        bullets: [
          'No celular, abra a aba Baixar → Android.',
          'Toque em "Baixar pacote .mrpack" e aguarde o download concluir.',
          'Abra o Zalith Launcher ou PojavLauncher e escolha a opção de importar modpack (.mrpack).',
          'Aloque entre 2 GB e 4 GB de RAM dependendo da memória livre do aparelho.',
        ],
      },
    ],
  },
  {
    id: 'guia-java-1-21-11',
    category: 'guias',
    date: '19/12/2026',
    readTime: '3 min',
    title: 'Java 17, 21 e reparo automático: evitando erros ao abrir a 1.21.11',
    excerpt:
      'Entenda qual versão do Java cada Minecraft usa e como o TnTxk detecta e corrige arquivos incompletos como lib\\jvm.cfg.',
    sections: [
      {
        paragraphs: [
          'A causa número um de crash logo após clicar em JOGAR no Minecraft Java é usar a versão errada do Java ou ter uma extração incompleta na pasta de runtimes.',
          'Desde a versão 2.3.2, o TnTxk verifica se o arquivo lib\\jvm.cfg existe e se o executável responde normalmente antes de iniciar o jogo.',
        ],
      },
      {
        heading: 'Qual Java usar?',
        paragraphs: ['Resumo rápido para referência:'],
        bullets: [
          'Minecraft 1.16.5 ou anterior: Java 8.',
          'Minecraft 1.17 até 1.20.4: Java 17.',
          'Minecraft 1.20.5 até 1.21.11+: Java 21 (ou mais recente compatível).',
        ],
      },
    ],
  },
];

export const FEATURE_GRID_ITEMS = [
  {
    id: 'accounts',
    title: 'Offline e Microsoft',
    description:
      'Alterne entre conta Microsoft original e quantas contas Offline quiser, com suporte a skin e capa personalizada.',
  },
  {
    id: 'instances',
    title: 'Instâncias isoladas',
    description:
      'Cada versão, modpack ou servidor fica em sua própria pasta, evitando conflito entre mods e saves.',
  },
  {
    id: 'mods',
    title: 'Mods e Shaders em 1 clique',
    description:
      'Pesquise direto no Modrinth e CurseForge e instale mods, modpacks, texturas e shaders sem baixar arquivos manualmente.',
  },
  {
    id: 'worlds',
    title: 'Mundos e Data Packs',
    description:
      'Organize seus mapas e pacotes de dados direto no launcher, tanto na edição Novo quanto na Clássica.',
  },
  {
    id: 'java',
    title: 'Java e desempenho',
    description:
      'Detecção e reparo automático do Java certo para cada versão (8, 17 e 21), com ajuste simples de RAM.',
  },
  {
    id: 'servers',
    title: '1.502 servidores reais',
    description:
      'Explore servidores verificados do Brasil e do mundo com banners, filtros por modo, versão e status ao vivo.',
  },
  {
    id: 'editions',
    title: 'Dois estilos oficiais',
    description:
      'Prefere o painel completo escuro ou um launcher leve tradicional? Instale o Novo, o Clássico ou os dois juntos.',
  },
  {
    id: 'transparency',
    title: 'Sem anúncios invasivos',
    description:
      'Site e instaladores transparentes em texto aberto (.bat e .sh), sem banners de anúncio ou programas extras.',
  },
] as const;

export const MODLOADER_PREVIEW_ITEMS = [
  {
    id: 'vanilla',
    name: 'Vanilla',
    detail: 'Experiência original da Mojang, da versão 1.0 até a 1.21.11+.',
    sampleVer: '1.21.11',
  },
  {
    id: 'fabric',
    name: 'Fabric',
    detail: 'Leve e rápido para mods de otimização como Sodium, Lithium e e4mc.',
    sampleVer: '0.20.1',
  },
  {
    id: 'forge',
    name: 'Forge',
    detail: 'Suporte clássico para grandes modpacks e coleções tradicionais.',
    sampleVer: '54.1.0',
  },
  {
    id: 'neoforge',
    name: 'NeoForge',
    detail: 'Foco nas versões mais recentes do Minecraft com mods modernos.',
    sampleVer: '21.4.x',
  },
  {
    id: 'quilt',
    name: 'Quilt',
    detail: 'Listagem real de versões compatíveis para projetos da comunidade.',
    sampleVer: '0.29.x',
  },
] as const;
