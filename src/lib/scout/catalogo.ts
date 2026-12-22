import "server-only";

import { prisma } from "@/lib/prisma";

// O catálogo com que o Scout começa. Os produtos que já existem no Snaptie vão
// descritos pelo que fazem; o Souvenir e o Auto vêm do documento do Pedro e
// ficam por confirmar até ele os rever na página Produtos.
const INICIAL = [
  {
    nome: "Páginas QR personalizadas",
    categoria: "QR personalizado",
    descricao:
      "QR dinâmico que abre uma página editável a qualquer momento: links, WhatsApp, menus, PDF, vídeos, galerias, formulários, avaliações no Google. Estatísticas de leituras. Criação em série (centenas de QRs únicos com o mesmo desenho) e cartazes para imprimir.",
    problema: "Material impresso que fica desatualizado; não saber quem lê; reimprimir sempre que algo muda.",
    clienteIdeal: "Restaurantes, lojas, imobiliárias, clínicas, ginásios, agências de marketing e gráficas que revendem a clientes.",
    sinaisCompat: "Tem lojas físicas ou atendimento presencial; usa menus, catálogos ou flyers; agência que faz material para clientes; vários pontos de venda.",
    sinaisIncompat: "Negócio só online sem material físico; empresa muito grande com sistema próprio.",
    modeloComercial: "Subscrição mensal por empresa; revenda por agências.",
    confirmado: true,
  },
  {
    nome: "Snaptie Souvenir",
    categoria: "Souvenir",
    descricao:
      "Recordações turísticas com QR que abre conteúdo digital (por confirmar com o Pedro: formato do produto, preço e modelo de distribuição).",
    problema: "Souvenirs iguais aos da concorrência; pouca margem; nada que ligue o turista à marca depois da visita.",
    clienteIdeal: "Lojas de souvenirs, distribuidores e grossistas de recordações turísticas, museus e atrações com loja.",
    sinaisCompat: "Vende artigos turísticos ou de oferta; distribui para várias lojas; zona com muito turismo; catálogo de produtos personalizados.",
    sinaisIncompat: "Sem relação com turismo ou oferta.",
    modeloComercial: "Venda ao distribuidor/loja (por confirmar).",
    confirmado: false,
  },
  {
    nome: "Snaptie Auto",
    categoria: "Auto",
    descricao:
      "QR para o setor automóvel: na viatura ou na fatura, abre o histórico de intervenções, contactos da oficina e lembretes de revisão (por confirmar com o Pedro).",
    problema: "Clientes que não voltam à oficina; marcações por telefone; histórico em papel.",
    clienteIdeal: "Oficinas, stands de automóveis, centros de pneus, lavagens, rent-a-car.",
    sinaisCompat: "Oficina ou stand com clientes recorrentes; faz revisões ou manutenção; várias unidades.",
    sinaisIncompat: "Não trabalha com viaturas.",
    modeloComercial: "Subscrição por oficina (por confirmar).",
    confirmado: false,
  },
  {
    nome: "Snaptie Hotelaria",
    categoria: "Hotelaria e turismo",
    descricao:
      "QRs para quartos e receção: Wi-Fi, informações do hotel, menus, pedidos de manutenção com mural de ocorrências, opiniões privadas antes do Google e pedido de avaliação no Google.",
    problema: "Pastas de quarto em papel; pedidos de manutenção perdidos; más avaliações públicas que podiam ter sido resolvidas em privado.",
    clienteIdeal: "Hotéis, alojamento local, hostels, resorts e gestores de apartamentos turísticos.",
    sinaisCompat: "Vários quartos ou unidades; restaurante ou serviços; presença em plataformas de reservas; avaliações online.",
    sinaisIncompat: "Grande cadeia com app própria.",
    modeloComercial: "Subscrição mensal por unidade.",
    confirmado: true,
  },
  {
    nome: "Snaptie Eventos e Diversão",
    categoria: "Eventos",
    descricao:
      "Página de evento com quiz feito por IA, mini-jogos, votações, roda da sorte com prémios, ranking em tempo real, perguntas anónimas para ecrã e mural de mensagens.",
    problema: "Eventos sem interação; difícil envolver o público e recolher contactos.",
    clienteIdeal: "Organizadores de eventos, agências, empresas com festas e conferências, bares e discotecas, centros comerciais.",
    sinaisCompat: "Organiza eventos, festas, feiras ou ativações de marca; trabalha com marcas; tem espaços para eventos.",
    sinaisIncompat: "Sem eventos nem público presencial.",
    modeloComercial: "Por evento ou subscrição.",
    confirmado: true,
  },
  {
    nome: "Snaptie Manutenção",
    categoria: "Manutenção e ocorrências",
    descricao:
      "QR em cada espaço ou equipamento para comunicar avarias com fotografia; mural de ocorrências com estados (por fazer, em resolução, resolvido) e aviso por email.",
    problema: "Avarias comunicadas por telefone ou papel e esquecidas; nenhum histórico por espaço.",
    clienteIdeal: "Condomínios e gestoras de imóveis, empresas de facility management, escolas, ginásios, hotéis.",
    sinaisCompat: "Gere vários edifícios, espaços ou equipamentos; presta serviços de manutenção.",
    sinaisIncompat: "Um só espaço pequeno sem equipa de manutenção.",
    modeloComercial: "Subscrição por empresa.",
    confirmado: true,
  },
  {
    nome: "Snaptie Loja e Pagamentos",
    categoria: "Vendas por QR",
    descricao: "Vender produtos e receber pagamentos a partir de um QR (cartão, MB Way), com envios por correio e faturação automática.",
    problema: "Vender fora do balcão exige loja online cara.",
    clienteIdeal: "Pequenos produtores, artesãos, lojas, associações e eventos.",
    sinaisCompat: "Vende produtos físicos; feiras ou vendas fora da loja; sem loja online.",
    sinaisIncompat: "Já tem loja online completa.",
    modeloComercial: "Subscrição e comissão (por confirmar).",
    confirmado: false,
  },
];

export async function garantirCatalogo() {
  if ((await prisma.scoutProduto.count()) > 0) return;
  await prisma.scoutProduto.createMany({ data: INICIAL });
}
