/**
 * Configuração dos servidores e cargos.
 * Os IDs abaixo são atribuídos automaticamente ao aprovar o cadastro.
 *
 * Para ativar um servidor, preencha os IDs de cargo (mapper e aprendiz).
 * Enquanto estiverem como null, o cadastro daquele servidor NÃO poderá ser aprovado
 * (o bot enviará uma mensagem informando que o servidor ainda não está disponível).
 */

const cargoMapper = "1521888680388595912";
const cargoAprendiz = "1522020441957335102";

module.exports = {
  "Servidor 1": {
    disponivel: true,
    categoria: "1523318943391940829",
    cargos: {
      "Mapper(a)": cargoMapper,
      "Aprendiz": cargoAprendiz,
    },
  },
  "Servidor 2": {
    disponivel: true,
    categoria: null,
    cargos: {
      "Mapper(a)": cargoMapper,
      "Aprendiz": cargoAprendiz,
    },
  },
  "Servidor 3": {
    disponivel: true,
    categoria: null,
    cargos: {
      "Mapper(a)": cargoMapper,
      "Aprendiz": cargoAprendiz,
    },
  },
  "Servidor 4": {
    disponivel: true,
    categoria: "1523319423631495260",
    cargos: {
      "Mapper(a)": cargoMapper,
      "Aprendiz": cargoAprendiz,
    },
  },
  "Servidor 5": {
    disponivel: true,
    categoria: null,
    cargos: {
      "Mapper(a)": cargoMapper,
      "Aprendiz": cargoAprendiz,
    },
  },
};
