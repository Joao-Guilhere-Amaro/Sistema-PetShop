import { cnpj } from "cpf-cnpj-validator";
import type { Models } from "../../../../prisma/contract";

export type EmpresaData = Pick<
  Models.public_Empresa,
  | "id"
  | "razaoSocial"
  | "nomeFantasia"
  | "cnpj"
  | "inscricaoEstadual"
  | "email"
  | "telefone"
  | "logradouro"
  | "numero"
  | "complemento"
  | "bairro"
  | "cidade"
  | "uf"
  | "cep"
  | "createdAt"
  | "updatedAt"
>;

export type EmpresaProps = EmpresaData;

export class Empresa implements EmpresaProps {
  id: EmpresaData["id"];
  razaoSocial: EmpresaData["razaoSocial"];
  nomeFantasia: EmpresaData["nomeFantasia"];
  cnpj: EmpresaData["cnpj"];
  inscricaoEstadual: EmpresaData["inscricaoEstadual"];
  email: EmpresaData["email"];
  telefone: EmpresaData["telefone"];
  logradouro: EmpresaData["logradouro"];
  numero: EmpresaData["numero"];
  complemento: EmpresaData["complemento"];
  bairro: EmpresaData["bairro"];
  cidade: EmpresaData["cidade"];
  uf: EmpresaData["uf"];
  cep: EmpresaData["cep"];
  createdAt: EmpresaData["createdAt"];
  updatedAt: EmpresaData["updatedAt"];

  constructor(props: EmpresaProps) {
    if (props.id !== undefined && props.id !== 1) {
      throw new Error(
        "A configuração da empresa deve possuir id = 1 (instalação única)."
      );
    }

    this.validarIdentificacao(props.razaoSocial, props.cnpj);
    this.validarEnderecoOpcional(props.uf, props.cep);

    this.id = 1;
    this.razaoSocial = props.razaoSocial.trim();
    this.nomeFantasia = props.nomeFantasia?.trim() ?? null;
    this.cnpj = cnpj.strip(props.cnpj);
    this.inscricaoEstadual = props.inscricaoEstadual;
    this.email = props.email;
    this.telefone = props.telefone;
    this.logradouro = props.logradouro;
    this.numero = props.numero;
    this.complemento = props.complemento;
    this.bairro = props.bairro;
    this.cidade = props.cidade;
    this.uf = (
      props.uf ? props.uf.trim().toUpperCase() : null
    ) as EmpresaData["uf"];
    this.cep = (
      props.cep ? props.cep.replace(/\D/g, "") : null
    ) as EmpresaData["cep"];
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  private validarIdentificacao(razaoSocial: string, valorCnpj: string): void {
    if (!razaoSocial || razaoSocial.trim().length < 2) {
      throw new Error("A razão social da empresa é obrigatória.");
    }

    if (!valorCnpj || !cnpj.isValid(valorCnpj)) {
      throw new Error("O CNPJ informado é inválido.");
    }
  }

  private validarEnderecoOpcional(uf: string | null, cep: string | null): void {
    if (uf && uf.trim().length !== 2) {
      throw new Error("A UF deve conter exatamente 2 caracteres.");
    }
    if (cep && cep.replace(/\D/g, "").length !== 8) {
      throw new Error("O CEP deve conter 8 dígitos.");
    }
  }
}
