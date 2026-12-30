// Códigos de erro do Mirrory e o texto de cada um nas quatro línguas. Sem
// imports de servidor: o cliente usa isto para mostrar a mensagem.
import type { Lingua } from "./tipos";

export const CODIGOS_ERRO = [
  "credenciais",
  "email_existe",
  "senha_curta",
  "email_invalido",
  "nome_invalido",
  "limite_hoje",
  "teste_nao_permitido",
  "teste_invalido",
  "respostas_invalidas",
  "poucas_respostas",
  "ja_respondeste",
  "proprio_teste",
  "convite_invalido",
  "demasiados_pedidos",
  "ja_tens_plano",
  "pagamento_falhou",
  "token_invalido",
  "sessao",
  "interno",
] as const;

export type CodigoErro = (typeof CODIGOS_ERRO)[number];

export const MENSAGENS_ERRO: Record<CodigoErro, Record<Lingua, string>> = {
  credenciais: {
    pt: "Email ou palavra-passe errados.",
    en: "Wrong email or password.",
    es: "Correo o contraseña incorrectos.",
    fr: "E-mail ou mot de passe incorrect.",
  },
  email_existe: {
    pt: "Já existe uma conta com este email. Experimenta entrar.",
    en: "There is already an account with this email. Try signing in.",
    es: "Ya existe una cuenta con este correo. Prueba a iniciar sesión.",
    fr: "Un compte existe déjà avec cet e-mail. Essayez de vous connecter.",
  },
  senha_curta: {
    pt: "A palavra-passe precisa de pelo menos 8 caracteres.",
    en: "The password needs at least 8 characters.",
    es: "La contraseña necesita al menos 8 caracteres.",
    fr: "Le mot de passe doit contenir au moins 8 caractères.",
  },
  email_invalido: {
    pt: "Este email não parece válido.",
    en: "This email does not look valid.",
    es: "Este correo no parece válido.",
    fr: "Cet e-mail ne semble pas valide.",
  },
  nome_invalido: {
    pt: "Escreve o teu nome (até 60 caracteres).",
    en: "Please enter your name (up to 60 characters).",
    es: "Escribe tu nombre (hasta 60 caracteres).",
    fr: "Indiquez votre prénom (60 caractères maximum).",
  },
  limite_hoje: {
    pt: "Já fizeste os testes de hoje. Volta amanhã ou muda de plano.",
    en: "You have done today's tests. Come back tomorrow or upgrade your plan.",
    es: "Ya hiciste los tests de hoy. Vuelve mañana o cambia de plan.",
    fr: "Vous avez fait les tests du jour. Revenez demain ou changez de formule.",
  },
  teste_nao_permitido: {
    pt: "Este teste não está disponível no teu plano hoje.",
    en: "This test is not available on your plan today.",
    es: "Este test no está disponible en tu plan hoy.",
    fr: "Ce test n'est pas disponible avec votre formule aujourd'hui.",
  },
  teste_invalido: {
    pt: "Este teste não existe.",
    en: "This test does not exist.",
    es: "Este test no existe.",
    fr: "Ce test n'existe pas.",
  },
  respostas_invalidas: {
    pt: "As respostas chegaram incompletas. Tenta outra vez.",
    en: "The answers arrived incomplete. Please try again.",
    es: "Las respuestas llegaron incompletas. Inténtalo de nuevo.",
    fr: "Les réponses sont arrivées incomplètes. Veuillez réessayer.",
  },
  poucas_respostas: {
    pt: "Responde a pelo menos 15 afirmações para o resultado contar.",
    en: "Answer at least 15 statements for the result to count.",
    es: "Responde al menos 15 afirmaciones para que el resultado cuente.",
    fr: "Répondez à au moins 15 affirmations pour que le résultat compte.",
  },
  ja_respondeste: {
    pt: "Já respondeste a este teste. Obrigado!",
    en: "You have already answered this test. Thank you!",
    es: "Ya respondiste a este test. ¡Gracias!",
    fr: "Vous avez déjà répondu à ce test. Merci !",
  },
  proprio_teste: {
    pt: "Este link é para os teus amigos, não podes responder sobre ti.",
    en: "This link is for your friends: you cannot answer about yourself.",
    es: "Este enlace es para tus amigos: no puedes responder sobre ti.",
    fr: "Ce lien est pour vos amis : vous ne pouvez pas répondre sur vous-même.",
  },
  convite_invalido: {
    pt: "Este link não é válido ou já não existe.",
    en: "This link is not valid or no longer exists.",
    es: "Este enlace no es válido o ya no existe.",
    fr: "Ce lien n'est pas valide ou n'existe plus.",
  },
  demasiados_pedidos: {
    pt: "Demasiadas tentativas. Espera um pouco e tenta de novo.",
    en: "Too many attempts. Please wait a little and try again.",
    es: "Demasiados intentos. Espera un poco y vuelve a intentarlo.",
    fr: "Trop de tentatives. Patientez un peu et réessayez.",
  },
  ja_tens_plano: {
    pt: "Já tens este plano ou um superior.",
    en: "You already have this plan or a higher one.",
    es: "Ya tienes este plan o uno superior.",
    fr: "Vous avez déjà cette formule ou une formule supérieure.",
  },
  pagamento_falhou: {
    pt: "O pagamento não foi concluído. Nada foi cobrado.",
    en: "The payment was not completed. Nothing was charged.",
    es: "El pago no se completó. No se ha cobrado nada.",
    fr: "Le paiement n'a pas abouti. Rien n'a été débité.",
  },
  token_invalido: {
    pt: "Este link de recuperação expirou ou já foi usado. Pede um novo.",
    en: "This recovery link has expired or was already used. Request a new one.",
    es: "Este enlace de recuperación ha caducado o ya se usó. Pide uno nuevo.",
    fr: "Ce lien de récupération a expiré ou a déjà servi. Demandez-en un nouveau.",
  },
  sessao: {
    pt: "A tua sessão terminou. Entra outra vez.",
    en: "Your session has ended. Please sign in again.",
    es: "Tu sesión ha terminado. Vuelve a iniciar sesión.",
    fr: "Votre session a expiré. Veuillez vous reconnecter.",
  },
  interno: {
    pt: "Algo correu mal do nosso lado. Tenta daqui a pouco.",
    en: "Something went wrong on our side. Please try again shortly.",
    es: "Algo salió mal por nuestra parte. Inténtalo en un momento.",
    fr: "Un problème est survenu de notre côté. Réessayez dans un instant.",
  },
};
